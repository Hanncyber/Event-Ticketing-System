const crypto = require("crypto");
const mongoose = require("mongoose");

const Event = require("../../shared/models/events");
const Booking = require("../../shared/models/bookings");
const Ticket = require("../../shared/models/tickets");
const Payment = require("../../shared/models/payments");
const AppError = require("../../shared/utils/AppError");
const { generateQrCode } = require("../../shared/utils/qrCode");

const PAYMOB_BASE_URL = (process.env.PAYMOB_BASE_URL || "https://accept.paymob.com").replace(/\/$/, "");
const CHECKOUT_URL = process.env.PAYMOB_CHECKOUT_URL || "https://eg.checkout.paymob.com/";
const RESERVATION_MINUTES = Number(process.env.PAYMOB_RESERVATION_MINUTES) || 30;
const INTENTION_EXPIRATION_SECONDS = RESERVATION_MINUTES * 60;
const CALLBACK_HMAC_FIELDS = [
    "amount_cents",
    "created_at",
    "currency",
    "error_occured",
    "has_parent_transaction",
    "id",
    "integration_id",
    "is_3d_secure",
    "is_auth",
    "is_capture",
    "is_refunded",
    "is_standalone_payment",
    "is_voided",
    "order.id",
    "owner",
    "pending",
    "source_data.pan",
    "source_data.sub_type",
    "source_data.type",
    "success",
];

const requirePaymobConfig = () => {
    const mode = String(process.env.PAYMOB_MODE || "test").toLowerCase();
    if (mode !== "test") {
        throw new AppError(
            "This FOMO integration is locked to Paymob test mode. Live payments are disabled.",
            503,
            "PAYMOB_TEST_MODE_ONLY"
        );
    }

    const required = [
        "PAYMOB_SECRET_KEY",
        "PAYMOB_PUBLIC_KEY",
        "PAYMOB_INTEGRATION_ID",
        "PAYMOB_HMAC_SECRET",
        "PAYMOB_NOTIFICATION_URL",
        "PAYMOB_REDIRECTION_URL",
    ];
    const missing = required.filter((key) => !process.env[key]);

    if (missing.length) {
        throw new AppError(
            `Paymob is not configured. Missing: ${missing.join(", ")}`,
            503,
            "PAYMOB_NOT_CONFIGURED"
        );
    }

    const integrationId = Number(process.env.PAYMOB_INTEGRATION_ID);
    if (!Number.isInteger(integrationId) || integrationId <= 0) {
        throw new AppError("PAYMOB_INTEGRATION_ID must be a positive numeric test integration ID.", 503, "PAYMOB_CONFIG_INVALID");
    }

    return { integrationId };
};

const splitName = (fullName = "") => {
    const parts = String(fullName).trim().split(/\s+/).filter(Boolean);
    return {
        firstName: parts[0] || "FOMO",
        lastName: parts.slice(1).join(" ") || "Attendee",
    };
};

const normalizePhone = (phone) => {
    const value = String(phone || "").trim();
    const compact = value.replace(/[\s()-]/g, "");
    if (!/^\+?[0-9]{8,15}$/.test(compact)) {
        throw new AppError("Enter a valid phone number with country code, e.g. +201001234567.", 400, "INVALID_PHONE");
    }
    return compact;
};

const resolveBookingItems = (event, requestedItems) => {
    if (!Array.isArray(requestedItems) || requestedItems.length === 0) {
        throw new AppError("At least one ticket item is required.", 400, "INVALID_ITEMS");
    }

    const seen = new Set();
    return requestedItems.map((requested) => {
        const ticketType = String(requested?.ticketType || "").trim();
        const quantity = Number(requested?.quantity);
        const key = ticketType.toLowerCase();

        if (!ticketType || !Number.isInteger(quantity) || quantity < 1 || quantity > 20) {
            throw new AppError("Each ticket must have a valid type and quantity between 1 and 20.", 400, "INVALID_ITEMS");
        }
        if (seen.has(key)) {
            throw new AppError("Duplicate ticket types must be combined into one item.", 400, "INVALID_ITEMS");
        }
        seen.add(key);

        const type = event.ticketTypes.find((entry) => entry.name.trim().toLowerCase() === key);
        if (!type) {
            throw new AppError(`Ticket type '${ticketType}' was not found.`, 404, "TICKET_TYPE_NOT_FOUND");
        }

        return {
            ticketTypeId: type._id,
            ticketType: type.name,
            quantity,
            price: Number(type.price),
        };
    });
};

