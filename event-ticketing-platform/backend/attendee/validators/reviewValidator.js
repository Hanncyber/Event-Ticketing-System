const validateCreateReview = (req, res, next) => {
    const { rating, comment } = req.body || {};
    const errors = [];

    // Rating is required and must be a whole number from 1 to 5
    if (
        typeof rating !== "number" ||
        !Number.isInteger(rating) ||
        rating < 1 ||
        rating > 5
    ) {
        errors.push({
            field: "rating",
            message: "Rating must be an integer between 1 and 5",
        });
    }

    // Comment is optional, but if sent it must be a string up to 1000 chars
    if (comment !== undefined) {
        if (typeof comment !== "string") {
            errors.push({
                field: "comment",
                message: "Comment must be a string",
            });
        } else if (comment.trim().length > 1000) {
            errors.push({
                field: "comment",
                message: "Comment must be at most 1000 characters long",
            });
        }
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
    validateCreateReview,
};
