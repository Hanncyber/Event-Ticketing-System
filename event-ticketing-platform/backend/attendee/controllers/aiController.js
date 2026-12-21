const aiAssistantService = require("../services/aiAssistantService");
const asyncHandler = require("../../shared/utils/asyncHandler");

// POST /api/ai/ask
exports.askAssistant = asyncHandler(async (req, res) => {
    const { message, history = [], eventId = null } = req.body || {};

    const result = await aiAssistantService.askAssistant({
        message,
        history,
        eventId,
    });

    res.status(200).json({
        success: true,
        data: {
            reply: result.reply,
            events: result.events || [],
        },
    });
});
