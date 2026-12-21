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

const roundToTwo = (value) => Math.round(value * 100) / 100;

const calculateRate = (numerator, denominator) => {
    if (!denominator || denominator <= 0) return 0;
    return roundToTwo((numerator / denominator) * 100);
};

const summarizeTicketTypes = (ticketTypes = []) => {
    let totalCapacity = 0;
    let totalSold = 0;

    for (const ticketType of ticketTypes) {
        totalCapacity += ticketType.quantity ?? 0;
        totalSold += ticketType.sold ?? 0;
    }

    return {
        totalCapacity,
        totalSold,
        remainingTickets: Math.max(0, totalCapacity - totalSold),
        sellThroughRate: calculateRate(totalSold, totalCapacity),
    };
};

const summarizeBookings = (bookings = []) => {
    const summary = {
        total: bookings.length,
        confirmed: 0,
        pending: 0,
        cancelled: 0,
        confirmedBookingValue: 0,
    };

    for (const booking of bookings) {
        if (booking.status === "confirmed") {
            summary.confirmed += 1;
            summary.confirmedBookingValue += booking.totalPrice ?? 0;
        } else if (booking.status === "pending") {
            summary.pending += 1;
        } else if (booking.status === "cancelled") {
            summary.cancelled += 1;
        }
    }

    summary.confirmedBookingValue = roundToTwo(summary.confirmedBookingValue);
    return summary;
};

const summarizeTickets = (tickets = []) => {
    const summary = {
        total: tickets.length,
        valid: 0,
        used: 0,
        cancelled: 0,
        checkInRate: 0,
    };

    for (const ticket of tickets) {
        if (ticket.status === "valid") summary.valid += 1;
        else if (ticket.status === "used") summary.used += 1;
        else if (ticket.status === "cancelled") summary.cancelled += 1;
    }

    summary.checkInRate = calculateRate(summary.used, summary.valid + summary.used);
    return summary;
};

const summarizeReviews = (reviews = []) => {
    if (reviews.length === 0) {
        return { totalReviews: 0, averageRating: 0 };
    }

    let ratingSum = 0;
    for (const review of reviews) {
        ratingSum += review.rating ?? 0;
    }

    return {
        totalReviews: reviews.length,
        averageRating: roundToTwo(ratingSum / reviews.length),
    };
};

const getEffectiveEventStatus = (event, now = new Date()) => {
    if (event && event.status === "active" && new Date(event.date) < now) {
        return "completed";
    }
    return event?.status;
};

// Build the organizer-wide dashboard summary across all events owned by the signed-in organizer.
exports.getDashboard = async (organizerId) => {
    const now = new Date();
    const ownedEvents = await Event.find({ organizer: organizerId })
        .select("_id title category date venue status ticketTypes")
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
        const effectiveStatus = getEffectiveEventStatus(event, now);
        if (effectiveStatus === "active") eventSummary.active += 1;
        else if (effectiveStatus === "cancelled") eventSummary.cancelled += 1;
        else if (effectiveStatus === "completed") eventSummary.completed += 1;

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
                bookings: summarizeBookings([]),
                tickets: summarizeTickets([]),
                reviews: summarizeReviews([]),
                flags: { totalFlags: 0 },
            },
            upcomingEvents: [],
            recentBookings: [],
        };
    }

    const eventIds = ownedEvents.map((event) => event._id);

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

    const [bookings, tickets, reviews, totalFlags, recentBookings] = await Promise.all([
        Booking.find({ event: { $in: eventIds } })
            .select("status totalPrice")
            .lean(),
        Ticket.find({ event: { $in: eventIds } })
            .select("status")
            .lean(),
        Review.find({ event: { $in: eventIds } })
            .select("rating")
            .lean(),
        Flag.countDocuments({ event: { $in: eventIds } }),
        Booking.find({ event: { $in: eventIds } })
            .sort({ createdAt: -1 })
            .limit(RECENT_BOOKINGS_LIMIT)
            .populate("user", SAFE_USER_FIELDS)
            .populate("event", SAFE_EVENT_FIELDS)
            .lean(),
    ]);

    const formattedRecentBookings = recentBookings.map((booking) =>
        booking.event
            ? {
                  ...booking,
                  event: {
                      ...booking.event,
                      status: getEffectiveEventStatus(booking.event, now),
                  },
              }
            : booking
    );

    return {
        summary: {
            events: eventSummary,
            inventory: inventorySummary,
            bookings: summarizeBookings(bookings),
            tickets: summarizeTickets(tickets),
            reviews: summarizeReviews(reviews),
            flags: { totalFlags },
        },
        upcomingEvents,
        recentBookings: formattedRecentBookings,
    };
};

// Build detailed analytics for one event owned by the signed-in organizer.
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

    const [bookings, tickets, reviews, totalFlags] = await Promise.all([
        Booking.find({ event: event._id })
            .select("user status totalPrice items")
            .lean(),
        Ticket.find({ event: event._id })
            .select("ticketTypeId status")
            .lean(),
        Review.find({ event: event._id })
            .select("rating")
            .lean(),
        Flag.countDocuments({ event: event._id }),
    ]);

    // Count unique attendees who have at least one non-cancelled booking
    const activeAttendeeIds = new Set();
    const confirmedValueByType = new Map();

    for (const booking of bookings) {
        if (booking.status !== "cancelled" && booking.user) {
            activeAttendeeIds.add(String(booking.user));
        }

        if (booking.status === "confirmed") {
            for (const item of booking.items || []) {
                const key = String(item.ticketTypeId);
                const itemValue = (item.price ?? 0) * (item.quantity ?? 0);
                confirmedValueByType.set(key, (confirmedValueByType.get(key) ?? 0) + itemValue);
            }
        }
    }

    const ticketTypeBreakdown = (event.ticketTypes || []).map((ticketType) => {
        const typeKey = String(ticketType._id);
        const quantity = ticketType.quantity ?? 0;
        const sold = ticketType.sold ?? 0;
        const typeTickets = summarizeTickets(
            tickets.filter((t) => String(t.ticketTypeId) === typeKey)
        );

        return {
            _id: ticketType._id,
            name: ticketType.name,
            price: ticketType.price,
            quantity,
            sold,
            remaining: Math.max(0, quantity - sold),
            sellThroughRate: calculateRate(sold, quantity),
            confirmedBookingValue: roundToTwo(confirmedValueByType.get(typeKey) ?? 0),
            tickets: {
                valid: typeTickets.valid,
                used: typeTickets.used,
                cancelled: typeTickets.cancelled,
                checkInRate: typeTickets.checkInRate,
            },
        };
    });

    return {
        event: {
            _id: event._id,
            title: event.title,
            category: event.category,
            date: event.date,
            venue: event.venue,
            status: getEffectiveEventStatus(event),
        },
        inventory: summarizeTicketTypes(event.ticketTypes),
        bookings: {
            ...summarizeBookings(bookings),
            uniqueActiveAttendees: activeAttendeeIds.size,
        },
        tickets: summarizeTickets(tickets),
        ticketTypes: ticketTypeBreakdown,
        reviews: summarizeReviews(reviews),
        flags: { totalFlags },
    };
};
