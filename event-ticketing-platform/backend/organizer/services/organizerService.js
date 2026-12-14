const mongoose = require("mongoose");

const Event = require("../../shared/models/events");
const Booking = require("../../shared/models/bookings");
const Ticket = require("../../shared/models/tickets");
const Review = require("../../shared/models/reviews");
const Flag = require("../../shared/models/flags");
const AppError = require("../../shared/utils/AppError");

const SAFE_USER_FIELDS = "_id name email";
const SAFE_EVENT_FIELDS = "_id title date venue status";
const UPCOMING_EVENTS_LIMIT = 5;
const RECENT_BOOKINGS_LIMIT = 5;

const toObjectId = (id) => new mongoose.Types.ObjectId(String(id));

const roundToTwo = (value) => Math.round(value * 100) / 100;

const calculateRate = (numerator, denominator) => {
    if (!denominator || denominator <= 0) {
        return 0;
    }

    return roundToTwo((numerator / denominator) * 100);
};

const summarizeTicketTypes = (ticketTypes = []) => {
    let totalCapacity = 0;
    let totalSold = 0;

    for (const ticketType of ticketTypes) {
        const quantity = ticketType.quantity ?? 0;
        const sold = ticketType.sold ?? 0;
        totalCapacity += quantity;
        totalSold += sold;
    }

    const remainingTickets = Math.max(0, totalCapacity - totalSold);

    return {
        totalCapacity,
        totalSold,
        remainingTickets,
        sellThroughRate: calculateRate(totalSold, totalCapacity),
    };
};

const summarizeBookingGroups = (groups = []) => {
    const summary = {
        total: 0,
        confirmed: 0,
        pending: 0,
        cancelled: 0,
        confirmedBookingValue: 0,
    };

    for (const group of groups) {
        const count = group.count ?? 0;
        summary.total += count;

        if (group._id === "confirmed") {
            summary.confirmed = count;
            summary.confirmedBookingValue = roundToTwo(group.totalValue ?? 0);
        } else if (group._id === "pending") {
            summary.pending = count;
        } else if (group._id === "cancelled") {
            summary.cancelled = count;
        }
    }

    return summary;
};

const summarizeTicketGroups = (groups = []) => {
    const summary = {
        total: 0,
        valid: 0,
        used: 0,
        cancelled: 0,
        checkInRate: 0,
    };

    for (const group of groups) {
        const count = group.count ?? 0;
        summary.total += count;

        if (group._id === "valid") {
            summary.valid = count;
        } else if (group._id === "used") {
            summary.used = count;
        } else if (group._id === "cancelled") {
            summary.cancelled = count;
        }
    }

    const activeTickets = summary.valid + summary.used;
    summary.checkInRate = calculateRate(summary.used, activeTickets);

    return summary;
};

const summarizeReviewGroups = (groups = []) => {
    const stats = groups[0];
    if (!stats || !stats.totalReviews) {
        return {
            totalReviews: 0,
            averageRating: 0,
        };
    }

    return {
        totalReviews: stats.totalReviews,
        averageRating: roundToTwo(stats.averageRating ?? 0),
    };
};