const reserveInventory = async (eventId, items) => {
    const capacityChecks = items.map((item) => ({
        $expr: {
            $gt: [
                {
                    $size: {
                        $filter: {
                            input: "$ticketTypes",
                            as: "tt",
                            cond: {
                                $and: [
                                    { $eq: ["$$tt._id", item.ticketTypeId] },
                                    { $lte: [{ $add: ["$$tt.sold", item.quantity] }, "$$tt.quantity"] },
                                ],
                            },
                        },
                    },
                },
                0,
            ],
        },
    }));

    const increment = {};
    const arrayFilters = [];
    items.forEach((item, index) => {
        increment[`ticketTypes.$[t${index}].sold`] = item.quantity;
        arrayFilters.push({ [`t${index}._id`]: item.ticketTypeId });
    });

    const updated = await Event.findOneAndUpdate(
        { _id: eventId, status: "active", $and: capacityChecks },
        { $inc: increment },
        { arrayFilters, returnDocument: "after" }
    );

    if (!updated) {
        throw new AppError("Tickets are no longer available in the requested quantities.", 409, "INSUFFICIENT_TICKETS");
    }
};

const releaseInventory = async (eventId, items, session = null) => {
    const decrement = {};
    const arrayFilters = [];
    items.forEach((item, index) => {
        decrement[`ticketTypes.$[t${index}].sold`] = -item.quantity;
        arrayFilters.push({
            [`t${index}._id`]: item.ticketTypeId,
            [`t${index}.sold`]: { $gte: item.quantity },
        });
    });

    await Event.updateOne(
        { _id: eventId },
        { $inc: decrement },
        { arrayFilters, ...(session ? { session } : {}) }
    );
};

const createTicketDocuments = (booking) => {
    const usedCodes = new Set();
    const docs = [];
    for (const item of booking.items) {
        for (let index = 0; index < item.quantity; index += 1) {
            let qrCode = generateQrCode();
            while (usedCodes.has(qrCode)) qrCode = generateQrCode();
            usedCodes.add(qrCode);
            docs.push({
                booking: booking._id,
                event: booking.event,
                user: booking.user,
                ticketTypeId: item.ticketTypeId,
                ticketType: item.ticketType,
                qrCode,
                status: "valid",
            });
        }
    }
    return docs;
};

const makeCheckoutUrl = (clientSecret) => {
    const checkout = new URL(CHECKOUT_URL);
    checkout.searchParams.set("publicKey", process.env.PAYMOB_PUBLIC_KEY);
    checkout.searchParams.set("clientSecret", clientSecret);
    return checkout.toString();
};

