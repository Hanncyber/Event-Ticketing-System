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

exports.register = async ({ name, email, password, role }) => {
    const normalizedEmail = email.trim().toLowerCase();

    const exists = await User.exists({ email: normalizedEmail });
    if (exists) throw new AppError("Email already registered", 409, "EMAIL_EXISTS");

    // Only the hash is stored, never the real password
    const hashedPassword = await bcrypt.hash(password, SALT_ROUNDS);

    const user = await User.create({
        name: name.trim(),
        email: normalizedEmail,
        password: hashedPassword,
        role: role || "attendee",
    });

    return toPublicUser(user);
};

exports.login = async ({ email, password }) => {
    const normalizedEmail = email.trim().toLowerCase();
    const user = await User.findOne({ email: normalizedEmail }).select("+password");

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