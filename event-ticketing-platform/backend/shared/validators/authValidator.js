// Validate standard email format (e.g. name@gmail.com, name@university.edu.eg)
// Rejects missing/1-letter/numeric TLDs, consecutive dots, and invalid domain labels
const isValidEmail = (value) => {
    if (typeof value !== "string") return false;

    const email = value.trim();
    if (!email || email.length > 254 || email.includes("..")) {
        return false;
    }

    const parts = email.split("@");
    if (parts.length !== 2) return false;

    const [localPart, domain] = parts;
    if (!localPart || localPart.length > 64 || !domain) {
        return false;
    }

    const localRegex = /^[a-zA-Z0-9](?:[a-zA-Z0-9._%+-]*[a-zA-Z0-9])?$/;
    const domainRegex = /^(?:[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?\.)+[a-zA-Z]{2,}$/;

    return localRegex.test(localPart) && domainRegex.test(domain);
};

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
    if (!email || typeof email !== "string" || email.trim().length === 0) {
        errors.push({
            field: "email",
            message: "Email is required"
        });
    } else if (!isValidEmail(email)) {
        errors.push({
            field: "email",
            message: "Please provide a valid email address (e.g. name@gmail.com)"
        });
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
    if (!email || typeof email !== "string" || email.trim().length === 0) {
        errors.push({
            field: "email",
            message: "Email is required"
        });
    } else if (!isValidEmail(email)) {
        errors.push({
            field: "email",
            message: "Please provide a valid email address (e.g. name@gmail.com)"
        });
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
    isValidEmail,
    validateRegister,
    validateLogin
};
