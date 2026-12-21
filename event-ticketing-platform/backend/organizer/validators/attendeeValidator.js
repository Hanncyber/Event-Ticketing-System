const { isValidObjectId } = require("../../shared/middleware/validateObjectId");

const BOOKING_STATUSES = ["pending", "confirmed", "cancelled"];
const CHECK_IN_STATUSES = ["checked_in", "partial", "not_checked_in"];
const FLAG_TYPES = [
    "no_show",
    "cancelled_without_notice",
    "misrepresented_event",
    "inappropriate_content",
    "fraud",
    "spam",
    "other",
];

const POSITIVE_INT_REGEX = /^\d+$/;
const MAX_LIMIT = 100;
const MAX_SEARCH_LENGTH = 100;
const MAX_REASON_LENGTH = 500;

const sendValidationErrors = (res, errors) => {
    return res.status(400).json({
        success: false,
        message: "Validation failed",
        code: "VALIDATION_ERROR",
        errors,
    });
};

const validatePositiveIntQuery = (rawValue, field, errors, maxValue = null) => {
    if (rawValue === undefined || rawValue === "") {
        return;
    }

    if (typeof rawValue !== "string" && typeof rawValue !== "number") {
        errors.push({
            field,
            message: `${field} must be a positive integer`,
        });
        return;
    }

    const strValue = String(rawValue).trim();

    if (!POSITIVE_INT_REGEX.test(strValue)) {
        errors.push({
            field,
            message: `${field} must be a positive integer`,
        });
        return;
    }

    const parsed = Number(strValue);

    if (!Number.isSafeInteger(parsed) || parsed < 1) {
        errors.push({
            field,
            message: `${field} must be a positive integer`,
        });
        return;
    }

    if (maxValue !== null && parsed > maxValue) {
        errors.push({
            field,
            message: `${field} must be at most ${maxValue}`,
        });
    }
};

const validatePaginationParams = (query, errors) => {
    validatePositiveIntQuery(query.page, "page", errors);
    validatePositiveIntQuery(query.limit, "limit", errors, MAX_LIMIT);
};

const validateOptionalEnum = (rawValue, field, allowedValues, errors) => {
    if (rawValue === undefined || rawValue === "") {
        return;
    }

    if (typeof rawValue !== "string" || !allowedValues.includes(rawValue.trim())) {
        errors.push({
            field,
            message: `${field} must be one of: ${allowedValues.join(", ")}`,
        });
    }
};

const validateOptionalSearch = (rawValue, errors) => {
    if (rawValue === undefined || rawValue === "") {
        return;
    }

    if (typeof rawValue !== "string") {
        errors.push({
            field: "search",
            message: "search must be a string",
        });
        return;
    }

    if (rawValue.trim().length > MAX_SEARCH_LENGTH) {
        errors.push({
            field: "search",
            message: `search must be at most ${MAX_SEARCH_LENGTH} characters`,
        });
    }
};

// Validate query params for GET /api/organizer/bookings and /events/:eventId/bookings
const validateBookingsQuery = (req, res, next) => {
    const query = req.query || {};
    const errors = [];

    validatePaginationParams(query, errors);
    validateOptionalEnum(query.status, "status", BOOKING_STATUSES, errors);
    validateOptionalSearch(query.search, errors);

    if (errors.length > 0) {
        return sendValidationErrors(res, errors);
    }

    next();
};

// Validate query params for GET /api/organizer/events/:eventId/attendees
const validateAttendeeRosterQuery = (req, res, next) => {
    const query = req.query || {};
    const errors = [];

    validatePaginationParams(query, errors);
    validateOptionalEnum(query.bookingStatus, "bookingStatus", BOOKING_STATUSES, errors);
    validateOptionalEnum(query.checkInStatus, "checkInStatus", CHECK_IN_STATUSES, errors);
    validateOptionalSearch(query.search, errors);

    if (errors.length > 0) {
        return sendValidationErrors(res, errors);
    }

    next();
};

// Validate query params for GET /api/organizer/flags
const validateFlagsQuery = (req, res, next) => {
    const query = req.query || {};
    const errors = [];

    validatePaginationParams(query, errors);
    validateOptionalEnum(query.type, "type", FLAG_TYPES, errors);

    if (errors.length > 0) {
        return sendValidationErrors(res, errors);
    }

    next();
};

// Validate body for POST /api/organizer/flags
const validateCreateFlag = (req, res, next) => {
    const body = req.body || {};
    const errors = [];

    // Reporter identity always comes from req.user._id, never the client body
    if (Object.hasOwn(body, "flaggedBy")) {
        errors.push({
            field: "flaggedBy",
            message: "flaggedBy cannot be provided",
        });
    }

    if (!isValidObjectId(body.eventId)) {
        errors.push({
            field: "eventId",
            message: "A valid eventId is required",
        });
    }

    if (!isValidObjectId(body.flaggedUserId)) {
        errors.push({
            field: "flaggedUserId",
            message: "A valid flaggedUserId is required",
        });
    }

    if (typeof body.type !== "string" || !FLAG_TYPES.includes(body.type.trim())) {
        errors.push({
            field: "type",
            message: `type must be one of: ${FLAG_TYPES.join(", ")}`,
        });
    }

    if (typeof body.reason !== "string" || !body.reason.trim()) {
        errors.push({
            field: "reason",
            message: "reason is required",
        });
    } else if (body.reason.trim().length > MAX_REASON_LENGTH) {
        errors.push({
            field: "reason",
            message: `reason must be at most ${MAX_REASON_LENGTH} characters`,
        });
    }

    if (errors.length > 0) {
        return sendValidationErrors(res, errors);
    }

    next();
};

module.exports = {
    BOOKING_STATUSES,
    CHECK_IN_STATUSES,
    FLAG_TYPES,
    validateBookingsQuery,
    validateAttendeeRosterQuery,
    validateFlagsQuery,
    validateCreateFlag,
};
