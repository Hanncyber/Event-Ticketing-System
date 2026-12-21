const express = require("express");
const router = express.Router();

const ticketController = require("../controllers/ticketController");
const requireAuth = require("../../shared/middleware/authMiddleware");
const roleMiddleware = require("../../shared/middleware/roleMiddleware");
const {
    validateObjectId,
    validateQueryObjectId,
} = require("../../shared/middleware/validateObjectId");

/**
 * @swagger
 * tags:
 *   name: Tickets
 *   description: Attendee tickets and QR codes
 */

/**
 * @swagger
 * /tickets/me:
 *   get:
 *     summary: View the logged-in attendee's tickets and QR codes
 *     tags: [Tickets]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: eventId
 *         schema:
 *           type: string
 *         description: Filter tickets by event ID
 *       - in: query
 *         name: bookingId
 *         schema:
 *           type: string
 *         description: Filter tickets by booking ID
 *       - in: query
 *         name: status
 *         schema:
 *           type: string
 *           enum: [valid, used, cancelled, expired]
 *         description: Filter tickets by status
 *     responses:
 *       200:
 *         description: Tickets retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 data:
 *                   type: object
 *                   properties:
 *                     tickets:
 *                       type: array
 *                       items:
 *                         $ref: '#/components/schemas/Ticket'
 *       400:
 *         description: Invalid query parameter
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       401:
 *         description: Authentication required
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       403:
 *         description: Only attendees can access this endpoint
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */
router.get(
    "/me",
    requireAuth,
    roleMiddleware("attendee"),
    validateQueryObjectId("eventId", "bookingId"),
    ticketController.getMyTickets
);

/**
 * @swagger
 * /tickets/{ticketId}:
 *   get:
 *     summary: View a single ticket (allowed for ticket owner or event organizer)
 *     tags: [Tickets]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: ticketId
 *         required: true
 *         schema:
 *           type: string
 *         description: Ticket ID
 *     responses:
 *       200:
 *         description: Ticket retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 data:
 *                   type: object
 *                   properties:
 *                     ticket:
 *                       $ref: '#/components/schemas/Ticket'
 *       400:
 *         description: Invalid ticket ID
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       401:
 *         description: Authentication required
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       403:
 *         description: Not authorized to view this ticket
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       404:
 *         description: Ticket not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */
router.get(
    "/:ticketId",
    requireAuth,
    validateObjectId("ticketId"),
    ticketController.getTicketById
);

module.exports = router;
