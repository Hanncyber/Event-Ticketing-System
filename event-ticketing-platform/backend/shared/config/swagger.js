
const swaggerJsdoc = require("swagger-jsdoc");
const path = require("path");

// Normalize Windows backslashes to forward slashes for glob matching
const toGlob = (...parts) => path.join(...parts).replace(/\\/g, "/");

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
              example: "INTERNAL_ERROR",
            },
          },
        },

        ValidationErrorResponse: {
          type: "object",
          properties: {
            success: {
              type: "boolean",
              example: false,
            },
            message: {
              type: "string",
              example: "Validation failed",
            },
            code: {
              type: "string",
              example: "VALIDATION_ERROR",
            },
            errors: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  field: {
                    type: "string",
                    example: "email",
                  },
                  message: {
                    type: "string",
                    example: "Please provide a valid email address",
                  },
                },
              },
            },
          },
        },

        Pagination: {
          type: "object",
          properties: {
            page: { type: "integer", example: 1 },
            limit: { type: "integer", example: 12 },
            total: { type: "integer", example: 42 },
            totalPages: { type: "integer", example: 4 },
          },
        },

        User: {
          type: "object",
          properties: {
            id: { type: "string", example: "65f1a2b3c4d5e6f7a8b9c0d1" },
            name: { type: "string", example: "Salma" },
            email: { type: "string", format: "email", example: "salma@example.com" },
            role: {
              type: "string",
              enum: ["attendee", "organizer"],
              example: "attendee",
            },
          },
        },

        TicketType: {
          type: "object",
          properties: {
            _id: { type: "string", example: "65f1a2b3c4d5e6f7a8b9c0d2" },
            name: { type: "string", example: "VIP" },
            price: { type: "number", minimum: 0, example: 500 },
            quantity: { type: "integer", minimum: 0, example: 50 },
            sold: { type: "integer", minimum: 0, example: 10 },
          },
        },

        Event: {
          type: "object",
          properties: {
            _id: { type: "string", example: "65f1a2b3c4d5e6f7a8b9c0d3" },
            title: { type: "string", example: "Tech Summit 2026" },
            description: { type: "string", example: "Annual tech conference" },
            category: { type: "string", example: "Tech" },
            date: { type: "string", format: "date-time", example: "2026-12-20T18:00:00.000Z" },
            venue: { type: "string", example: "Cairo Convention Hall" },
            imageUrl: { type: "string", format: "uri", example: "https://example.com/banner.jpg" },
            organizer: { type: "string", example: "65f1a2b3c4d5e6f7a8b9c0d1" },
            status: {
              type: "string",
              enum: ["active", "cancelled", "completed"],
              example: "active",
            },
            ticketTypes: {
              type: "array",
              items: { $ref: "#/components/schemas/TicketType" },
            },
            createdAt: { type: "string", format: "date-time" },
            updatedAt: { type: "string", format: "date-time" },
          },
        },

        BookingItem: {
          type: "object",
          properties: {
            ticketTypeId: { type: "string", example: "65f1a2b3c4d5e6f7a8b9c0d2" },
            ticketType: { type: "string", example: "VIP" },
            quantity: { type: "integer", minimum: 1, example: 2 },
            price: { type: "number", minimum: 0, example: 500 },
          },
        },

        Booking: {
          type: "object",
          properties: {
            _id: { type: "string", example: "65f1a2b3c4d5e6f7a8b9c0d4" },
            user: { type: "string", example: "65f1a2b3c4d5e6f7a8b9c0d1" },
            event: { type: "string", example: "65f1a2b3c4d5e6f7a8b9c0d3" },
            items: {
              type: "array",
              items: { $ref: "#/components/schemas/BookingItem" },
            },
            totalPrice: { type: "number", minimum: 0, example: 1000 },
            status: {
              type: "string",
              enum: ["pending", "confirmed", "cancelled"],
              example: "confirmed",
            },
            createdAt: { type: "string", format: "date-time" },
            updatedAt: { type: "string", format: "date-time" },
          },
        },

        Ticket: {
          type: "object",
          properties: {
            _id: { type: "string", example: "65f1a2b3c4d5e6f7a8b9c0d5" },
            booking: { type: "string", example: "65f1a2b3c4d5e6f7a8b9c0d4" },
            event: { type: "string", example: "65f1a2b3c4d5e6f7a8b9c0d3" },
            user: { type: "string", example: "65f1a2b3c4d5e6f7a8b9c0d1" },
            ticketTypeId: { type: "string", example: "65f1a2b3c4d5e6f7a8b9c0d2" },
            ticketType: { type: "string", example: "VIP" },
            qrCode: { type: "string", example: "TKT-A9F3C1E2B4D87610" },
            status: {
              type: "string",
              enum: ["valid", "used", "cancelled"],
              example: "valid",
            },
            checkedInAt: { type: "string", format: "date-time", nullable: true, example: null },
            createdAt: { type: "string", format: "date-time" },
            updatedAt: { type: "string", format: "date-time" },
          },
        },

        Review: {
          type: "object",
          properties: {
            _id: { type: "string", example: "65f1a2b3c4d5e6f7a8b9c0d6" },
            event: { type: "string", example: "65f1a2b3c4d5e6f7a8b9c0d3" },
            user: { type: "string", example: "65f1a2b3c4d5e6f7a8b9c0d1" },
            rating: { type: "integer", minimum: 1, maximum: 5, example: 5 },
            comment: { type: "string", maxLength: 1000, example: "Great event and organization!" },
            createdAt: { type: "string", format: "date-time" },
            updatedAt: { type: "string", format: "date-time" },
          },
        },

        Flag: {
          type: "object",
          properties: {
            _id: { type: "string", example: "65f1a2b3c4d5e6f7a8b9c0d7" },
            flaggedBy: { type: "string", example: "65f1a2b3c4d5e6f7a8b9c0d1" },
            flaggedUser: { type: "string", example: "65f1a2b3c4d5e6f7a8b9c0d8" },
            event: { type: "string", example: "65f1a2b3c4d5e6f7a8b9c0d3" },
            type: {
              type: "string",
              enum: [
                "no_show",
                "cancelled_without_notice",
                "misrepresented_event",
                "inappropriate_content",
                "fraud",
                "spam",
                "other",
              ],
              example: "no_show",
            },
            reason: { type: "string", example: "Attendee booked 2 VIP tickets and did not show up." },
            createdAt: { type: "string", format: "date-time" },
            updatedAt: { type: "string", format: "date-time" },
          },
        },
      },
    },
  },

  // Swagger reads API documentation comments from route files.
  apis: [
    toGlob(__dirname, "../routes/*.js"),
    toGlob(__dirname, "../../attendee/routes/*.js"),
    toGlob(__dirname, "../../organizer/routes/*.js"),
  ],
};

const swaggerSpec = swaggerJsdoc(swaggerOptions);

module.exports = swaggerSpec;
