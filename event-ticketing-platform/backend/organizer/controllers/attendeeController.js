const asyncHandler = require("../../shared/utils/asyncHandler");
const attendeeService = require("../services/attendeeService");

// List bookings across all events owned by the authenticated organizer
exports.listOrganizerBookings = asyncHandler(async (req, res) => {
    const result = await attendeeService.listOrganizerBookings(req.user._id, req.query);
    res.status(200).json({ success: true, data: result });
});

// List bookings for a specific event owned by the authenticated organizer
exports.listEventBookings = asyncHandler(async (req, res) => {
    const result = await attendeeService.listEventBookings(
        req.user._id,
        req.params.eventId,
        req.query
    );
    res.status(200).json({ success: true, data: result });
});

// Get booking details and associated tickets for an organizer-owned event
exports.getBookingDetails = asyncHandler(async (req, res) => {
    const result = await attendeeService.getBookingDetails(
        req.user._id,
        req.params.bookingId
    );
    res.status(200).json({ success: true, data: result });
});

// Get the aggregated attendee roster for an organizer-owned event
exports.getEventAttendees = asyncHandler(async (req, res) => {
    const result = await attendeeService.getEventAttendees(
        req.user._id,
        req.params.eventId,
        req.query
    );
    res.status(200).json({ success: true, data: result });
});

// Flag an attendee (e.g., no-show) for an organizer-owned event
exports.flagAttendee = asyncHandler(async (req, res) => {
    const flag = await attendeeService.flagAttendee(req.user._id, req.body);
    res.status(201).json({ success: true, data: { flag } });
});

// List flags associated with events owned by the authenticated organizer
exports.listOrganizerFlags = asyncHandler(async (req, res) => {
    const result = await attendeeService.listOrganizerFlags(req.user._id, req.query);
    res.status(200).json({ success: true, data: result });
});
