
const mongoose = require("mongoose");

const Event = require("../../shared/models/events");
const Booking = require("../../shared/models/bookings");
const Ticket = require("../../shared/models/tickets");
const User = require("../../shared/models/users");
const Flag = require("../../shared/models/flags");
const AppError = require("../../shared/utils/AppError");
const { parsePagination, buildPaginationMeta } = require("../../shared/utils/pagination");

const SAFE_USER_FIELDS = "_id name email";
const SAFE_EVENT_FIELDS = "_id title date venue status";

const toObjectId = (id) => new mongoose.Types.ObjectId(String(id));

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// Verify that the event exists and belongs to the authenticated organizer.
// Returns 404 for both missing events and events owned by another organizer
// (matching organizer event endpoints in API-CONTRACT.md).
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

    return event;
};

// Shared booking query helper used by both global organizer bookings and per-event bookings.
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
        bookings,
        pagination: buildPaginationMeta(page, limit, total),
    };
};

// List bookings across all events owned by the authenticated organizer (optionally filtered by eventId).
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

// List bookings for one specific event owned by the authenticated organizer.
exports.listEventBookings = async (organizerId, eventId, query = {}) => {
    const event = await findOwnedEvent(organizerId, eventId);
    const { bookings, pagination } = await queryBookings({ event: event._id }, query);

    return {
        event,
        bookings,
        pagination,
    };
};

// Retrieve a single booking and its associated tickets if the booking's event belongs to the organizer.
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
            event: safeEvent,
        },
        tickets,
    };
};

// Build an attendee roster for one owned event, aggregated per unique attendee.
// Includes booking totals, confirmed booking value, ticket check-in breakdown, and flag status.
exports.getEventAttendees = async (organizerId, eventId, query = {}) => {
    const event = await findOwnedEvent(organizerId, eventId);
    const { page, limit, skip } = parsePagination(query);

    const eventObjectId = toObjectId(event._id);
    const organizerObjectId = toObjectId(organizerId);

    const bookingMatch = { event: eventObjectId };
    if (query.bookingStatus) {
        bookingMatch.status = query.bookingStatus.trim();
    }

    const pipeline = [
        { $match: bookingMatch },
        {
            $group: {
                _id: "$user",
                bookingCount: { $sum: 1 },
                bookingStatuses: { $addToSet: "$status" },
                totalTicketsBooked: {
                    $sum: { $sum: "$items.quantity" },
                },
                confirmedBookingValue: {
                    $sum: {
                        $cond: [{ $eq: ["$status", "confirmed"] }, "$totalPrice", 0],
                    },
                },
                latestBookingAt: { $max: "$createdAt" },
            },
        },
        {
            $lookup: {
                from: User.collection.name,
                localField: "_id",
                foreignField: "_id",
                as: "userDoc",
                pipeline: [
                    { $project: { _id: 1, name: 1, email: 1 } },
                ],
            },
        },
        { $unwind: "$userDoc" },
        {
            $lookup: {
                from: Ticket.collection.name,
                let: { attendeeId: "$_id" },
                pipeline: [
                    {
                        $match: {
                            $expr: {
                                $and: [
                                    { $eq: ["$event", eventObjectId] },
                                    { $eq: ["$user", "$$attendeeId"] },
                                ],
                            },
                        },
                    },
                    {
                        $group: {
                            _id: null,
                            total: { $sum: 1 },
                            valid: {
                                $sum: { $cond: [{ $eq: ["$status", "valid"] }, 1, 0] },
                            },
                            used: {
                                $sum: { $cond: [{ $eq: ["$status", "used"] }, 1, 0] },
                            },
                            cancelled: {
                                $sum: { $cond: [{ $eq: ["$status", "cancelled"] }, 1, 0] },
                            },
                            lastCheckedInAt: { $max: "$checkedInAt" },
                        },
                    },
                ],
                as: "ticketStats",
            },
        },
        {
            $lookup: {
                from: Flag.collection.name,
                let: { attendeeId: "$_id" },
                pipeline: [
                    {
                        $match: {
                            $expr: {
                                $and: [
                                    { $eq: ["$event", eventObjectId] },
                                    { $eq: ["$flaggedUser", "$$attendeeId"] },
                                    { $eq: ["$flaggedBy", organizerObjectId] },
                                ],
                            },
                        },
                    },
                    { $project: { _id: 1, type: 1, reason: 1, createdAt: 1 } },
                ],
                as: "organizerFlags",
            },
        },
        {
            $addFields: {
                ticketSummary: {
                    $ifNull: [
                        { $arrayElemAt: ["$ticketStats", 0] },
                        {
                            total: 0,
                            valid: 0,
                            used: 0,
                            cancelled: 0,
                            lastCheckedInAt: null,
                        },
                    ],
                },
            },
        },
        {
            $project: {
                _id: 0,
                attendee: "$userDoc",
                bookingSummary: {
                    bookingCount: "$bookingCount",
                    bookingStatuses: "$bookingStatuses",
                    totalTicketsBooked: "$totalTicketsBooked",
                    confirmedBookingValue: "$confirmedBookingValue",
                    latestBookingAt: "$latestBookingAt",
                },
                tickets: {
                    total: "$ticketSummary.total",
                    valid: "$ticketSummary.valid",
                    used: "$ticketSummary.used",
                    cancelled: "$ticketSummary.cancelled",
                    lastCheckedInAt: "$ticketSummary.lastCheckedInAt",
                },
                checkInStatus: {
                    $switch: {
                        branches: [
                            {
                                case: {
                                    $and: [
                                        { $gt: ["$ticketSummary.used", 0] },
                                        { $eq: ["$ticketSummary.valid", 0] },
                                    ],
                                },
                                then: "checked_in",
                            },
                            {
                                case: {
                                    $and: [
                                        { $gt: ["$ticketSummary.used", 0] },
                                        { $gt: ["$ticketSummary.valid", 0] },
                                    ],
                                },
                                then: "partial",
                            },
                        ],
                        default: "not_checked_in",
                    },
                },
                isFlagged: { $gt: [{ $size: "$organizerFlags" }, 0] },
                flag: { $ifNull: [{ $arrayElemAt: ["$organizerFlags", 0] }, null] },
            },
        },
    ];

    // Optional search by attendee name or email
    if (query.search && query.search.trim()) {
        const regex = new RegExp(escapeRegex(query.search.trim()), "i");
        pipeline.push({
            $match: {
                $or: [
                    { "attendee.name": regex },
                    { "attendee.email": regex },
                ],
            },
        });
    }

    // Optional filter by derived check-in status
    if (query.checkInStatus) {
        pipeline.push({
            $match: { checkInStatus: query.checkInStatus.trim() },
        });
    }

    pipeline.push(
        { $sort: { "bookingSummary.latestBookingAt": -1, "attendee.name": 1 } },
        {
            $facet: {
                attendees: [{ $skip: skip }, { $limit: limit }],
                totalCount: [{ $count: "total" }],
            },
        }
    );

    const [result] = await Booking.aggregate(pipeline);
    const attendees = result?.attendees || [];
    const total = result?.totalCount?.[0]?.total || 0;

    return {
        event,
        attendees,
        pagination: buildPaginationMeta(page, limit, total),
    };
};

// Flag an attendee (e.g., for no-show) on an event owned by the authenticated organizer.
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

// List flags associated with events owned by the authenticated organizer.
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
        flags,
        pagination: buildPaginationMeta(page, limit, total),
    };
};
