const Event = require("../../shared/models/events");
const Booking = require("../../shared/models/bookings");
const Ticket = require("../../shared/models/tickets");
const Payment = require("../../shared/models/payments");
const AppError = require("../../shared/utils/AppError");
const { generateQrCode } = require("../../shared/utils/qrCode");

const ALLOWED_BOOKING_STATUSES = ["pending", "confirmed", "cancelled"];

// Check if an event has already passed
const isEventPast = (event) => {
    if (!event) return false;
    return event.status === "completed" || new Date(event.date) < new Date();
};

// Mark populated event as "completed" if its date has already passed
const formatBooking = (bookingDoc) => {
    const booking = bookingDoc.toObject ? bookingDoc.toObject() : { ...bookingDoc };

    if (booking.event && booking.event.status === "active" && isEventPast(booking.event)) {
        booking.event = { ...booking.event, status: "completed" };
    }

    return booking;
};

// Helper: atomically decrement Event.ticketTypes[].sold by ticketTypeId
// Used both when cancelling a booking and when rolling back a failed checkout
const releaseSoldTickets = async (eventId, items) => {
    const decUpdate = {};
    const arrayFilters = [];

    items.forEach((item, index) => {
        decUpdate[`ticketTypes.$[t${index}].sold`] = -item.quantity;
        arrayFilters.push({
            [`t${index}._id`]: item.ticketTypeId,
            [`t${index}.sold`]: { $gte: item.quantity },
        });
    });

    await Event.updateOne(
        { _id: eventId },
        { $inc: decUpdate },
        { arrayFilters }
    );
};

// 1. POST /api/bookings
exports.createBooking = async (userId, { eventId, items }) => {
    // Load the event to check status and look up authoritative ticketTypeId & price
    const event = await Event.findById(eventId);

    if (!event) {
        throw new AppError("Event not found", 404, "NOT_FOUND");
    }

    if (event.status !== "active" || new Date(event.date) <= new Date()) {
        throw new AppError(
            "Event is not active for booking",
            409,
            "EVENT_NOT_ACTIVE"
        );
    }

    // Resolve ticketTypeId, canonical name, and unit price strictly on the server
    const resolvedItems = items.map((requestedItem) => {
        const normalizedName = requestedItem.ticketType.trim().toLowerCase();
        const matchedType = event.ticketTypes.find(
            (tt) => tt.name.trim().toLowerCase() === normalizedName
        );

        if (!matchedType) {
            throw new AppError(
                `Ticket type '${requestedItem.ticketType.trim()}' not found for this event`,
                404,
                "NOT_FOUND"
            );
        }

        return {
            ticketTypeId: matchedType._id,
            ticketType: matchedType.name,
            quantity: requestedItem.quantity,
            price: matchedType.price,
        };
    });

    const totalPrice = resolvedItems.reduce(
        (sum, item) => sum + item.price * item.quantity,
        0
    );

    // CAPACITY RULE: atomically check (sold + qty <= quantity) and increment sold
    // in ONE MongoDB findOneAndUpdate so concurrent requests can never oversell
    const capacityChecks = resolvedItems.map((item) => ({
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
                                    {
                                        $lte: [
                                            { $add: ["$$tt.sold", item.quantity] },
                                            "$$tt.quantity",
                                        ],
                                    },
                                ],
                            },
                        },
                    },
                },
                0,
            ],
        },
    }));

    const incUpdate = {};
    const arrayFilters = [];

    resolvedItems.forEach((item, index) => {
        incUpdate[`ticketTypes.$[t${index}].sold`] = item.quantity;
        arrayFilters.push({ [`t${index}._id`]: item.ticketTypeId });
    });

    const updatedEvent = await Event.findOneAndUpdate(
        {
            _id: eventId,
            status: "active",
            $and: capacityChecks,
        },
        { $inc: incUpdate },
        {
            arrayFilters,
            returnDocument: "after",
        }
    );

    // If null, either capacity was exceeded under concurrency or the event stopped being active
    if (!updatedEvent) {
        const latestEvent = await Event.findById(eventId).select("status");

        if (!latestEvent) {
            throw new AppError("Event not found", 404, "NOT_FOUND");
        }

        if (latestEvent.status !== "active") {
            throw new AppError(
                "Event is not active for booking",
                409,
                "EVENT_NOT_ACTIVE"
            );
        }

        throw new AppError(
            "Insufficient tickets available",
            409,
            "INSUFFICIENT_TICKETS"
        );
    }

    // Save the confirmed booking and generate 1 Ticket per unit with a unique qrCode.
    // If anything fails here, roll back both the booking/tickets and the incremented sold count.
    let booking = null;

    try {
        booking = await Booking.create({
            user: userId,
            event: eventId,
            items: resolvedItems,
            totalPrice,
            status: "confirmed",
        });

        const usedCodes = new Set();
        const ticketDocs = [];

        for (const item of resolvedItems) {
            for (let i = 0; i < item.quantity; i += 1) {
                let qrCode = generateQrCode();
                while (usedCodes.has(qrCode)) {
                    qrCode = generateQrCode();
                }
                usedCodes.add(qrCode);

                ticketDocs.push({
                    booking: booking._id,
                    event: eventId,
                    user: userId,
                    ticketTypeId: item.ticketTypeId,
                    ticketType: item.ticketType,
                    qrCode,
                    status: "valid",
                });
            }
        }

        const tickets = await Ticket.insertMany(ticketDocs);

        return { booking, tickets };
    } catch (error) {
        if (booking) {
            await Booking.findByIdAndDelete(booking._id).catch(() => {});
            await Ticket.deleteMany({ booking: booking._id }).catch(() => {});
        }
        await releaseSoldTickets(eventId, resolvedItems).catch(() => {});
        throw error;
    }
};

