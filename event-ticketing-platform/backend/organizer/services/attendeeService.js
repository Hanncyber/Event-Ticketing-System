const Event = require("../../shared/models/events");
const Booking = require("../../shared/models/bookings");
const Ticket = require("../../shared/models/tickets");
const User = require("../../shared/models/users");
const Flag = require("../../shared/models/flags");
const AppError = require("../../shared/utils/AppError");
const { parsePagination, buildPaginationMeta } = require("../../shared/utils/pagination");

const SAFE_USER_FIELDS = "_id name email";
const SAFE_EVENT_FIELDS = "_id title date venue status";

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const formatEventSummary = (event, now = new Date()) => {
    if (!event) return event;
    if (event.status === "active" && new Date(event.date) < now) {
        return { ...event, status: "completed" };
    }
    return event;
};

// Verify that an event exists and belongs to the signed-in organizer.
// Returns 404 for both missing events and events owned by another organizer.
const findOwnedEvent = async (organizerId, eventId) => {
    const event = await Event.findOne({
        _id: eventId,
        organizer: organizerId,
    })
        .select(SAFE_EVENT_FIELDS)
        .lean();

    if (!event) {
        throw new AppError("Event not found", 404, "NOT_FOUND");
    }

    return formatEventSummary(event);
};

const getCheckInStatus = (tickets) => {
    if (tickets.used > 0 && tickets.valid === 0) return "checked_in";
    if (tickets.used > 0 && tickets.valid > 0) return "partial";
    return "not_checked_in";
};

// Shared helper used by both organizer-wide bookings and per-event bookings.
const queryBookings = async (baseFilter, query = {}) => {
    const { page, limit, skip } = parsePagination(query);
    const filter = { ...baseFilter };

    if (query.status) {
        filter.status = query.status.trim();
    }

    if (query.search && query.search.trim()) {
        const regex = new RegExp(escapeRegex(query.search.trim()), "i");
        const matchingUsers = await User.find({
            $or: [{ name: regex }, { email: regex }],
        })
            .select("_id")
            .lean();

        if (matchingUsers.length === 0) {
            return {
                bookings: [],
                pagination: buildPaginationMeta(page, limit, 0),
            };
        }

        filter.user = { $in: matchingUsers.map((u) => u._id) };
    }

    const [bookings, total] = await Promise.all([
        Booking.find(filter)
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(limit)
            .populate("user", SAFE_USER_FIELDS)
            .populate("event", SAFE_EVENT_FIELDS)
            .lean(),
        Booking.countDocuments(filter),
    ]);

    return {
        bookings: bookings.map((booking) =>
            booking.event
                ? { ...booking, event: formatEventSummary(booking.event) }
                : booking
        ),
        pagination: buildPaginationMeta(page, limit, total),
    };
};

// List bookings across all events owned by the signed-in organizer.
exports.listOrganizerBookings = async (organizerId, query = {}) => {
    if (query.eventId) {
        const ownedEvent = await findOwnedEvent(organizerId, query.eventId);
        return queryBookings({ event: ownedEvent._id }, query);
    }

    const ownedEvents = await Event.find({ organizer: organizerId })
        .select("_id")
        .lean();

    if (ownedEvents.length === 0) {
        const { page, limit } = parsePagination(query);
        return {
            bookings: [],
            pagination: buildPaginationMeta(page, limit, 0),
        };
    }

    const eventIds = ownedEvents.map((e) => e._id);
    return queryBookings({ event: { $in: eventIds } }, query);
};

// List bookings for one specific event owned by the signed-in organizer.
exports.listEventBookings = async (organizerId, eventId, query = {}) => {
    const event = await findOwnedEvent(organizerId, eventId);
    const { bookings, pagination } = await queryBookings({ event: event._id }, query);

    return {
        event,
        bookings,
        pagination,
    };
};

