const Event = require("../../shared/models/events");
const AppError = require("../../shared/utils/AppError");
const {
    parsePagination,
    buildPaginationMeta,
} = require("../../shared/utils/pagination");

// Safely get a trimmed string from a query parameter
const getTrimmedString = (value) => {
    return typeof value === "string" ? value.trim() : "";
};

// Escape special regex characters so user search text cannot break MongoDB $regex
const escapeRegex = (text) => {
    return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
};

// Check if a date string has no time part, e.g. "2026-12-20"
const isDateOnlyString = (value) => {
    return /^\d{4}-\d{2}-\d{2}$/.test(value);
};

// Convert a query string into a valid Date (or throw a 400 error)
const parseDateParam = (value, fieldName) => {
    const parsed = new Date(value);

    if (Number.isNaN(parsed.getTime())) {
        throw new AppError(
            `${fieldName} must be a valid date`,
            400,
            "VALIDATION_ERROR"
        );
    }

    return parsed;
};

// Add "remaining" (quantity - sold) and mark expired active events as "completed"
const formatPublicEvent = (event) => {
    const ticketTypes = (event.ticketTypes || []).map((ticketType) => ({
        ...ticketType,
        remaining: ticketType.quantity - ticketType.sold,
    }));

    const isPastActiveEvent =
        event.status === "active" && new Date(event.date) < new Date();

    return {
        ...event,
        status: isPastActiveEvent ? "completed" : event.status,
        ticketTypes,
    };
};

const ALLOWED_PUBLIC_STATUSES = ["active", "completed"];

// 1. Browse, search, and filter public events (defaults to status: "active")
exports.getPublicEvents = async (query = {}) => {
    const { page, limit, skip } = parsePagination(query);

    // Public discovery shows "active" (upcoming) by default, or "completed" (past)
    const requestedStatus = getTrimmedString(query.status).toLowerCase() || "active";

    if (!ALLOWED_PUBLIC_STATUSES.includes(requestedStatus)) {
        throw new AppError(
            "status must be either active or completed",
            400,
            "VALIDATION_ERROR"
        );
    }

    const now = new Date();
    const conditions = [];

    if (requestedStatus === "completed") {
        // Past events: marked completed OR active whose date already passed
        conditions.push({
            $or: [
                { status: "completed" },
                { status: "active", date: { $lt: now } },
            ],
        });
    } else {
        // Upcoming events: active AND date has not passed yet
        conditions.push({
            status: "active",
            date: { $gte: now },
        });
    }

    // Filter by category (case-insensitive exact match)
    const category = getTrimmedString(query.category);
    if (category) {
        conditions.push({
            category: new RegExp(`^${escapeRegex(category)}$`, "i"),
        });
    }

    // Search in title, description, or venue (case-insensitive partial match)
    const search = getTrimmedString(query.search);
    if (search) {
        const searchRegex = new RegExp(escapeRegex(search), "i");
        conditions.push({
            $or: [
                { title: searchRegex },
                { description: searchRegex },
                { venue: searchRegex },
            ],
        });
    }

    // Filter by single day (?date=YYYY-MM-DD) OR date range (?dateFrom=...&dateTo=...)
    const dateFilter = {};
    const exactDate = getTrimmedString(query.date);
    const dateFrom = getTrimmedString(query.dateFrom);
    const dateTo = getTrimmedString(query.dateTo);

    if (exactDate) {
        const startOfDay = parseDateParam(exactDate, "date");
        const endOfDay = new Date(startOfDay);
        endOfDay.setUTCHours(23, 59, 59, 999);

        dateFilter.$gte = startOfDay;
        dateFilter.$lte = endOfDay;
    } else {
        if (dateFrom) {
            dateFilter.$gte = parseDateParam(dateFrom, "dateFrom");
        }

        if (dateTo) {
            const endDate = parseDateParam(dateTo, "dateTo");

            // If user passes "2026-12-25", include the entire day up to 23:59:59
            if (isDateOnlyString(dateTo)) {
                endDate.setUTCHours(23, 59, 59, 999);
            }

            dateFilter.$lte = endDate;
        }
    }

    if (dateFilter.$gte && dateFilter.$lte && dateFilter.$gte > dateFilter.$lte) {
        throw new AppError(
            "dateFrom cannot be after dateTo",
            400,
            "VALIDATION_ERROR"
        );
    }

    if (Object.keys(dateFilter).length > 0) {
        conditions.push({ date: dateFilter });
    }

    const filter = conditions.length === 1 ? conditions[0] : { $and: conditions };

    // Upcoming events: soonest first; Past events: most recent first
    const sortOrder = requestedStatus === "completed" ? { date: -1 } : { date: 1 };

    // Fetch the requested page and total count in parallel
    const [events, total] = await Promise.all([
        Event.find(filter)
            .populate("organizer", "name")
            .sort(sortOrder)
            .skip(skip)
            .limit(limit)
            .lean(),
        Event.countDocuments(filter),
    ]);

    return {
        events: events.map(formatPublicEvent),
        pagination: buildPaginationMeta(page, limit, total),
    };
};

// 2. Get details for one event by ID
exports.getEventById = async (eventId) => {
    const event = await Event.findById(eventId)
        .populate("organizer", "name")
        .lean();

    if (!event) {
        throw new AppError("Event not found", 404, "NOT_FOUND");
    }

    return formatPublicEvent(event);
};