// Build the organizer-wide dashboard summary across all events owned by the authenticated organizer.
exports.getDashboard = async (organizerId) => {
    const ownedEvents = await Event.find({ organizer: organizerId })
        .select("_id title category date venue status ticketTypes createdAt")
        .lean();

    const eventSummary = {
        total: ownedEvents.length,
        active: 0,
        cancelled: 0,
        completed: 0,
    };

    let totalCapacity = 0;
    let totalSold = 0;

    for (const event of ownedEvents) {
        if (event.status === "active") eventSummary.active += 1;
        else if (event.status === "cancelled") eventSummary.cancelled += 1;
        else if (event.status === "completed") eventSummary.completed += 1;

        const inv = summarizeTicketTypes(event.ticketTypes);
        totalCapacity += inv.totalCapacity;
        totalSold += inv.totalSold;
    }

    const inventorySummary = {
        totalCapacity,
        totalSold,
        remainingTickets: Math.max(0, totalCapacity - totalSold),
        sellThroughRate: calculateRate(totalSold, totalCapacity),
    };

    if (ownedEvents.length === 0) {
        return {
            summary: {
                events: eventSummary,
                inventory: inventorySummary,
                bookings: summarizeBookingGroups([]),
                tickets: summarizeTicketGroups([]),
                reviews: summarizeReviewGroups([]),
                flags: { totalFlags: 0 },
            },
            upcomingEvents: [],
            recentBookings: [],
        };
    }

    const eventIds = ownedEvents.map((event) => toObjectId(event._id));
    const now = new Date();

    const upcomingEvents = ownedEvents
        .filter((event) => event.status === "active" && new Date(event.date) >= now)
        .sort((a, b) => new Date(a.date) - new Date(b.date))
        .slice(0, UPCOMING_EVENTS_LIMIT)
        .map((event) => {
            const inv = summarizeTicketTypes(event.ticketTypes);
            return {
                _id: event._id,
                title: event.title,
                category: event.category,
                date: event.date,
                venue: event.venue,
                status: event.status,
                totalCapacity: inv.totalCapacity,
                totalSold: inv.totalSold,
                remainingTickets: inv.remainingTickets,
                sellThroughRate: inv.sellThroughRate,
            };
        });

    const [bookingGroups, ticketGroups, reviewGroups, totalFlags, recentBookings] =
        await Promise.all([
            Booking.aggregate([
                { $match: { event: { $in: eventIds } } },
                {
                    $group: {
                        _id: "$status",
                        count: { $sum: 1 },
                        totalValue: { $sum: "$totalPrice" },
                    },
                },
            ]),
            Ticket.aggregate([
                { $match: { event: { $in: eventIds } } },
                {
                    $group: {
                        _id: "$status",
                        count: { $sum: 1 },
                    },
                },
            ]),
            Review.aggregate([
                { $match: { event: { $in: eventIds } } },
                {
                    $group: {
                        _id: null,
                        totalReviews: { $sum: 1 },
                        averageRating: { $avg: "$rating" },
                    },
                },
            ]),
            Flag.countDocuments({ event: { $in: eventIds } }),
            Booking.find({ event: { $in: eventIds } })
                .sort({ createdAt: -1 })
                .limit(RECENT_BOOKINGS_LIMIT)
                .populate("user", SAFE_USER_FIELDS)
                .populate("event", SAFE_EVENT_FIELDS)
                .lean(),
        ]);

    return {
        summary: {
            events: eventSummary,
            inventory: inventorySummary,
            bookings: summarizeBookingGroups(bookingGroups),
            tickets: summarizeTicketGroups(ticketGroups),
            reviews: summarizeReviewGroups(reviewGroups),
            flags: { totalFlags },
        },
        upcomingEvents,
        recentBookings,
    };
};

