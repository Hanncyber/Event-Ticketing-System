const jwt = require("jsonwebtoken");
const User = require("../models/users");
const AppError = require("../utils/AppError");
const asyncHandler = require("../utils/asyncHandler");

const requireAuth = asyncHandler(async (req, res, next) => {
    const header = req.headers.authorization;
    if (!header || !header.startsWith("Bearer ")) {
        throw new AppError("Authentication required", 401, "NO_TOKEN");
    }

    const token = header.split(" ")[1];

    // Throws on a bad or expired token; errorMiddleware maps it to 401
    const decoded = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ["HS256"] });

    const user = await User.findById(decoded.id).select("-password");
    if (!user) throw new AppError("User no longer exists", 401, "USER_NOT_FOUND");

    req.user = user;
    next();
});

module.exports = requireAuth;
