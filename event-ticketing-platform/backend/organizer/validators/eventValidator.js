
const validateTicketTypes = (ticketTypes, errors) => {
    if (!Array.isArray(ticketTypes) || ticketTypes.length === 0) {
        errors.push({
            field: "ticketTypes",
            message: "At least one ticket type is required"
        });
        return;
    }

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
        if (
            typeof body.date !== "string" ||
            !body.date.trim() ||
            Number.isNaN(Date.parse(body.date))
        ) {
            errors.push({
                field: "date",
                message: "A valid event date is required"
            });
        }
    }

    if (!partial || Object.hasOwn(body, "ticketTypes")) {
        validateTicketTypes(body.ticketTypes, errors);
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

module.exports = {
    validateCreateEvent,
    validateUpdateEvent
};