// Retrieve one booking and its tickets if the booking belongs to the organizer's event.
exports.getBookingDetails = async (organizerId, bookingId) => {
    const booking = await Booking.findById(bookingId)
        .populate("user", SAFE_USER_FIELDS)
        .populate("event", "_id title date venue status organizer")
        .lean();

    if (
        !booking ||
        !booking.event ||
        String(booking.event.organizer) !== String(organizerId)
    ) {
        throw new AppError("Booking not found", 404, "NOT_FOUND");
    }

    const tickets = await Ticket.find({ booking: booking._id })
        .select("_id ticketTypeId ticketType qrCode status checkedInAt createdAt")
        .sort({ createdAt: 1 })
        .lean();

    const { organizer: _omittedOrganizer, ...safeEvent } = booking.event;

    return {
        booking: {
            ...booking,
            event: formatEventSummary(safeEvent),
        },
        tickets,
    };
};

// Build an attendee roster for one owned event, grouped per unique attendee.
exports.getEventAttendees = async (organizerId, eventId, query = {}) => {
    const event = await findOwnedEvent(organizerId, eventId);
    const { page, limit, skip } = parsePagination(query);

    const bookingFilter = { event: event._id };
    if (query.bookingStatus) {
        bookingFilter.status = query.bookingStatus.trim();
    }

    const [bookings, tickets, flags] = await Promise.all([
        Booking.find(bookingFilter)
            .populate("user", SAFE_USER_FIELDS)
            .lean(),
        Ticket.find({ event: event._id })
            .select("user status checkedInAt")
            .lean(),
        Flag.find({ event: event._id, flaggedBy: organizerId })
            .select("_id flaggedUser type reason createdAt")
            .lean(),
    ]);

    // Group bookings by attendee user ID
    const rosterByUser = new Map();

    for (const booking of bookings) {
        if (!booking.user) continue;

        const userId = String(booking.user._id);
        if (!rosterByUser.has(userId)) {
            rosterByUser.set(userId, {
                attendee: {
                    _id: booking.user._id,
                    name: booking.user.name,
                    email: booking.user.email,
                },
                bookingSummary: {
                    bookingCount: 0,
                    bookingStatuses: [],
                    totalTicketsBooked: 0,
                    confirmedBookingValue: 0,
                    latestBookingAt: null,
                },
                tickets: {
                    total: 0,
                    valid: 0,
                    used: 0,
                    cancelled: 0,
                    lastCheckedInAt: null,
                },
                checkInStatus: "not_checked_in",
                isFlagged: false,
                flag: null,
            });
        }

        const entry = rosterByUser.get(userId);
        const summary = entry.bookingSummary;

        summary.bookingCount += 1;
        if (!summary.bookingStatuses.includes(booking.status)) {
            summary.bookingStatuses.push(booking.status);
        }

        for (const item of booking.items || []) {
            summary.totalTicketsBooked += item.quantity ?? 0;
        }

        if (booking.status === "confirmed") {
            summary.confirmedBookingValue += booking.totalPrice ?? 0;
        }

        if (
            booking.createdAt &&
            (!summary.latestBookingAt ||
                new Date(booking.createdAt) > new Date(summary.latestBookingAt))
        ) {
            summary.latestBookingAt = booking.createdAt;
        }
    }

    // Attach ticket check-in counts per attendee
    for (const ticket of tickets) {
        const entry = rosterByUser.get(String(ticket.user));
        if (!entry) continue;

        entry.tickets.total += 1;
        if (ticket.status === "valid") entry.tickets.valid += 1;
        else if (ticket.status === "used") entry.tickets.used += 1;
        else if (ticket.status === "cancelled") entry.tickets.cancelled += 1;

        if (
            ticket.checkedInAt &&
            (!entry.tickets.lastCheckedInAt ||
                new Date(ticket.checkedInAt) > new Date(entry.tickets.lastCheckedInAt))
        ) {
            entry.tickets.lastCheckedInAt = ticket.checkedInAt;
        }
    }

    // Attach organizer's flag info per attendee
    for (const flag of flags) {
        const entry = rosterByUser.get(String(flag.flaggedUser));
        if (!entry) continue;

        entry.isFlagged = true;
        entry.flag = {
            _id: flag._id,
            type: flag.type,
            reason: flag.reason,
            actionTaken: flag.actionTaken || "none",
            createdAt: flag.createdAt,
        };
    }

    // Derive checkInStatus for each attendee
    let attendees = Array.from(rosterByUser.values()).map((entry) => ({
        ...entry,
        checkInStatus: getCheckInStatus(entry.tickets),
    }));

    // Optional search by attendee name or email
    if (query.search && query.search.trim()) {
        const term = query.search.trim().toLowerCase();
        attendees = attendees.filter(
            ({ attendee }) =>
                attendee.name.toLowerCase().includes(term) ||
                attendee.email.toLowerCase().includes(term)
        );
    }

    // Optional filter by derived check-in status
    if (query.checkInStatus) {
        const wanted = query.checkInStatus.trim();
        attendees = attendees.filter((entry) => entry.checkInStatus === wanted);
    }

    // Sort by most recent booking first, then attendee name
    attendees.sort((a, b) => {
        const timeA = a.bookingSummary.latestBookingAt
            ? new Date(a.bookingSummary.latestBookingAt).getTime()
            : 0;
        const timeB = b.bookingSummary.latestBookingAt
            ? new Date(b.bookingSummary.latestBookingAt).getTime()
            : 0;

        if (timeB !== timeA) return timeB - timeA;
        return a.attendee.name.localeCompare(b.attendee.name);
    });

    const total = attendees.length;
    const pagedAttendees = attendees.slice(skip, skip + limit);

    return {
        event,
        attendees: pagedAttendees,
        pagination: buildPaginationMeta(page, limit, total),
    };
};