const createPaymentIntent = async (user, { eventId, items, phoneNumber }) => {
    const { integrationId } = requirePaymobConfig();
    const phone = normalizePhone(phoneNumber);

    // Expire stale reservations before trying to reserve more inventory.
    await expirePendingPayments();

    const event = await Event.findById(eventId);
    if (!event) throw new AppError("Event not found.", 404, "EVENT_NOT_FOUND");
    if (event.status !== "active" || new Date(event.date) <= new Date()) {
        throw new AppError("This event is not accepting new bookings.", 409, "EVENT_NOT_BOOKABLE");
    }

    const resolvedItems = resolveBookingItems(event, items);
    const totalPrice = resolvedItems.reduce((sum, item) => sum + item.price * item.quantity, 0);
    if (!Number.isFinite(totalPrice) || totalPrice <= 0) {
        throw new AppError("Use the regular booking endpoint for free tickets.", 400, "PAYMENT_NOT_REQUIRED");
    }

    const amountCents = Math.round(totalPrice * 100);
    if (!Number.isSafeInteger(amountCents) || amountCents <= 0) {
        throw new AppError("The calculated payment amount is invalid.", 400, "INVALID_AMOUNT");
    }

    await reserveInventory(event._id, resolvedItems);

    let booking = null;
    let payment = null;
    try {
        booking = await Booking.create({
            user: user._id,
            event: event._id,
            items: resolvedItems,
            totalPrice,
            status: "pending",
        });

        const now = new Date();
        const expiresAt = new Date(now.getTime() + RESERVATION_MINUTES * 60 * 1000);
        const specialReference = `FOMO-${booking._id.toString()}`;

        payment = await Payment.create({
            booking: booking._id,
            user: user._id,
            event: event._id,
            provider: "paymob",
            status: "pending",
            amountCents,
            currency: "EGP",
            specialReference,
            expiresAt,
        });

        const { firstName, lastName } = splitName(user.name);
        const intentionItems = resolvedItems.flatMap((item) =>
            Array.from({ length: item.quantity }, () => ({
                name: `${event.title} - ${item.ticketType}`.slice(0, 120),
                amount: Math.round(item.price * 100),
                description: `${event.title} ticket`.slice(0, 250),
                quantity: 1,
            }))
        );

        const redirectionUrl = new URL(process.env.PAYMOB_REDIRECTION_URL);
        redirectionUrl.searchParams.set("bookingId", booking._id.toString());

        const intentionPayload = {
            amount: amountCents,
            currency: "EGP",
            payment_methods: [integrationId],
            items: intentionItems,
            billing_data: {
                apartment: "NA",
                first_name: firstName,
                last_name: lastName,
                street: "NA",
                building: "NA",
                phone_number: phone,
                city: "Cairo",
                country: "EG",
                email: user.email,
                floor: "NA",
                state: "Cairo",
                postal_code: "NA",
            },
            extras: { fomo_booking_id: booking._id.toString() },
            special_reference: specialReference,
            expiration: INTENTION_EXPIRATION_SECONDS,
            notification_url: process.env.PAYMOB_NOTIFICATION_URL,
            redirection_url: redirectionUrl.toString(),
        };

        const secretKey = process.env.PAYMOB_SECRET_KEY?.trim();

if (!secretKey) {
    throw new Error("Paymob Secret Key is missing");
}

const response = await fetch(
    `${PAYMOB_BASE_URL}/v1/intention/`,
    {
        method: "POST",
        headers: {
            Authorization: `Token ${secretKey}`,
            "Content-Type": "application/json",
        },
        body: JSON.stringify(intentionPayload),
        signal: AbortSignal.timeout(20000),
    }
);

        const raw = await response.text();
        let payload;
        try {
            payload = JSON.parse(raw);
        } catch {
            payload = {};
        }

        if (!response.ok || !payload.client_secret || !payload.intention_order_id) {
            console.error("[Paymob] Intention creation failed:", response.status, payload?.detail || payload?.message || raw.slice(0, 500));
            throw new AppError("Paymob could not start the payment. Check your test keys and integration ID.", 502, "PAYMOB_INTENTION_FAILED");
        }

        payment.paymobIntentionId = String(payload.id || "");
        payment.paymobOrderId = String(payload.intention_order_id);
        await payment.save();

        return {
            bookingId: booking._id,
            paymentId: payment._id,
            amount: totalPrice,
            currency: "EGP",
            expiresAt,
            checkoutUrl: makeCheckoutUrl(payload.client_secret),
        };
    } catch (error) {
        if (payment) {
            await Payment.updateOne(
                { _id: payment._id, status: "pending" },
                { $set: { status: "failed", failureReason: "Could not create Paymob payment intention." } }
            ).catch(() => {});
        }
        if (booking) {
            await Booking.updateOne({ _id: booking._id, status: "pending" }, { $set: { status: "cancelled" } }).catch(() => {});
        }
        await releaseInventory(event._id, resolvedItems).catch(() => {});
        throw error;
    }
};

