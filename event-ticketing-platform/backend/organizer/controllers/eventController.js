const asyncHandler = require("../../shared/utils/asyncHandler");
const eventService = require("../services/eventService");

exports.createEvent = asyncHandler(async (req, res) => {
    const event = await eventService.createEvent(req.user._id, req.body);
    res.status(201).json({ success: true, data: { event } });
});

exports.listEvents = asyncHandler(async (req, res) => {
    const events = await eventService.listEvents(req.user._id, req.query.status);
    res.status(200).json({ success: true, data: { events } });
});

exports.getEvent = asyncHandler(async (req, res) => {
    const event = await eventService.getEvent(req.user._id, req.params.eventId);
    res.status(200).json({ success: true, data: { event } });
});

exports.updateEvent = asyncHandler(async (req, res) => {
    const event = await eventService.updateEvent(req.user._id, req.params.eventId, req.body);
    res.status(200).json({ success: true, data: { event } });
});

exports.cancelEvent = asyncHandler(async (req, res) => {
    const event = await eventService.cancelEvent(req.user._id, req.params.eventId);
    res.status(200).json({ success: true, data: { event } });
});
