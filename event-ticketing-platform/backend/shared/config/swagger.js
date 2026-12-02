
const swaggerJsdoc = require("swagger-jsdoc");
const path = require("path");

const swaggerOptions = {
  definition: {
    openapi: "3.0.0",

    info: {
      title: "Event Ticketing Platform API",
      version: "1.0.0",
      description: `
        API documentation for the Event Ticketing Platform.

        This backend serves two frontend applications:
        - Organizer Dashboard
        - Attendee Dashboard

        Authentication uses JWT Bearer tokens.
      `,
    },

    servers: [
      {
        url: "/api",
        description: "Local development server",
      },
    ],

    components: {
      securitySchemes: {
        bearerAuth: {
          type: "http",
          scheme: "bearer",
          bearerFormat: "JWT",
          description: "Enter your JWT token here.",
        },
      },

      schemas: {
        ErrorResponse: {
          type: "object",
          properties: {
            success: {
              type: "boolean",
              example: false,
            },
            message: {
              type: "string",
              example: "Something went wrong",
            },
            code: {
              type: "string",
              example: "VALIDATION_ERROR",
            },
          },
        },
      },
    },
  },

  // Swagger reads API documentation comments from route files.
  apis: [
    path.join(__dirname, "../routes/*.js"),
    path.join(__dirname, "../../attendee/routes/*.js"),
    path.join(__dirname, "../../organizer/routes/*.js"),
  ],
};

const swaggerSpec = swaggerJsdoc(swaggerOptions);

module.exports = swaggerSpec;
