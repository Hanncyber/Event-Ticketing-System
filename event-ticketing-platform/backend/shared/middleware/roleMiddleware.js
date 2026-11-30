const AppError = require("../utils/AppError");

const roleMiddleware = (...allowedRoles) => {
    return (req, res, next) => {

        // Make sure the user is authenticated
        if (!req.user) {
            return next(
                new AppError(
                    "Authentication required",
                    401,
                    "NO_TOKEN"
                )
            );
        }

        // Check user's role
        if (!allowedRoles.includes(req.user.role)) {
            return next(
                new AppError(
                    "You do not have permission to perform this action",
                    403,
                    "FORBIDDEN"
                )
            );
        }

        next();
    };
};

module.exports = roleMiddleware;