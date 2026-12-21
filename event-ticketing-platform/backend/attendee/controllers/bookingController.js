const bookingService = require("../services/bookingService");
const asyncHandler = require("../../shared/utils/asyncHandler");

// POST /api/bookings
exports.createBooking = asyncHandler(async (req, res) => {
    const { booking, tickets } = await bookingService.createBooking(
        req.user._id,
        req.body
    );

    res.status(201).json({
        success: true,
        data: {
            booking,
            tickets,
        },
    });
});

// GET /api/bookings/me
exports.getMyBookings = asyncHandler(async (req, res) => {
    const bookings = await bookingService.getMyBookings(
        req.user._id,
        req.query
    );

    res.status(200).json({
        success: true,
        data: {
            bookings,
        },
    });
});

// GET /api/bookings/:bookingId
exports.getBookingById = asyncHandler(async (req, res) => {
    const { booking, tickets } = await bookingService.getBookingById(
        req.params.bookingId,
        req.user
    );

    res.status(200).json({
        success: true,
        data: {
            booking,
            tickets,
        },
    });
});

// PATCH /api/bookings/:bookingId/cancel
exports.cancelBooking = asyncHandler(async (req, res) => {
    const { booking, refund } = await bookingService.cancelBooking(
        req.params.bookingId,
        req.user._id
    );

    res.status(200).json({
        success: true,
        data: {
            booking,
            ...(refund ? { refund } : {}),
        },
    });
});