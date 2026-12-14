const mongoose = require("mongoose");
const AppError = require("../utils/AppError");

const OBJECT_ID_REGEX = /^[a-fA-F0-9]{24}$/;

// Strict check: must be a valid 24-character hex MongoDB ObjectId
const isValidObjectId = (value) => {
    return (
        typeof value === "string" &&
        OBJECT_ID_REGEX.test(value) &&
        mongoose.Types.ObjectId.isValid(value)
    );
};

// Middleware for required route params, e.g. validateObjectId("eventId")
const validateObjectId = (...paramNames) => {
    return (req, res, next) => {
        for (const paramName of paramNames) {
            const value = req.params[paramName];

            if (!isValidObjectId(value)) {
                return next(
                    new AppError(`Invalid ${paramName}`, 400, "INVALID_ID")
                );
            }
        }

        next();
    };
};

// Middleware for optional query params, e.g. validateQueryObjectId("eventId", "bookingId")
const validateQueryObjectId = (...queryNames) => {
    return (req, res, next) => {
        for (const queryName of queryNames) {
            const value = req.query[queryName];

            // Skip if the optional query param was not sent
            if (value === undefined || value === "") {
                continue;
            }

            if (!isValidObjectId(value)) {
                return next(
                    new AppError(`Invalid ${queryName}`, 400, "INVALID_ID")
                );
            }
        }

        next();
    };
};

// Default export is validateObjectId, with helpers attached so both import styles work:
//   const validateObjectId = require("../middleware/validateObjectId");
//   const { validateQueryObjectId, isValidObjectId } = require("../middleware/validateObjectId");
validateObjectId.validateObjectId = validateObjectId;
validateObjectId.validateQueryObjectId = validateQueryObjectId;
validateObjectId.isValidObjectId = isValidObjectId;

module.exports = validateObjectId;
