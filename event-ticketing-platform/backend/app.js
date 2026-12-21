const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const swaggerUi = require("swagger-ui-express");

const swaggerSpec = require("./shared/config/swagger");

const AppError = require("./shared/utils/AppError");

const errorMiddleware = require(
    "./shared/middleware/errorMiddleware"
);

// Shared routes
const authRoutes = require("./shared/routes/authRoutes");
const flagRoutes = require("./shared/routes/flagRoutes");

// Organizer routes
const organizerEventRoutes = require("./organizer/routes/eventRoutes");
const organizerAttendeeRoutes = require("./organizer/routes/attendeeRoutes");
const organizerDashboardRoutes = require("./organizer/routes/organizerRoutes");
const organizerTicketRoutes = require("./organizer/routes/ticketRoutes");

// Attendee routes
const attendeeEventRoutes = require("./attendee/routes/eventRoutes");
const attendeeReviewRoutes = require("./attendee/routes/reviewRoutes");
const attendeeBookingRoutes = require("./attendee/routes/bookingRoutes");
const attendeeTicketRoutes = require("./attendee/routes/ticketRoutes");
const attendeeAiRoutes = require("./attendee/routes/aiRoutes");
const paymentRoutes = require("./attendee/routes/paymentRoutes");

const app = express();
app.set("trust proxy", 1);

// =======================================
// 1. SECURITY MIDDLEWARE
// =======================================

const apiHelmet = helmet();

// Swagger needs inline scripts to initialize its interface.
// Disable CSP only for Swagger documentation.
const swaggerHelmet = helmet({
    contentSecurityPolicy: false,
});

app.use((req, res, next) => {
    const isSwagger =
        req.path === "/api-docs" ||
        req.path.startsWith("/api-docs/");

    return (isSwagger ? swaggerHelmet : apiHelmet)(
        req,
        res,
        next
    );
});

// =======================================
// 2. CORS CONFIGURATION
// =======================================

const allowedOrigins = (
    process.env.CLIENT_ORIGINS ||
    "http://localhost:5173,http://localhost:5174"
)
    .split(",")
    .map((origin) => origin.trim().replace(/\/$/, ""))
    .filter(Boolean);

app.use(
    cors((req, callback) => {
        const origin = req.headers.origin;
        const selfOrigin = `${req.protocol}://${req.get("host")}`;

        // Allow non-browser tools, same-origin requests (e.g. Swagger UI), and configured frontends
        if (
            !origin ||
            origin === selfOrigin ||
            allowedOrigins.includes(origin)
        ) {
            return callback(null, { origin: true });
        }

        callback(
            new AppError(
                "Origin not allowed by CORS",
                403,
                "CORS_FORBIDDEN"
            )
        );
    })
);

// =======================================
// 3. BODY PARSER
// =======================================

app.use(express.json({ limit: "1mb" }));

// =======================================
// 4. HEALTH CHECK
// =======================================

app.get("/api/health", (req, res) => {
    res.status(200).json({
        success: true,
        message: "API is working",
    });
});

// =======================================
// 5. SWAGGER DOCUMENTATION
// =======================================

app.use(
    "/api-docs",
    swaggerUi.serve,
    swaggerUi.setup(swaggerSpec)
);

// =======================================
// 6. API ROUTES
// =======================================

// Shared routes
app.use("/api/auth", authRoutes);
app.use("/api/flags", flagRoutes);

// Organizer routes
app.use("/api/organizer/events", organizerEventRoutes);
app.use("/api/organizer", organizerAttendeeRoutes);
app.use("/api/organizer", organizerDashboardRoutes);
app.use("/api/organizer", organizerTicketRoutes);

// Attendee routes
app.use("/api/events", attendeeEventRoutes);
app.use("/api/events", attendeeReviewRoutes);
app.use("/api/bookings", attendeeBookingRoutes);
app.use("/api/tickets", attendeeTicketRoutes);
app.use("/api/ai", attendeeAiRoutes);
app.use("/api/payments", paymentRoutes);

// =======================================
// 7. NOT FOUND MIDDLEWARE
// =======================================

app.use((req, res, next) => {
    next(
        new AppError(
            `Route not found: ${req.method} ${req.originalUrl}`,
            404,
            "NOT_FOUND"
        )
    );
});

// =======================================
// 8. GLOBAL ERROR HANDLER
// =======================================

app.use(errorMiddleware);

// =======================================
// 9. EXPORT APPLICATION
// =======================================

module.exports = app;