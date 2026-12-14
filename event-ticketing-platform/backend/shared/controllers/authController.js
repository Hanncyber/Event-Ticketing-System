
const authService = require("../services/authService");
const asyncHandler = require("../utils/asyncHandler");

// Register a new user (attendee or organizer)
exports.register = asyncHandler(async (req, res) => {
    const user = await authService.register(req.body);

    res.status(201).json({
        success: true,
        data: {
            user,
        },
    });
});

// Login an existing user
exports.login = asyncHandler(async (req, res) => {
    const { token, user } = await authService.login(req.body);

    res.status(200).json({
        success: true,
        data: {
            token,
            user,
        },
    });
});

// Get the currently authenticated user
exports.me = asyncHandler(async (req, res) => {
    res.status(200).json({
        success: true,
        data: {
            user: authService.toPublicUser(req.user),
        },
    });
});
