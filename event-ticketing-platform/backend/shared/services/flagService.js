const Flag = require("../models/flags");
const Event = require("../models/events");
const User = require("../models/users");
const Booking = require("../models/bookings");
const AppError = require("../utils/AppError");

// Create a flag (attendee flagging an organizer, or organizer flagging an attendee)
exports.createFlag = async (
    currentUser,
    { eventId, flaggedUserId, type, reason }
) => {
    // Prevent flagging yourself
    if (String(currentUser._id) === String(flaggedUserId)) {
        throw new AppError(
            "You cannot flag yourself",
            400,
            "VALIDATION_ERROR"
        );
    }

    const event = await Event.findById(eventId);
    if (!event) {
        throw new AppError("Event not found", 404, "NOT_FOUND");
    }

    const targetUser = await User.findById(flaggedUserId);
    if (!targetUser) {
        throw new AppError("Flagged user not found", 404, "NOT_FOUND");
    }

    // Role-specific checks so users only flag valid targets for an event
    if (currentUser.role === "attendee") {
        if (
            targetUser.role !== "organizer" ||
            !event.organizer.equals(targetUser._id)
        ) {
            throw new AppError(
                "Attendees can only flag the organizer of this event",
                400,
                "VALIDATION_ERROR"
            );
        }

        if (type === "no_show") {
            throw new AppError(
                "Attendees cannot submit a no_show flag",
                400,
                "VALIDATION_ERROR"
            );
        }
    } else if (currentUser.role === "organizer") {
        if (!event.organizer.equals(currentUser._id)) {
            throw new AppError(
                "You can only flag attendees for your own events",
                403,
                "FORBIDDEN"
            );
        }

        if (targetUser.role !== "attendee") {
            throw new AppError(
                "Organizers can only flag attendees",
                400,
                "VALIDATION_ERROR"
            );
        }

        const hasBooking = await Booking.exists({
            event: eventId,
            user: flaggedUserId,
        });

        if (!hasBooking) {
            throw new AppError(
                "This attendee has no booking for this event",
                400,
                "VALIDATION_ERROR"
            );
        }
    }

    // Prevent duplicate flags for the same user & event
    const alreadyFlagged = await Flag.exists({
        flaggedBy: currentUser._id,
        flaggedUser: flaggedUserId,
        event: eventId,
    });

    if (alreadyFlagged) {
        throw new AppError(
            "You have already flagged this user for this event",
            409,
            "DUPLICATE"
        );
    }

    const flag = await Flag.create({
        flaggedBy: currentUser._id,
        flaggedUser: flaggedUserId,
        event: eventId,
        type,
        reason: reason.trim(),
    });

    return flag;
};

// Get all flags submitted by the logged-in user
exports.getMyFlags = async (userId, { eventId } = {}) => {
    const filter = { flaggedBy: userId };

    if (eventId) {
        filter.event = eventId;
    }

    const flags = await Flag.find(filter)
        .populate("flaggedUser", "name email role")
        .populate("event", "title date venue status")
        .sort({ createdAt: -1 });

    return flags;
};
