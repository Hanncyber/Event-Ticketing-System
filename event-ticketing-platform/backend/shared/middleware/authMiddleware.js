const jwt = require("jsonwebtoken");
const User = require("../models/users");
const AppError = require("../utils/AppError");
const asyncHandler = require("../utils/asyncHandler");

const requireAuth = asyncHandler(async (req, res, next) => {

    const header = req.headers.authorization || "";

    // Extract Bearer token
    const match = header.match(/^Bearer\s+(\S+)$/i);

    if (!match) {
        throw new AppError(
            "Authentication required",
            401,
            "NO_TOKEN"
        );
    }

    const token = match[1];

    // Verify token
    const decoded = jwt.verify(
        token,
        process.env.JWT_SECRET,
        { algorithms: ["HS256"] }
    );

    if (!decoded || typeof decoded.id !== "string") {
        throw new AppError(
            "Invalid token",
            401,
            "TOKEN_INVALID"
        );
    }

    // Find user in database
    const user = await User.findById(decoded.id);

    if (!user) {
        throw new AppError(
            "User no longer exists",
            401,
            "USER_NOT_FOUND"
        );
    }

    // Attach user to request
    req.user = user;

    next();
});

module.exports = requireAuth;