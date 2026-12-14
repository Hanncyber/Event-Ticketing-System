const Event = require("../../shared/models/events");
const { isValidObjectId } = require("../../shared/middleware/validateObjectId");

const eventStatuses = Event.schema.path("status").enumValues;

const zonedDateTime = /^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d+)?)?(?:Z|[+-]\d{2}:[0-5]\d)$/;

const isZonedDateTime = (value) => {
    if (typeof value !== "string" || !zonedDateTime.test(value) || Number.isNaN(Date.parse(value))) {
        return false;
    }

    const calendarDate = value.slice(0, 10);
    const midnight = new Date(calendarDate);
    return !Number.isNaN(midnight.getTime()) && midnight.toISOString().startsWith(calendarDate);
};

const validateTicketTypes = (ticketTypes, errors, partial) => {
    if (!Array.isArray(ticketTypes) || ticketTypes.length === 0) {
        errors.push({
            field: "ticketTypes",
            message: "At least one ticket type is required"
        });
        return;
    }

    const names = new Set();
    const ids = new Set();
    ticketTypes.forEach((ticket, index) => {
        if (!ticket || typeof ticket !== "object" || Array.isArray(ticket)) {
            errors.push({
                field: `ticketTypes.${index}`,
                message: "Each ticket type must be an object"
            });
            return;
        }

        if (
            typeof ticket.name !== "string" ||
            !ticket.name.trim()
        ) {
            errors.push({
                field: `ticketTypes.${index}.name`,
                message: "Ticket type name is required"
            });
        } else {
            const normalizedName = ticket.name.trim().toLowerCase();
            if (names.has(normalizedName)) {
                errors.push({
                    field: `ticketTypes.${index}.name`,
                    message: "Ticket type names must be unique within an event"
                });
            }
            names.add(normalizedName);
        }

        if (
            typeof ticket.price !== "number" ||
            !Number.isFinite(ticket.price) ||
            ticket.price < 0
        ) {
            errors.push({
                field: `ticketTypes.${index}.price`,
                message: "Price must be a non-negative number"
            });
        }

        if (
            !Number.isInteger(ticket.quantity) ||
            ticket.quantity < 0
        ) {
            errors.push({
                field: `ticketTypes.${index}.quantity`,
                message: "Quantity must be a non-negative integer"
            });
        }

        // Sold tickets are managed by the backend.
        if (Object.hasOwn(ticket, "sold")) {
            errors.push({
                field: `ticketTypes.${index}.sold`,
                message: "Sold quantity cannot be provided"
            });
        }

        if (Object.hasOwn(ticket, "_id")) {
            const field = `ticketTypes.${index}._id`;
            if (!partial) {
                errors.push({ field, message: "Ticket type ID is assigned by the server" });
            } else if (!isValidObjectId(ticket._id)) {
                errors.push({ field, message: "Invalid ticket type ID" });
            } else {
                const id = ticket._id.toLowerCase();
                if (ids.has(id)) {
                    errors.push({ field, message: "Ticket type ID may be supplied only once" });
                }
                ids.add(id);
            }
        }
    });
};

const validateEventFields = (body, errors, partial = false) => {
    const stringFields = [
        "title",
        "category",
        "venue",
        "description",
        "imageUrl"
    ];

    const requiredFields = [
        "title",
        "category",
        "venue"
    ];

    stringFields.forEach((field) => {
        const provided = Object.hasOwn(body, field);

        if (!provided && partial) return;

        if (
            (!provided && requiredFields.includes(field)) ||
            (
                provided &&
                typeof body[field] !== "string"
            ) ||
            (
                provided &&
                requiredFields.includes(field) &&
                !body[field].trim()
            )
        ) {
            errors.push({
                field,
                message: `${field} must be a non-empty string`
            });
        }
    });

    if (
        Object.hasOwn(body, "imageUrl") &&
        typeof body.imageUrl === "string" &&
        body.imageUrl.trim() !== ""
    ) {
        try {
            const parsed = new URL(body.imageUrl.trim());
            if (!["http:", "https:"].includes(parsed.protocol)) {
                errors.push({
                    field: "imageUrl",
                    message: "imageUrl must start with http:// or https://"
                });
            }
        } catch {
            errors.push({
                field: "imageUrl",
                message: "imageUrl must be a valid URL"
            });
        }
    }

    if (!partial || Object.hasOwn(body, "date")) {
        if (!isZonedDateTime(body.date)) {
            errors.push({
                field: "date",
                message: "A valid ISO 8601 event date with a timezone is required"
            });
        }
    }

    if (!partial || Object.hasOwn(body, "ticketTypes")) {
        validateTicketTypes(body.ticketTypes, errors, partial);
    }
};

const sendValidationErrors = (res, errors) => {
    return res.status(400).json({
        success: false,
        message: "Event validation failed",
        code: "VALIDATION_ERROR",
        errors
    });
};

// Validate event creation
const validateCreateEvent = (req, res, next) => {
    const errors = [];
    const body = req.body || {};

    for (const field of ["_id", "organizer", "status"]) {
        if (Object.hasOwn(body, field)) {
            errors.push({ field, message: `Field '${field}' is assigned by the server` });
        }
    }

    validateEventFields(body, errors);

    if (errors.length > 0) {
        return sendValidationErrors(res, errors);
    }

    next();
};

// Validate event updates
const validateUpdateEvent = (req, res, next) => {
    const errors = [];
    const body = req.body || {};

    const allowedFields = [
        "title",
        "description",
        "category",
        "date",
        "venue",
        "imageUrl",
        "ticketTypes"
    ];

    const providedFields = Object.keys(body);

    if (providedFields.length === 0) {
        errors.push({
            field: "body",
            message: "At least one field must be provided"
        });
    }

    providedFields.forEach((field) => {
        if (!allowedFields.includes(field)) {
            errors.push({
                field,
                message: `Field '${field}' cannot be updated`
            });
        }
    });

    validateEventFields(body, errors, true);

    if (errors.length > 0) {
        return sendValidationErrors(res, errors);
    }

    next();
};

const validateListEvents = (req, res, next) => {
    const { status } = req.query;
    if (status === undefined || eventStatuses.includes(status)) {
        return next();
    }

    return sendValidationErrors(res, [{
        field: "status",
        message: `Status must be one of: ${eventStatuses.join(", ")}`
    }]);
};

module.exports = {
    validateCreateEvent,
    validateListEvents,
    validateUpdateEvent
};
