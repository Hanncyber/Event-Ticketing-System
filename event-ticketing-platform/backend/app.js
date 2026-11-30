
const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const swaggerUi = require("swagger-ui-express");

const swaggerSpec = require("./shared/config/swagger");

const AppError = require("./shared/utils/AppError");
const errorMiddleware = require("./shared/middleware/errorMiddleware");

const app = express();

const allowedOrigins = (
    process.env.CLIENT_ORIGINS ||
    "http://localhost:5173,http://localhost:5174"
)
    .split(",")
    .map((o) => o.trim());

app.use(helmet());

app.use(cors({
    origin: (origin, cb) => {
        // Allow requests without an origin (Postman, curl, server-to-server)
        if (!origin || allowedOrigins.includes(origin)) {
            return cb(null, true);
        }

        cb(new AppError(
            "Origin not allowed by CORS",
            403,
            "CORS_FORBIDDEN"
        ));
    },
}));

app.use(express.json({ limit: "1mb" }));

// Health check
app.get("/api/health", (req, res) => {
    res.status(200).json({
        success: true,
        message: "API is working",
    });
});

// Swagger API documentation
app.use(
    "/api-docs",
    swaggerUi.serve,
    swaggerUi.setup(swaggerSpec)
);

// API routes will be mounted here as they are implemented.
// app.use("/api/auth", require("./shared/routes/authRoutes"));
// app.use("/api/organizer", requireAuth, requireRole("organizer"), organizerRoutes);
// app.use("/api/attendee", requireAuth, requireRole("attendee"), attendeeRoutes);
// app.use("/api", publicRoutes);

// Handle undefined routes
app.use((req, res, next) => {
    next(new AppError(
        `Route not found: ${req.method} ${req.originalUrl}`,
        404,
        "NOT_FOUND"
    ));
});

// Global error handler
app.use(errorMiddleware);

module.exports = app;
app.use("/api/auth", require("./shared/routes/authRoutes"));