// Build detailed performance analytics for a single event owned by the authenticated organizer.
exports.getEventAnalytics = async (organizerId, eventId) => {
    const event = await Event.findOne({
        _id: eventId,
        organizer: organizerId,
    })
        .select("_id title category date venue status ticketTypes")
        .lean();

    if (!event) {
        throw new AppError("Event not found", 404, "NOT_FOUND");
    }

    const eventObjectId = toObjectId(event._id);

    const [
        bookingGroups,
        confirmedByTypeGroups,
        activeAttendeeIds,
        ticketGroupsByType,
        reviewGroups,
        totalFlags,
    ] = await Promise.all([
        Booking.aggregate([
            { $match: { event: eventObjectId } },
            {
                $group: {
                    _id: "$status",
                    count: { $sum: 1 },
                    totalValue: { $sum: "$totalPrice" },
                },
            },
        ]),
        Booking.aggregate([
            { $match: { event: eventObjectId, status: "confirmed" } },
            { $unwind: "$items" },
            {
                $group: {
                    _id: "$items.ticketTypeId",
                    bookedQuantity: { $sum: "$items.quantity" },
                    confirmedBookingValue: {
                        $sum: { $multiply: ["$items.price", "$items.quantity"] },
                    },
                },
            },
        ]),
        Booking.distinct("user", {
            event: eventObjectId,
            status: { $ne: "cancelled" },
        }),
        Ticket.aggregate([
            { $match: { event: eventObjectId } },
            {
                $group: {
                    _id: {
                        ticketTypeId: "$ticketTypeId",
                        status: "$status",
                    },
                    count: { $sum: 1 },
                },
            },
        ]),
        Review.aggregate([
            { $match: { event: eventObjectId } },
            {
                $group: {
                    _id: null,
                    totalReviews: { $sum: 1 },
                    averageRating: { $avg: "$rating" },
                },
            },
        ]),
        Flag.countDocuments({ event: eventObjectId }),
    ]);

    // Index confirmed booking value per ticketTypeId
    const confirmedMap = new Map();
    for (const entry of confirmedByTypeGroups) {
        confirmedMap.set(String(entry._id), {
            bookedQuantity: entry.bookedQuantity ?? 0,
            confirmedBookingValue: roundToTwo(entry.confirmedBookingValue ?? 0),
        });
    }

    // Index ticket status counts both overall and per ticketTypeId
    const overallTicketCounts = { valid: 0, used: 0, cancelled: 0 };
    const ticketCountsByType = new Map();

    for (const entry of ticketGroupsByType) {
        const typeKey = String(entry._id.ticketTypeId);
        const status = entry._id.status;
        const count = entry.count ?? 0;

        if (!ticketCountsByType.has(typeKey)) {
            ticketCountsByType.set(typeKey, { valid: 0, used: 0, cancelled: 0 });
        }

        if (status === "valid" || status === "used" || status === "cancelled") {
            overallTicketCounts[status] += count;
            ticketCountsByType.get(typeKey)[status] += count;
        }
    }

    const totalTickets =
        overallTicketCounts.valid +
        overallTicketCounts.used +
        overallTicketCounts.cancelled;
    const activeTickets = overallTicketCounts.valid + overallTicketCounts.used;

    const ticketSummary = {
        total: totalTickets,
        valid: overallTicketCounts.valid,
        used: overallTicketCounts.used,
        cancelled: overallTicketCounts.cancelled,
        checkInRate: calculateRate(overallTicketCounts.used, activeTickets),
    };

    const ticketTypeBreakdown = (event.ticketTypes || []).map((ticketType) => {
        const typeKey = String(ticketType._id);
        const quantity = ticketType.quantity ?? 0;
        const sold = ticketType.sold ?? 0;
        const remaining = Math.max(0, quantity - sold);
        const confirmedStats = confirmedMap.get(typeKey) || {
            bookedQuantity: 0,
            confirmedBookingValue: 0,
        };
        const typeTickets = ticketCountsByType.get(typeKey) || {
            valid: 0,
            used: 0,
            cancelled: 0,
        };
        const typeActiveTickets = typeTickets.valid + typeTickets.used;

        return {
            _id: ticketType._id,
            name: ticketType.name,
            price: ticketType.price,
            quantity,
            sold,
            remaining,
            sellThroughRate: calculateRate(sold, quantity),
            confirmedBookingValue: confirmedStats.confirmedBookingValue,
            tickets: {
                valid: typeTickets.valid,
                used: typeTickets.used,
                cancelled: typeTickets.cancelled,
                checkInRate: calculateRate(typeTickets.used, typeActiveTickets),
            },
        };
    });

    const bookingSummary = {
        ...summarizeBookingGroups(bookingGroups),
        uniqueActiveAttendees: activeAttendeeIds.length,
    };

    return {
        event: {
            _id: event._id,
            title: event.title,
            category: event.category,
            date: event.date,
            venue: event.venue,
            status: event.status,
        },
        inventory: summarizeTicketTypes(event.ticketTypes),
        bookings: bookingSummary,
        tickets: ticketSummary,
        ticketTypes: ticketTypeBreakdown,
        reviews: summarizeReviewGroups(reviewGroups),
        flags: { totalFlags },
    };
};
