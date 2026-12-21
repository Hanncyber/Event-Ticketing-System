const eventService = require("../services/eventService");
const asyncHandler = require("../../shared/utils/asyncHandler");

// Browse, search, and filter public active events
exports.getEvents = asyncHandler(async (req, res) => {
    const { events, pagination } = await eventService.getPublicEvents(req.query);

    res.status(200).json({
        success: true,
        data: {
            events,
            pagination,
        },
    });
});

// Get single event details with embedded ticket types
exports.getEventById = asyncHandler(async (req, res) => {
    const event = await eventService.getEventById(req.params.eventId);

    res.status(200).json({
        success: true,
        data: {
            event,
        },
    });
});
