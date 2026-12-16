
const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const swaggerUi = require("swagger-ui-express");

const swaggerSpec = require("./shared/config/swagger");

const AppError = require("./shared/utils/AppError");

const errorMiddleware = require(
    "./shared/middleware/errorMiddleware"
);

// Authentication routes
const authRoutes = require("./shared/routes/authRoutes");
const ticketRoutes = require("./organizer/routes/ticketRoutes");

const app = express();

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
    .map((origin) => origin.trim());

app.use(
    cors({
        origin: (origin, callback) => {
            if (!origin || allowedOrigins.includes(origin)) {
                return callback(null, true);
            }

            callback(
                new AppError(
                    "Origin not allowed by CORS",
                    403,
                    "CORS_FORBIDDEN"
                )
            );
        },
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

// Shared authentication routes
app.use("/api/auth", authRoutes);
// Organizer ticket management routes
app.use("/api/organizer", ticketRoutes);

// Other routes will be added here later:
// app.use("/api/organizer", organizerRoutes);
// app.use("/api/attendee", attendeeRoutes);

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
