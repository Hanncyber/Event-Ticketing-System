const { isValidObjectId } = require("../../shared/middleware/validateObjectId");

const validateCreateBooking = (req, res, next) => {
    const body = req.body || {};
    const { eventId, items } = body;
    const errors = [];

    // 1. Validate eventId
    if (!eventId || !isValidObjectId(eventId)) {
        errors.push({
            field: "eventId",
            message: "A valid eventId is required",
        });
    }

    // 2. Block server-computed fields if sent by the client
    if (Object.hasOwn(body, "totalPrice")) {
        errors.push({
            field: "totalPrice",
            message: "totalPrice is computed by the server and cannot be provided",
        });
    }

    if (Object.hasOwn(body, "status")) {
        errors.push({
            field: "status",
            message: "status is managed by the server and cannot be provided",
        });
    }

    // 3. Validate items array
    if (!Array.isArray(items) || items.length === 0) {
        errors.push({
            field: "items",
            message: "At least one ticket item is required",
        });
    } else {
        const seenTypes = new Set();

        items.forEach((item, index) => {
            if (!item || typeof item !== "object" || Array.isArray(item)) {
                errors.push({
                    field: `items.${index}`,
                    message: "Each booking item must be an object",
                });
                return;
            }

            // ticketType must be a non-empty string and unique within the booking
            if (
                typeof item.ticketType !== "string" ||
                !item.ticketType.trim()
            ) {
                errors.push({
                    field: `items.${index}.ticketType`,
                    message: "ticketType must be a non-empty string",
                });
            } else {
                const normalizedType = item.ticketType.trim().toLowerCase();
                if (seenTypes.has(normalizedType)) {
                    errors.push({
                        field: `items.${index}.ticketType`,
                        message: `Duplicate ticketType '${item.ticketType.trim()}' in items`,
                    });
                } else {
                    seenTypes.add(normalizedType);
                }
            }

            // quantity must be a positive integer (>= 1)
            if (!Number.isInteger(item.quantity) || item.quantity < 1) {
                errors.push({
                    field: `items.${index}.quantity`,
                    message: "quantity must be a positive integer",
                });
            }

            // price is always looked up from Event.ticketTypes on the server
            if (Object.hasOwn(item, "price")) {
                errors.push({
                    field: `items.${index}.price`,
                    message: "price is determined by the server and cannot be provided",
                });
            }
        });
    }

    // 4. Return all validation errors together, or proceed to controller
    if (errors.length > 0) {
        return res.status(400).json({
            success: false,
            message: "Validation failed",
            code: "VALIDATION_ERROR",
            errors,
        });
    }

    next();
};

module.exports = {
    validateCreateBooking,
};