
const Ticket = require("../../shared/models/tickets");
const Event = require("../../shared/models/events");
const AppError = require("../../shared/utils/AppError");

const { normalizeQrCode } = require("../../shared/utils/qrCode");

// Validate a ticket before checking in an attendee
const validateTicket = async ({ qrCode, eventId, organizerId }) => {

    // 1. Normalize the QR code
    const normalizedQrCode = normalizeQrCode(qrCode);

    // 2. Find the event owned by this organizer
    const event = await Event.findOne({
        _id: eventId,
        organizer: organizerId
    });

    if (!event) {
        throw new AppError(
            "Event not found or you do not own this event",
            404,
            "NOT_FOUND"
        );
    }

    // 3. Check whether the event is active and has not already passed
    if (event.status !== "active") {
        throw new AppError(
            "This event is not active",
            409,
            "EVENT_NOT_ACTIVE"
        );
    }

    if (new Date(event.date) < new Date()) {
        throw new AppError(
            "This event has already passed and its tickets are expired",
            409,
            "TICKET_EXPIRED"
        );
    }

    // 4. Find the ticket using its QR code
    const ticket = await Ticket.findOne({
        qrCode: normalizedQrCode
    });

    if (!ticket) {
        throw new AppError(
            "Ticket not found",
            404,
            "NOT_FOUND"
        );
    }

    // 5. Make sure the ticket belongs to this event
    if (ticket.event.toString() !== event._id.toString()) {
        throw new AppError(
            "This ticket belongs to another event",
            409,
            "TICKET_EVENT_MISMATCH"
        );
    }

    // 6. Check ticket status
    if (ticket.status === "used") {
        throw new AppError(
            "This ticket has already been used",
            409,
            "TICKET_ALREADY_USED"
        );
    }

    if (ticket.status === "cancelled") {
        throw new AppError(
            "This ticket has been cancelled",
            409,
            "TICKET_CANCELLED"
        );
    }

    // Ticket is valid
    return ticket;
};


const checkInTicket = async ({ qrCode, eventId, organizerId }) => {

    // 1. First validate the ticket
    const ticket = await validateTicket({
        qrCode,
        eventId,
        organizerId
    });

    // 2. Atomically change ticket status from valid to used
    const checkedInTicket = await Ticket.findOneAndUpdate(
        {
            _id: ticket._id,
            event: eventId,
            status: "valid"
        },
        {
            $set: {
                status: "used",
                checkedInAt: new Date()
            }
        },
        {
            new: true,
            runValidators: true
        }
    );

    // 3. Handle cases where another request already changed the ticket
    if (!checkedInTicket) {

        const latestTicket = await Ticket.findById(ticket._id)
            .select("status");

        if (!latestTicket) {
            throw new AppError(
                "Ticket no longer exists",
                404,
                "NOT_FOUND"
            );
        }

        if (latestTicket.status === "used") {
            throw new AppError(
                "Ticket has already been checked in",
                409,
                "TICKET_ALREADY_USED"
            );
        }

        if (latestTicket.status === "cancelled") {
            throw new AppError(
                "Ticket has been cancelled",
                409,
                "TICKET_CANCELLED"
            );
        }

        throw new AppError(
            "Unable to check in ticket",
            409,
            "CHECK_IN_CONFLICT"
        );
    }

    // 4. Return the updated ticket
    return checkedInTicket;
};


module.exports = {
    validateTicket,
    checkInTicket
};
