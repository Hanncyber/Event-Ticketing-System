const reviewService = require("../services/reviewService");
const asyncHandler = require("../../shared/utils/asyncHandler");

// Submit a review for an event (POST /api/events/:eventId/reviews)
exports.createReview = asyncHandler(async (req, res) => {
    const review = await reviewService.createReview(
        req.params.eventId,
        req.user._id,
        req.body
    );

    res.status(201).json({
        success: true,
        data: {
            review,
        },
    });
});

// View all reviews and rating summary for an event (GET /api/events/:eventId/reviews)
exports.getEventReviews = asyncHandler(async (req, res) => {
    const { summary, reviews } = await reviewService.getEventReviews(
        req.params.eventId
    );

    res.status(200).json({
        success: true,
        data: {
            summary,
            reviews,
        },
    });
});
