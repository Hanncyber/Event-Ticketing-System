
const express = require("express");
const router = express.Router();

// Controllers
const ticketController = require("../controllers/ticketController");

// Validators
const {
    validateTicketCheckIn
} = require("../validators/ticketValidator");

// Middlewares
const requireAuth = require("../../shared/middleware/authMiddleware");
const roleMiddleware = require("../../shared/middleware/roleMiddleware");

/**
 * @swagger
 * tags:
 *   name: Organizer Check-In
 *   description: QR-code ticket validation and attendee check-in
 */

/**
 * @swagger
 * /organizer/tickets/check-in:
 *   post:
 *     summary: Validate a ticket QR code and check in an attendee
 *     tags: [Organizer Check-In]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [qrCode, eventId]
 *             properties:
 *               qrCode:
 *                 type: string
 *                 example: "TKT-A9F3C1E2B4D87610"
 *               eventId:
 *                 type: string
 *                 example: "65f1a2b3c4d5e6f7a8b9c0d3"
 *     responses:
 *       200:
 *         description: Ticket checked in successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success: { type: boolean, example: true }
 *                 data:
 *                   type: object
 *                   properties:
 *                     message: { type: string, example: "Ticket checked in successfully" }
 *                     ticket: { $ref: '#/components/schemas/Ticket' }
 *       400:
 *         description: Validation error (invalid qrCode or eventId)
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/ValidationErrorResponse' }
 *       401:
 *         description: Authentication required
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/ErrorResponse' }
 *       403:
 *         description: Organizer role required
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/ErrorResponse' }
 *       404:
 *         description: Event or ticket not found
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/ErrorResponse' }
 *       409:
 *         description: Ticket already used, cancelled, expired, mismatched event, or event not active
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/ErrorResponse' }
 */
// Check in an attendee using their QR code
router.post(
    "/tickets/check-in",
    requireAuth,
    roleMiddleware("organizer"),
    validateTicketCheckIn,
    ticketController.checkIn
);

module.exports = router;
