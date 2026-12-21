const express = require("express");
const requireAuth = require("../../shared/middleware/authMiddleware");
const requireRole = require("../../shared/middleware/roleMiddleware");
const validateObjectId = require("../../shared/middleware/validateObjectId");
const {
    validateCreateEvent,
    validateListEvents,
    validateUpdateEvent,
} = require("../validators/eventValidator");
const { createEvent, listEvents, getEvent, updateEvent, cancelEvent } = require("../controllers/eventController");

const router = express.Router();
const requireOrganizer = [requireAuth, requireRole("organizer")];

/**
 * @swagger
 * tags:
 *   name: Organizer Events
 *   description: Organizer event creation, listing, editing, and cancellation
 */

/**
 * @swagger
 * /organizer/events:
 *   post:
 *     summary: Create a new event with embedded ticket types
 *     tags: [Organizer Events]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [title, category, date, venue, ticketTypes]
 *             properties:
 *               title: { type: string, example: "Tech Summit Cairo 2026" }
 *               description: { type: string, example: "Annual tech conference" }
 *               category: { type: string, example: "Tech" }
 *               date: { type: string, format: date-time, example: "2026-12-20T18:00:00.000Z" }
 *               venue: { type: string, example: "Cairo Convention Hall" }
 *               imageUrl: { type: string, format: uri, example: "https://example.com/banner.jpg" }
 *               ticketTypes:
 *                 type: array
 *                 minItems: 1
 *                 items:
 *                   type: object
 *                   required: [name, price, quantity]
 *                   properties:
 *                     name: { type: string, example: "VIP" }
 *                     price: { type: number, minimum: 0, example: 500 }
 *                     quantity: { type: integer, minimum: 0, example: 50 }
 *     responses:
 *       201:
 *         description: Event created successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success: { type: boolean, example: true }
 *                 data:
 *                   type: object
 *                   properties:
 *                     event: { $ref: '#/components/schemas/Event' }
 *       400:
 *         description: Event validation failed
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
 */
router.post("/", requireOrganizer, validateCreateEvent, createEvent);

/**
 * @swagger
 * /organizer/events:
 *   get:
 *     summary: List events owned by the authenticated organizer
 *     tags: [Organizer Events]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: status
 *         schema:
 *           type: string
 *           enum: [active, cancelled, completed]
 *         description: Optional status filter
 *     responses:
 *       200:
 *         description: Organizer events retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success: { type: boolean, example: true }
 *                 data:
 *                   type: object
 *                   properties:
 *                     events:
 *                       type: array
 *                       items: { $ref: '#/components/schemas/Event' }
 *       400:
 *         description: Invalid status filter
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/ErrorResponse' }
 *       401:
 *         description: Authentication required
 *       403:
 *         description: Organizer role required
 */
router.get("/", requireOrganizer, validateListEvents, listEvents);

/**
 * @swagger
 * /organizer/events/{eventId}:
 *   get:
 *     summary: Get one organizer-owned event by ID
 *     tags: [Organizer Events]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: eventId
 *         required: true
 *         schema: { type: string }
 *         description: Event ObjectId
 *     responses:
 *       200:
 *         description: Event retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success: { type: boolean, example: true }
 *                 data:
 *                   type: object
 *                   properties:
 *                     event: { $ref: '#/components/schemas/Event' }
 *       400:
 *         description: Invalid eventId
 *       401:
 *         description: Authentication required
 *       403:
 *         description: Organizer role required
 *       404:
 *         description: Event not found or not owned by organizer
 */
router.get("/:eventId", requireOrganizer, validateObjectId("eventId"), getEvent);

/**
 * @swagger
 * /organizer/events/{eventId}:
 *   patch:
 *     summary: Update an active organizer-owned event or its ticket types
 *     tags: [Organizer Events]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: eventId
 *         required: true
 *         schema: { type: string }
 *         description: Event ObjectId
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               title: { type: string }
 *               description: { type: string }
 *               category: { type: string }
 *               date: { type: string, format: date-time }
 *               venue: { type: string }
 *               imageUrl: { type: string, format: uri }
 *               ticketTypes:
 *                 type: array
 *                 items:
 *                   type: object
 *                   required: [name, price, quantity]
 *                   properties:
 *                     _id: { type: string, description: "Existing ticket type ID (omit to add a new type)" }
 *                     name: { type: string }
 *                     price: { type: number, minimum: 0 }
 *                     quantity: { type: integer, minimum: 0 }
 *     responses:
 *       200:
 *         description: Event updated successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success: { type: boolean, example: true }
 *                 data:
 *                   type: object
 *                   properties:
 *                     event: { $ref: '#/components/schemas/Event' }
 *       400:
 *         description: Validation error or invalid eventId
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/ValidationErrorResponse' }
 *       401:
 *         description: Authentication required
 *       403:
 *         description: Organizer role required
 *       404:
 *         description: Event not found or not owned by organizer
 *       409:
 *         description: Event is not active or concurrent update conflict
 */
router.patch("/:eventId", requireOrganizer, validateObjectId("eventId"), validateUpdateEvent, updateEvent);

/**
 * @swagger
 * /organizer/events/{eventId}/cancel:
 *   patch:
 *     summary: Cancel an active organizer-owned event and its related bookings/tickets
 *     tags: [Organizer Events]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: eventId
 *         required: true
 *         schema: { type: string }
 *         description: Event ObjectId
 *     responses:
 *       200:
 *         description: Event cancelled successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success: { type: boolean, example: true }
 *                 data:
 *                   type: object
 *                   properties:
 *                     event:
 *                       type: object
 *                       properties:
 *                         _id: { type: string }
 *                         status: { type: string, example: "cancelled" }
 *       400:
 *         description: Invalid eventId
 *       401:
 *         description: Authentication required
 *       403:
 *         description: Organizer role required
 *       404:
 *         description: Event not found or not owned by organizer
 *       409:
 *         description: Completed events cannot be cancelled
 */
router.patch("/:eventId/cancel", requireOrganizer, validateObjectId("eventId"), cancelEvent);

module.exports = router;
