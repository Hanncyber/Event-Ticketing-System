const Flag = require("../models/flags");
const Event = require("../models/events");
const User = require("../models/users");
const Booking = require("../models/bookings");
const Ticket = require("../models/tickets");
const AppError = require("../utils/AppError");

// Helper: atomically release Event.ticketTypes[].sold when removing a flagged attendee
const releaseSoldTickets = async (eventId, items) => {
    if (!Array.isArray(items) || items.length === 0) return;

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

// Get all flag notifications received by the logged-in user (attendee or organizer)
exports.getFlagsAgainstMe = async (userId, { unreadOnly } = {}) => {
    const filter = { flaggedUser: userId };

    if (unreadOnly === "true" || unreadOnly === true) {
        filter.isRead = false;
    }

    const [flags, unreadCount] = await Promise.all([
        Flag.find(filter)
            .populate("flaggedBy", "name role")
            .populate("event", "title date venue status")
            .sort({ createdAt: -1 }),
        Flag.countDocuments({ flaggedUser: userId, isRead: false }),
    ]);

    return {
        unreadCount,
        flags,
    };
};

// Mark a flag notification as read by the flagged user
exports.markFlagAsRead = async (flagId, userId) => {
    const flag = await Flag.findById(flagId);

    if (!flag) {
        throw new AppError("Flag not found", 404, "NOT_FOUND");
    }

    if (!flag.flaggedUser.equals(userId)) {
        throw new AppError(
            "You can only mark your own flag notifications as read",
            403,
            "FORBIDDEN"
        );
    }

    if (!flag.isRead) {
        flag.isRead = true;
        flag.readAt = new Date();
        await flag.save();
    }

    return flag;
};

// Organizer removes a flagged attendee from their event (cancels active bookings & valid tickets and frees capacity)
exports.removeFlaggedAttendeeFromEvent = async (flagId, organizerId) => {
    const flag = await Flag.findById(flagId)
        .populate("event", "title organizer status")
        .populate("flaggedUser", "name email role");

    if (!flag) {
        throw new AppError("Flag not found", 404, "NOT_FOUND");
    }

    if (!flag.event || !flag.event.organizer.equals(organizerId)) {
        throw new AppError(
            "You can only remove attendees from your own events",
            403,
            "FORBIDDEN"
        );
    }

    if (!flag.flaggedUser || flag.flaggedUser.role !== "attendee") {
        throw new AppError(
            "Only flagged attendees can be removed from an event",
            400,
            "VALIDATION_ERROR"
        );
    }

    if (flag.actionTaken === "removed_from_event") {
        throw new AppError(
            "This attendee has already been removed from the event",
            409,
            "ALREADY_REMOVED"
        );
    }

    // Cancel all non-cancelled bookings for this attendee on this event
    const activeBookings = await Booking.find({
        event: flag.event._id,
        user: flag.flaggedUser._id,
        status: { $ne: "cancelled" },
    });

    let cancelledBookingsCount = 0;
    let cancelledTicketsCount = 0;

    for (const booking of activeBookings) {
        const cancelled = await Booking.findOneAndUpdate(
            { _id: booking._id, status: { $ne: "cancelled" } },
            { $set: { status: "cancelled" } },
            { returnDocument: "after" }
        );

        if (!cancelled) continue;

        cancelledBookingsCount += 1;

        const ticketUpdate = await Ticket.updateMany(
            { booking: booking._id, status: "valid" },
            { $set: { status: "cancelled" } }
        );

        cancelledTicketsCount += ticketUpdate.modifiedCount || 0;
        await releaseSoldTickets(flag.event._id, booking.items);
    }

    // Record the action and mark the flag unread again so the attendee is notified of removal
    flag.actionTaken = "removed_from_event";
    flag.actionTakenAt = new Date();
    flag.isRead = false;
    flag.readAt = null;
    await flag.save();

    return {
        flag,
        cancelledBookingsCount,
        cancelledTicketsCount,
    };
};
