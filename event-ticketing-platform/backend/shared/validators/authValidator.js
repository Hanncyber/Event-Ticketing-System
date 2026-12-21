const validateRegister = (req, res, next) => {
    const { name, email, password, role } = req.body || {};

    const errors = [];

    // Validate name
    if (!name || typeof name !== "string" || name.trim().length === 0) {
        errors.push({
            field: "name",
            message: "Name is required"
        });
    } else if (name.trim().length > 100) {
        errors.push({
            field: "name",
            message: "Name must be at most 100 characters long"
        });
    }

    // Validate email
    if (!email || typeof email !== "string") {
        errors.push({
            field: "email",
            message: "Email is required"
        });
    } else {
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

        if (!emailRegex.test(email.trim())) {
            errors.push({
                field: "email",
                message: "Please provide a valid email address"
            });
        }
    }

    // Validate password
    if (!password || typeof password !== "string") {
        errors.push({
            field: "password",
            message: "Password is required"
        });
    } else if (password.length < 8) {
        errors.push({
            field: "password",
            message: "Password must be at least 8 characters long"
        });
    } else if (Buffer.byteLength(password, "utf8") > 72) {
        errors.push({
            field: "password",
            message: "Password must be at most 72 bytes long"
        });
    }

    // Validate optional role
    if (role !== undefined && !["attendee", "organizer"].includes(role)) {
        errors.push({
            field: "role",
            message: "Role must be either attendee or organizer"
        });
    }

    // If validation fails, return errors
    if (errors.length > 0) {
        return res.status(400).json({
            success: false,
            message: "Validation failed",
            code: "VALIDATION_ERROR",
            errors
        });
    }

    next();
};


const validateLogin = (req, res, next) => {
    const { email, password, role } = req.body || {};

    const errors = [];

    // Validate email
    if (!email || typeof email !== "string") {
        errors.push({
            field: "email",
            message: "Email is required"
        });
    } else {
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

        if (!emailRegex.test(email.trim())) {
            errors.push({
                field: "email",
                message: "Please provide a valid email address"
            });
        }
    }

    // Validate password
    if (!password || typeof password !== "string" || password.length === 0) {
        errors.push({
            field: "password",
            message: "Password is required"
        });
    }

    if (role !== undefined && !["attendee", "organizer"].includes(role)) {
        errors.push({ field: "role", message: "Role must be either attendee or organizer" });
    }

    if (errors.length > 0) {
        return res.status(400).json({
            success: false,
            message: "Validation failed",
            code: "VALIDATION_ERROR",
            errors
        });
    }

    next();
};


module.exports = {
    validateRegister,
    validateLogin
};
