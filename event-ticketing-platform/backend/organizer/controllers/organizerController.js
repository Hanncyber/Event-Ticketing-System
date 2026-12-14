const asyncHandler = require("../../shared/utils/asyncHandler");
const organizerService = require("../services/organizerService");

// Get organizer-wide dashboard metrics, upcoming events, and recent bookings
exports.getDashboard = asyncHandler(async (req, res) => {
    const dashboard = await organizerService.getDashboard(req.user._id);
    res.status(200).json({ success: true, data: dashboard });
});

// Get detailed analytics for one event owned by the authenticated organizer
exports.getEventAnalytics = asyncHandler(async (req, res) => {
    const analytics = await organizerService.getEventAnalytics(
        req.user._id,
        req.params.eventId
    );
    res.status(200).json({ success: true, data: analytics });
});
