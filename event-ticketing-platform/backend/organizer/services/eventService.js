const Event = require("../../shared/models/events");
const Booking = require("../../shared/models/bookings");
const Ticket = require("../../shared/models/tickets");
const AppError = require("../../shared/utils/AppError");

const invalidTicketUpdate = (field, message) => {
    const error = new AppError("Event validation failed", 400, "VALIDATION_ERROR");
    error.errors = [{ field, message }];
    return error;
};

const mergeTicketTypes = (current, changes) => {
    const merged = [...current];
    const positions = new Map(current.map((ticket, index) => [String(ticket._id), index]));

    changes.forEach(({ _id, name, price, quantity }, index) => {
        if (_id === undefined) {
            merged.push({ name, price, quantity, sold: 0 });
            return;
        }

        const position = positions.get(_id.toLowerCase());
        if (position === undefined) {
            throw invalidTicketUpdate(`ticketTypes.${index}._id`, "Ticket type does not belong to this event");
        }

        const storedTicket = current[position];
        const sold = storedTicket.sold ?? 0;
        if (quantity < sold) {
            throw invalidTicketUpdate(`ticketTypes.${index}.quantity`, "Quantity cannot be less than tickets already sold");
        }

        merged[position] = { ...storedTicket, name, price, quantity, sold };
    });

    const names = merged.map(({ name }) => name.trim().toLowerCase());
    if (new Set(names).size !== names.length) {
        throw invalidTicketUpdate("ticketTypes", "Ticket type names must be unique within an event");
    }

    return merged;
};

exports.createEvent = (organizerId, input) => {
    const { title, description, category, date, venue, imageUrl, ticketTypes } = input;

    return Event.create({
        title,
        description,
        category,
        date,
        venue,
        imageUrl,
        organizer: organizerId,
        ticketTypes: ticketTypes.map(({ name, price, quantity }) => ({ name, price, quantity })),
    });
};

const isPastActiveEvent = (event, now = new Date()) =>
    Boolean(event && event.status === "active" && new Date(event.date) < now);

const formatEventStatus = (eventDoc, now = new Date()) => {
    const event = eventDoc.toObject ? eventDoc.toObject() : { ...eventDoc };
    if (isPastActiveEvent(event, now)) {
        event.status = "completed";
    }
    return event;
};

exports.listEvents = async (organizerId, status) => {
    const now = new Date();
    const filter = { organizer: organizerId };

    if (status === "active") {
        filter.status = "active";
        filter.date = { $gte: now };
    } else if (status === "completed") {
        filter.$or = [
            { status: "completed" },
            { status: "active", date: { $lt: now } },
        ];
    } else if (status !== undefined) {
        filter.status = status;
    }

    const events = await Event.find(filter);
    return events.map((event) => formatEventStatus(event, now));
};

exports.getEvent = async (organizerId, eventId) => {
    const event = await Event.findOne({ _id: eventId, organizer: organizerId });
    if (!event) {
        throw new AppError("Event not found", 404, "NOT_FOUND");
    }

    return formatEventStatus(event);
};

exports.updateEvent = async (organizerId, eventId, input) => {
    const ownerFilter = { _id: eventId, organizer: organizerId };
    const { ticketTypes, ...fields } = input;

    for (let attempt = 0; attempt < 3; attempt += 1) {
        const current = await Event.findOne(ownerFilter).lean();
        if (!current) {
            throw new AppError("Event not found", 404, "NOT_FOUND");
        }
        if (current.status !== "active" || isPastActiveEvent(current)) {
            throw new AppError("Event is not active", 409, "EVENT_NOT_ACTIVE");
        }

        const filter = { ...ownerFilter, status: "active", date: { $gte: new Date() } };
        const changes = { ...fields };
        if (ticketTypes !== undefined) {
            changes.ticketTypes = mergeTicketTypes(current.ticketTypes, ticketTypes);
            // Retry against fresh counts if a booking or another edit changes the stored array.
            filter.$expr = { $eq: ["$ticketTypes", { $literal: current.ticketTypes }] };
        }

        const updated = await Event.findOneAndUpdate(filter, { $set: changes }, {
            returnDocument: "after",
            runValidators: true,
        });
        if (updated) {
            return updated;
        }
    }

    throw new AppError("Event changed during the update. Try again.", 409, "EVENT_UPDATE_CONFLICT");
};

exports.cancelEvent = (organizerId, eventId) => {
    const ownerFilter = { _id: eventId, organizer: organizerId };

    return Event.db.transaction(async (session) => {
        const now = new Date();
        const event = await Event.findOneAndUpdate(
            { ...ownerFilter, status: "active", date: { $gte: now } },
            { $set: { status: "cancelled" } },
            { session, returnDocument: "after", projection: { _id: 1, status: 1 } }
        ).lean();

        if (!event) {
            const current = await Event.findOne(ownerFilter, { _id: 1, status: 1, date: 1 }, { session }).lean();
            if (!current) {
                throw new AppError("Event not found", 404, "NOT_FOUND");
            }
            if (current.status === "cancelled") {
                return current;
            }
            throw new AppError("Event is not active", 409, "EVENT_NOT_ACTIVE");
        }

        await Booking.updateMany(
            { event: event._id, status: { $in: ["pending", "confirmed"] } },
            { $set: { status: "cancelled" } },
            { session }
        );
        await Ticket.updateMany(
            { event: event._id, status: "valid" },
            { $set: { status: "cancelled" } },
            { session }
        );

        return event;
    });
};
