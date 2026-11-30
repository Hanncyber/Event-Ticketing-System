const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const AppError = require("./shared/utils/AppError");
const errorMiddleware = require("./shared/middleware/errorMiddleware");

const app = express();

const allowedOrigins = (process.env.CLIENT_ORIGINS || "http://localhost:5173,http://localhost:5174")
    .split(",")
    .map((o) => o.trim());

app.use(helmet());
app.use(cors({
    origin: (origin, cb) => {
        // allow no-origin requests (Postman, curl, server-to-server)
        if (!origin || allowedOrigins.includes(origin)) return cb(null, true);
        cb(new AppError("Origin not allowed by CORS", 403, "CORS_FORBIDDEN"));
    },
}));
app.use(express.json({ limit: "1mb" }));

app.get("/api/health", (req, res) => {
    res.status(200).json({ success: true, message: "API is working" });
});

// Routers get mounted here as you build them:
// app.use("/api/auth", require("./shared/routes/authRoutes"));
// app.use("/api/organizer", requireAuth, requireRole("organizer"), organizerRoutes);
// app.use("/api/attendee", requireAuth, requireRole("attendee"), attendeeRoutes);
// app.use("/api", publicRoutes);

app.use((req, res, next) => {
    next(new AppError(`Route not found: ${req.method} ${req.originalUrl}`, 404, "NOT_FOUND"));
});

app.use(errorMiddleware);

module.exports = app;
app.use("/api/auth", require("./shared/routes/authRoutes"));