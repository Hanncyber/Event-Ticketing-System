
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
        url: "http://localhost:5000/api",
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
          },
        },
      },
    },
  },

  // Swagger reads API documentation comments from route files.
  apis: [
    path.join(__dirname, "../routes/*.js"),
    path.join(__dirname, "../routes/**/*.js"),
  ],
};

const swaggerSpec = swaggerJsdoc(swaggerOptions);

module.exports = swaggerSpec;
