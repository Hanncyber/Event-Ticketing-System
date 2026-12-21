const Ticket = require("../../shared/models/tickets");
const AppError = require("../../shared/utils/AppError");

const ALLOWED_STATUSES = ["valid", "used", "cancelled"];

// Get all tickets belonging to the logged-in attendee
exports.getMyTickets = async (userId, { eventId, bookingId, status } = {}) => {
    const filter = { user: userId };

    if (eventId) {
        filter.event = eventId;
    }

    if (bookingId) {
        filter.booking = bookingId;
    }

    if (status) {
        if (!ALLOWED_STATUSES.includes(status)) {
            throw new AppError(
                "Status must be one of: valid, used, cancelled",
                400,
                "VALIDATION_ERROR"
            );
        }
        filter.status = status;
    }

    const tickets = await Ticket.find(filter)
        .populate("event", "title date venue category imageUrl status")
        .populate("booking", "totalPrice status createdAt")
        .sort({ createdAt: -1 });

    return tickets;
};

// Get one ticket by ID (only the ticket owner or the event's organizer can view it)
exports.getTicketById = async (ticketId, currentUser) => {
    const ticket = await Ticket.findById(ticketId)
        .populate("event", "title date venue category imageUrl status organizer")
        .populate("user", "name email")
        .populate("booking", "totalPrice status createdAt");

    if (!ticket) {
        throw new AppError("Ticket not found", 404, "NOT_FOUND");
    }

    const isOwner = ticket.user && ticket.user._id.equals(currentUser._id);
    const isEventOrganizer =
        currentUser.role === "organizer" &&
        ticket.event &&
        ticket.event.organizer &&
        ticket.event.organizer.equals(currentUser._id);

    if (!isOwner && !isEventOrganizer) {
        throw new AppError(
            "You do not have permission to view this ticket",
            403,
            "FORBIDDEN"
        );
    }

    return ticket;
};