const getPath = (object, path) => path.split(".").reduce((value, part) => value?.[part], object);

const verifyPaymobHmac = (transaction, suppliedHmac) => {
    const secret = process.env.PAYMOB_HMAC_SECRET;
    if (!secret || typeof suppliedHmac !== "string" || !transaction) return false;

    const message = CALLBACK_HMAC_FIELDS
        .map((field) => String(getPath(transaction, field) ?? ""))
        .join("");
    const calculated = crypto.createHmac("sha512", secret).update(message).digest("hex");

    const receivedBuffer = Buffer.from(suppliedHmac.toLowerCase(), "utf8");
    const calculatedBuffer = Buffer.from(calculated, "utf8");
    return receivedBuffer.length === calculatedBuffer.length && crypto.timingSafeEqual(receivedBuffer, calculatedBuffer);
};

const validateTransaction = (transaction, payment) => {
    const expectedIntegrationId = Number(process.env.PAYMOB_INTEGRATION_ID);
    const expectedLive = String(process.env.PAYMOB_MODE || "test").toLowerCase() === "live";

    if (String(transaction.order?.id) !== String(payment.paymobOrderId)) {
        throw new AppError("Paymob order ID does not match this payment.", 400, "PAYMOB_ORDER_MISMATCH");
    }
    if (Number(transaction.amount_cents) !== payment.amountCents || transaction.currency !== payment.currency) {
        throw new AppError("Paymob amount or currency does not match the booking.", 400, "PAYMOB_AMOUNT_MISMATCH");
    }
    if (Number(transaction.integration_id) !== expectedIntegrationId) {
        throw new AppError("Paymob integration ID does not match configuration.", 400, "PAYMOB_INTEGRATION_MISMATCH");
    }
    if (typeof transaction.is_live === "boolean" && transaction.is_live !== expectedLive) {
        throw new AppError("Paymob test/live mode does not match configuration.", 400, "PAYMOB_MODE_MISMATCH");
    }
};

const expireOnePayment = async (paymentId) => {
    const session = await mongoose.startSession();
    try {
        await session.withTransaction(async () => {
            const payment = await Payment.findOneAndUpdate(
                { _id: paymentId, status: "pending", expiresAt: { $lte: new Date() } },
                { $set: { status: "expired", failureReason: "Payment reservation expired." } },
                { new: true, session }
            );
            if (!payment) return;

            const booking = await Booking.findOneAndUpdate(
                { _id: payment.booking, status: "pending" },
                { $set: { status: "cancelled" } },
                { new: true, session }
            );
            if (booking) await releaseInventory(booking.event, booking.items, session);
        });
    } finally {
        await session.endSession();
    }
};

const expirePendingPayments = async () => {
    const expired = await Payment.find({ status: "pending", expiresAt: { $lte: new Date() } }).select("_id").limit(100).lean();
    for (const payment of expired) {
        await expireOnePayment(payment._id);
    }
    return expired.length;
};

