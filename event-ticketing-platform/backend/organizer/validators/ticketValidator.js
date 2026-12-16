
const {
    normalizeQrCode,
    isValidQrCode
} = require("../../shared/utils/qrCode");

const {
    isValidObjectId
} = require("../../shared/middleware/validateObjectId");

// Validate QR code and event ID before ticket check-in
const validateTicketCheckIn = (req, res, next) => {
    const errors = [];
    const body = req.body || {};

    // Validate event ID
    if (!isValidObjectId(body.eventId)) {
        errors.push({
            field: "eventId",
            message: "A valid event ID is required"
        });
    }

    // Validate QR code
    if (typeof body.qrCode !== "string" || !body.qrCode.trim()) {
        errors.push({
            field: "qrCode",
            message: "QR code is required"
        });
    } else {
        // Normalize QR code before processing
        body.qrCode = normalizeQrCode(body.qrCode);

        if (!isValidQrCode(body.qrCode)) {
            errors.push({
                field: "qrCode",
                message: "Invalid QR code format"
            });
        }
    }

    // Return errors if validation fails
    if (errors.length > 0) {
        return res.status(400).json({
            success: false,
            message: "Ticket validation failed",
            code: "VALIDATION_ERROR",
            errors
        });
    }

    next();
};

module.exports = {
    validateTicketCheckIn
};
