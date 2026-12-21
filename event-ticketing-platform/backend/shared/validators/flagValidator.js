const { isValidObjectId } = require("../middleware/validateObjectId");

const ALLOWED_FLAG_TYPES = [
    "no_show",
    "cancelled_without_notice",
    "misrepresented_event",
    "inappropriate_content",
    "fraud",
    "spam",
    "other",
];

const validateCreateFlag = (req, res, next) => {
    const { eventId, flaggedUserId, type, reason } = req.body || {};
    const errors = [];

    if (!eventId || !isValidObjectId(eventId)) {
        errors.push({
            field: "eventId",
            message: "A valid eventId is required",
        });
    }

    if (!flaggedUserId || !isValidObjectId(flaggedUserId)) {
        errors.push({
            field: "flaggedUserId",
            message: "A valid flaggedUserId is required",
        });
    }

    if (!type || typeof type !== "string" || !ALLOWED_FLAG_TYPES.includes(type)) {
        errors.push({
            field: "type",
            message: `type must be one of: ${ALLOWED_FLAG_TYPES.join(", ")}`,
        });
    }

    if (!reason || typeof reason !== "string" || reason.trim().length === 0) {
        errors.push({
            field: "reason",
            message: "Reason is required",
        });
    } else if (reason.trim().length > 1000) {
        errors.push({
            field: "reason",
            message: "Reason must be at most 1000 characters long",
        });
    }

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
    ALLOWED_FLAG_TYPES,
    validateCreateFlag,
};