const handleProcessedCallback = async (payload, suppliedHmac) => {
    if (payload?.type !== "TRANSACTION" || !payload.obj) {
        return { ignored: true, reason: "Unsupported callback type." };
    }

    const transaction = payload.obj;
    if (!verifyPaymobHmac(transaction, suppliedHmac)) {
        throw new AppError("Paymob callback HMAC verification failed.", 401, "PAYMOB_INVALID_HMAC");
    }

    const paymobOrderId = transaction.order?.id;
    if (paymobOrderId === undefined || paymobOrderId === null) {
        throw new AppError("Paymob callback is missing the order ID.", 400, "PAYMOB_MISSING_ORDER");
    }

    const payment = await Payment.findOne({ paymobOrderId: String(paymobOrderId) });
    if (!payment) {
        console.warn("[Paymob] No local payment found for Paymob order:", paymobOrderId);
        return { ignored: true, reason: "Payment not found." };
    }

    validateTransaction(transaction, payment);

    if (transaction.pending === true) {
        return { received: true, status: "pending" };
    }

    const succeeded = transaction.success === true && transaction.is_refunded !== true && transaction.is_voided !== true;
    const session = await mongoose.startSession();
    let finalStatus = payment.status;

    try {
        await session.withTransaction(async () => {
            const currentPayment = await Payment.findById(payment._id).session(session);
            if (!currentPayment) throw new AppError("Payment record was not found.", 404, "PAYMENT_NOT_FOUND");

            if (currentPayment.status === "paid" || currentPayment.status === "failed" || currentPayment.status === "expired") {
                // A late successful callback after a reservation expired is flagged for manual refund/reconciliation.
                if (currentPayment.status === "expired" && succeeded) {
                    currentPayment.status = "paid_late";
                    currentPayment.needsManualRefund = true;
                    currentPayment.paymobTransactionId = String(transaction.id || "");
                    currentPayment.failureReason = "Payment succeeded after the ticket reservation expired; manual refund/reconciliation required.";
                    await currentPayment.save({ session });
                }
                finalStatus = currentPayment.status;
                return;
            }

            if (currentPayment.status !== "pending") return;

            if (succeeded) {
                const booking = await Booking.findOneAndUpdate(
                    { _id: currentPayment.booking, status: "pending" },
                    { $set: { status: "confirmed" } },
                    { new: true, session }
                );
                if (!booking) throw new AppError("Pending booking was not found for this payment.", 409, "BOOKING_NOT_PENDING");

                const alreadyIssued = await Ticket.exists({ booking: booking._id }).session(session);
                if (!alreadyIssued) {
                    await Ticket.insertMany(createTicketDocuments(booking), { session });
                }

                currentPayment.status = "paid";
                currentPayment.paidAt = new Date();
                currentPayment.paymobTransactionId = String(transaction.id || "");
                currentPayment.failureReason = "";
                await currentPayment.save({ session });
            } else {
                const booking = await Booking.findOneAndUpdate(
                    { _id: currentPayment.booking, status: "pending" },
                    { $set: { status: "cancelled" } },
                    { new: true, session }
                );
                if (booking) await releaseInventory(booking.event, booking.items, session);

                currentPayment.status = "failed";
                currentPayment.paymobTransactionId = String(transaction.id || "");
                currentPayment.failureReason = "Paymob declined or failed the transaction.";
                await currentPayment.save({ session });
            }
            finalStatus = currentPayment.status;
        });
    } finally {
        await session.endSession();
    }

    return { received: true, status: finalStatus };
};

const getPaymentStatus = async (bookingId, userId) => {
    await expirePendingPayments();
    const payment = await Payment.findOne({ booking: bookingId, user: userId }).select("booking status amountCents currency expiresAt paidAt failureReason needsManualRefund createdAt").lean();
    if (!payment) throw new AppError("Payment not found.", 404, "PAYMENT_NOT_FOUND");

    const booking = await Booking.findOne({ _id: payment.booking, user: userId }).select("status totalPrice").lean();
    const tickets = payment.status === "paid" ? await Ticket.find({ booking: payment.booking }).select("_id ticketType qrCode status").lean() : [];

    return {
        bookingId: String(payment.booking),
        bookingStatus: booking?.status || null,
        paymentStatus: payment.status,
        amount: payment.amountCents / 100,
        currency: payment.currency,
        expiresAt: payment.expiresAt,
        paidAt: payment.paidAt,
        failureReason: payment.failureReason,
        needsManualRefund: payment.needsManualRefund,
        tickets,
    };
};

module.exports = {
    createPaymentIntent,
    handleProcessedCallback,
    getPaymentStatus,
    expirePendingPayments,
};
