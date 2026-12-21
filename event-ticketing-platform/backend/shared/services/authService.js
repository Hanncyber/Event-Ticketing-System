const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const User = require("../models/users");
const AppError = require("../utils/AppError");

const SALT_ROUNDS = 10;

const toPublicUser = (user) => ({
    id: user._id,
    name: user.name,
    email: user.email,
    role: user.role,
});

exports.toPublicUser = toPublicUser;

function duplicateAccountError() {
    return new AppError("This email is already registered for this account type", 409, "EMAIL_EXISTS");
}

exports.register = async ({ name, email, password, role = "attendee" }) => {
    const normalizedEmail = email.trim().toLowerCase();

    const exists = await User.exists({ email: normalizedEmail, role });
    if (exists) throw duplicateAccountError();

    // Only the hash is stored, never the real password
    const hashedPassword = await bcrypt.hash(password, SALT_ROUNDS);

    try {
        const user = await User.create({
            name: name.trim(),
            email: normalizedEmail,
            password: hashedPassword,
            role,
        });
        return toPublicUser(user);
    } catch (error) {
        // The unique index also covers registrations that arrive at the same time.
        if (error.code === 11000 && error.keyPattern?.email && error.keyPattern?.role) {
            throw duplicateAccountError();
        }
        throw error;
    }
};

exports.login = async ({ email, password, role }) => {
    const normalizedEmail = email.trim().toLowerCase();
    let user = await User.findOne({ email: normalizedEmail, role: role ?? "attendee" }).select("+password");
    // Older Attendee clients omit the role. Preserve their sign-in and the organizer-only case.
    if (!user && role === undefined) {
        user = await User.findOne({ email: normalizedEmail, role: "organizer" }).select("+password");
    }

    // Same error whether the email or the password is wrong
    const isMatch = user && (await bcrypt.compare(password, user.password));
    if (!isMatch) throw new AppError("Invalid email or password", 401, "INVALID_CREDENTIALS");

    const token = jwt.sign(
        { id: user._id, role: user.role },
        process.env.JWT_SECRET,
        { expiresIn: process.env.JWT_EXPIRES_IN || "7d" }
    );

    return { token, user: toPublicUser(user) };
};