// Flag an attendee (e.g., for no-show) on an event owned by the signed-in organizer.
exports.flagAttendee = async (organizerId, { eventId, flaggedUserId, type, reason }) => {
    const event = await findOwnedEvent(organizerId, eventId);

    if (String(flaggedUserId) === String(organizerId)) {
        throw new AppError("You cannot flag yourself", 400, "VALIDATION_ERROR");
    }

    const targetUser = await User.findById(flaggedUserId)
        .select("_id name email role")
        .lean();

    if (!targetUser) {
        throw new AppError("Attendee not found", 404, "NOT_FOUND");
    }

    const hasBooking = await Booking.exists({
        event: event._id,
        user: targetUser._id,
    });

    if (!hasBooking) {
        throw new AppError(
            "Only attendees who booked this event can be flagged",
            400,
            "NO_BOOKING_FOR_EVENT"
        );
    }

    const existingFlag = await Flag.exists({
        flaggedBy: organizerId,
        flaggedUser: targetUser._id,
        event: event._id,
    });

    if (existingFlag) {
        throw new AppError(
            "You have already flagged this attendee for this event",
            409,
            "DUPLICATE"
        );
    }

    const createdFlag = await Flag.create({
        flaggedBy: organizerId,
        flaggedUser: targetUser._id,
        event: event._id,
        type: type.trim(),
        reason: reason.trim(),
    });

    return Flag.findById(createdFlag._id)
        .populate("flaggedBy", "_id name email role")
        .populate("flaggedUser", "_id name email role")
        .populate("event", SAFE_EVENT_FIELDS)
        .lean();
};

// List flags associated with events owned by the signed-in organizer.
exports.listOrganizerFlags = async (organizerId, query = {}) => {
    const { page, limit, skip } = parsePagination(query);
    const filter = {};

    if (query.eventId) {
        const ownedEvent = await findOwnedEvent(organizerId, query.eventId);
        filter.event = ownedEvent._id;
    } else {
        const ownedEvents = await Event.find({ organizer: organizerId })
            .select("_id")
            .lean();

        if (ownedEvents.length === 0) {
            return {
                flags: [],
                pagination: buildPaginationMeta(page, limit, 0),
            };
        }

        filter.event = { $in: ownedEvents.map((e) => e._id) };
    }

    if (query.type) {
        filter.type = query.type.trim();
    }

    const [flags, total] = await Promise.all([
        Flag.find(filter)
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(limit)
            .populate("flaggedBy", "_id name email role")
            .populate("flaggedUser", "_id name email role")
            .populate("event", SAFE_EVENT_FIELDS)
            .lean(),
        Flag.countDocuments(filter),
    ]);

    return {
        flags: flags.map((flag) =>
            flag.event ? { ...flag, event: formatEventSummary(flag.event) } : flag
        ),
        pagination: buildPaginationMeta(page, limit, total),
    };
};