// 2. GET /api/bookings/me
exports.getMyBookings = async (userId, { status } = {}) => {
    const filter = { user: userId };

    if (status) {
        if (!ALLOWED_BOOKING_STATUSES.includes(status)) {
            throw new AppError(
                "Status must be one of: pending, confirmed, cancelled",
                400,
                "VALIDATION_ERROR"
            );
        }
        filter.status = status;
    }

    const bookings = await Booking.find(filter)
        .populate("event", "title date venue category imageUrl status")
        .sort({ createdAt: -1 });

    return bookings.map(formatBooking);
};

// 3. GET /api/bookings/:bookingId
exports.getBookingById = async (bookingId, currentUser) => {
    const booking = await Booking.findById(bookingId)
        .populate("event", "title date venue category imageUrl status organizer")
        .populate("user", "name email");

    if (!booking) {
        throw new AppError("Booking not found", 404, "NOT_FOUND");
    }

    const isOwner = booking.user && booking.user._id.equals(currentUser._id);
    const isEventOrganizer =
        currentUser.role === "organizer" &&
        booking.event &&
        booking.event.organizer &&
        booking.event.organizer.equals(currentUser._id);

    if (!isOwner && !isEventOrganizer) {
        throw new AppError(
            "You do not have permission to view this booking",
            403,
            "FORBIDDEN"
        );
    }

    const formattedBooking = formatBooking(booking);
    const pastEvent = isEventPast(formattedBooking.event);

    const ticketDocs = await Ticket.find({ booking: booking._id }).sort({
        createdAt: 1,
    });

    const tickets = ticketDocs.map((doc) => {
        const ticket = doc.toObject();
        if (ticket.status === "valid" && pastEvent) {
            ticket.status = "expired";
        }
        return ticket;
    });

    return { booking: formattedBooking, tickets };
};

// 4. PATCH /api/bookings/:bookingId/cancel
exports.cancelBooking = async (bookingId, userId) => {
    const booking = await Booking.findById(bookingId);

    if (!booking) {
        throw new AppError("Booking not found", 404, "NOT_FOUND");
    }

    if (!booking.user.equals(userId)) {
        throw new AppError(
            "You do not have permission to cancel this booking",
            403,
            "FORBIDDEN"
        );
    }

    if (booking.status === "cancelled") {
        throw new AppError(
            "Booking is already cancelled",
            409,
            "ALREADY_CANCELLED"
        );
    }

    const event = await Event.findById(booking.event).select("status date");
    if (isEventPast(event)) {
        throw new AppError(
            "Cannot cancel a booking after the event has already passed",
            409,
            "EVENT_PASSED"
        );
    }

    const linkedPayment = await Payment.findOne({
        booking: booking._id,
    }).select("_id status").lean();

    if (linkedPayment?.status === "pending") {
        throw new AppError(
            "This booking has a pending Paymob payment. Complete or wait for the payment to expire before cancelling it.",
            409,
            "PAYMENT_PENDING"
        );
    }

    const isPaidPaymob =
        linkedPayment?.status === "paid" || linkedPayment?.status === "paid_late";

    const hasUsedTicket = await Ticket.exists({
        booking: booking._id,
        status: "used",
    });

    if (hasUsedTicket) {
        throw new AppError(
            "Cannot cancel a booking because at least one ticket has already been used",
            409,
            "TICKET_ALREADY_USED"
        );
    }

    // Atomically flip status so two simultaneous cancel requests can never decrement sold twice
    const cancelledBooking = await Booking.findOneAndUpdate(
        { _id: booking._id, status: { $ne: "cancelled" } },
        { $set: { status: "cancelled" } },
        { returnDocument: "after" }
    );

    if (!cancelledBooking) {
        throw new AppError(
            "Booking is already cancelled",
            409,
            "ALREADY_CANCELLED"
        );
    }

    // Cancel all valid tickets and release capacity back to the event
    await Ticket.updateMany(
        { booking: booking._id, status: "valid" },
        { $set: { status: "cancelled" } }
    );

    await releaseSoldTickets(booking.event, booking.items);

    if (isPaidPaymob) {
        await Payment.updateOne(
            { _id: linkedPayment._id },
            {
                $set: {
                    status: "refunded",
                    refundedAt: new Date(),
                    needsManualRefund: false,
                },
            }
        );
    }

    const shouldRefund = isPaidPaymob || (booking.totalPrice ?? 0) > 0;
    const refund = shouldRefund
        ? {
              initiated: true,
              amount: booking.totalPrice,
              currency: "EGP",
              message: "Money will be refunded in 3 to 5 business days",
          }
        : null;

    return {
        booking: cancelledBooking,
        refund,
    };
};