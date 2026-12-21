const flagService = require("../services/flagService");
const asyncHandler = require("../utils/asyncHandler");

// POST /api/flags
exports.createFlag = asyncHandler(async (req, res) => {
    const flag = await flagService.createFlag(req.user, req.body);

    res.status(201).json({
        success: true,
        data: {
            flag,
        },
    });
});

// GET /api/flags/me
exports.getMyFlags = asyncHandler(async (req, res) => {
    const flags = await flagService.getMyFlags(req.user._id, req.query);

    res.status(200).json({
        success: true,
        data: {
            flags,
        },
    });
});

// GET /api/flags/against-me
exports.getFlagsAgainstMe = asyncHandler(async (req, res) => {
    const { unreadCount, flags } = await flagService.getFlagsAgainstMe(
        req.user._id,
        req.query
    );

    res.status(200).json({
        success: true,
        data: {
            unreadCount,
            flags,
        },
    });
});

// PATCH /api/flags/:flagId/read
exports.markFlagAsRead = asyncHandler(async (req, res) => {
    const flag = await flagService.markFlagAsRead(
        req.params.flagId,
        req.user._id
    );

    res.status(200).json({
        success: true,
        data: {
            flag,
        },
    });
});

// POST /api/flags/:flagId/remove-attendee
exports.removeFlaggedAttendee = asyncHandler(async (req, res) => {
    const result = await flagService.removeFlaggedAttendeeFromEvent(
        req.params.flagId,
        req.user._id
    );

    res.status(200).json({
        success: true,
        data: {
            message: "Flagged attendee removed from event",
            ...result,
        },
    });
});
