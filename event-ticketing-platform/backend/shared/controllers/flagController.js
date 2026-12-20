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
