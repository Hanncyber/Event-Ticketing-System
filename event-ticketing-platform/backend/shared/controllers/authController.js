const authService = require("../services/authService");
const asyncHandler = require("../utils/asyncHandler");

exports.register = asyncHandler(async (req, res) => {
    const user = await authService.register(req.body);
    res.status(201).json({ success: true, data: { user } });
});

exports.login = asyncHandler(async (req, res) => {
    const { token, user } = await authService.login(req.body);
    res.status(200).json({ success: true, data: { token, user } });
});

exports.me = asyncHandler(async (req, res) => {
    res.status(200).json({
        success: true,
        data: { user: authService.toPublicUser(req.user) },
    });
}); controller