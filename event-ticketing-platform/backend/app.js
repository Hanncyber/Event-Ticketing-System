
const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const swaggerUi = require("swagger-ui-express");

const swaggerSpec = require("./shared/config/swagger");

const AppError = require("./shared/utils/AppError");
const errorMiddleware = require("./shared/middleware/errorMiddleware");

const app = express();

// 1. Security middleware
// Keep Helmet protection enabled for the API.
const apiHelmet = helmet();

// Swagger needs inline scripts to initialize its interface.
// Disable only Content Security Policy on Swagger documentation.
const swaggerHelmet = helmet({
    contentSecurityPolicy: false,
});

// Apply different Helmet configurations to the API and Swagger.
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

// 2. CORS configuration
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

// 3. Parse JSON requests
app.use(express.json({ limit: "1mb" }));

// 4. Health check
app.get("/api/health", (req, res) => {
    res.status(200).json({
        success: true,
        message: "API is working",
    });
});

// 5. Swagger documentation
app.use(
    "/api-docs",
    swaggerUi.serve,
    swaggerUi.setup(swaggerSpec)
);

// 6. API routes
// Authentication and organizer routes will be mounted here
// after their route files are implemented.

// 7. Not-found middleware
app.use((req, res, next) => {
    next(
        new AppError(
            `Route not found: ${req.method} ${req.originalUrl}`,
            404,
            "NOT_FOUND"
        )
    );
});

// 8. Global error handler
app.use(errorMiddleware);

// Export the Express application
module.exports = app;
