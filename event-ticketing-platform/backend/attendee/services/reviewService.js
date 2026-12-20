const Event = require("../../shared/models/events");
const Booking = require("../../shared/models/bookings");
const Review = require("../../shared/models/reviews");
const AppError = require("../../shared/utils/AppError");

// 1. Submit a review for an event (booked attendees only, after the event date)
exports.createReview = async (eventId, userId, { rating, comment }) => {
    // Check that the event exists
    const event = await Event.findById(eventId);
    if (!event) {
        throw new AppError("Event not found", 404, "NOT_FOUND");
    }

    // Cancelled events cannot be reviewed
    if (event.status === "cancelled") {
        throw new AppError(
            "Cannot review a cancelled event",
            409,
            "EVENT_CANCELLED"
        );
    }

    // Only allow reviews after the event date has passed
    if (new Date() < event.date) {
        throw new AppError(
            "You can only review an event after its date has passed",
            409,
            "EVENT_NOT_PASSED"
        );
    }

    // Only allow attendees who have a confirmed booking for this event
    const hasConfirmedBooking = await Booking.exists({
        user: userId,
        event: eventId,
        status: "confirmed",
    });

    if (!hasConfirmedBooking) {
        throw new AppError(
            "Only attendees with a confirmed booking can review this event",
            403,
            "FORBIDDEN"
        );
    }

    // Prevent reviewing the same event twice
    const alreadyReviewed = await Review.exists({
        event: eventId,
        user: userId,
    });

    if (alreadyReviewed) {
        throw new AppError(
            "You have already reviewed this event",
            409,
            "DUPLICATE"
        );
    }

    // Save the review
    const review = await Review.create({
        event: eventId,
        user: userId,
        rating,
        comment: typeof comment === "string" ? comment.trim() : "",
    });

    return review;
};

// 2. Get all reviews + average rating summary for an event
exports.getEventReviews = async (eventId) => {
    const eventExists = await Event.exists({ _id: eventId });
    if (!eventExists) {
        throw new AppError("Event not found", 404, "NOT_FOUND");
    }

    // Fetch newest reviews first and include reviewer's name
    const reviews = await Review.find({ event: eventId })
        .populate("user", "name")
        .sort({ createdAt: -1 });

    // Calculate summary: totalReviews and averageRating
    const totalReviews = reviews.length;
    let averageRating = 0;

    if (totalReviews > 0) {
        const totalScore = reviews.reduce(
            (sum, review) => sum + review.rating,
            0
        );
        averageRating = Number((totalScore / totalReviews).toFixed(2));
    }

    return {
        summary: {
            averageRating,
            totalReviews,
        },
        reviews,
    };
};
