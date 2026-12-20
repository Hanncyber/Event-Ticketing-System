const express = require("express");
const router = express.Router();

const eventController = require("../controllers/eventController");
const validateObjectId = require("../../shared/middleware/validateObjectId");

/**
 * @swagger
 * tags:
 *   name: Events (Public)
 *   description: Public event browsing, searching, filtering, and details
 */

/**
 * @swagger
 * /events:
 *   get:
 *     summary: Browse, search, and filter active public events
 *     tags: [Events (Public)]
 *     parameters:
 *       - in: query
 *         name: status
 *         schema:
 *           type: string
 *           enum: [active, completed]
 *           default: active
 *         description: Filter by active (upcoming) or completed (past) events
 *       - in: query
 *         name: search
 *         schema:
 *           type: string
 *         description: Search text across title, description, and venue
 *       - in: query
 *         name: category
 *         schema:
 *           type: string
 *         description: Filter by event category (case-insensitive)
 *       - in: query
 *         name: date
 *         schema:
 *           type: string
 *           example: "2026-12-20"
 *         description: Filter events on a specific day (YYYY-MM-DD)
 *       - in: query
 *         name: dateFrom
 *         schema:
 *           type: string
 *           example: "2026-12-01"
 *         description: Filter events on or after this date
 *       - in: query
 *         name: dateTo
 *         schema:
 *           type: string
 *           example: "2026-12-31"
 *         description: Filter events on or before this date
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           default: 1
 *         description: Page number
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 12
 *         description: Number of events per page (max 100)
 *     responses:
 *       200:
 *         description: Active events retrieved successfully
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
 *                     events:
 *                       type: array
 *                       items:
 *                         $ref: '#/components/schemas/Event'
 *                     pagination:
 *                       $ref: '#/components/schemas/Pagination'
 *       400:
 *         description: Invalid pagination or date query parameters
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */
router.get("/", eventController.getEvents);

/**
 * @swagger
 * /events/{eventId}:
 *   get:
 *     summary: Get single event details with ticket types and remaining seats
 *     tags: [Events (Public)]
 *     parameters:
 *       - in: path
 *         name: eventId
 *         required: true
 *         schema:
 *           type: string
 *         description: MongoDB ObjectId of the event
 *     responses:
 *       200:
 *         description: Event retrieved successfully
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
 *                     event:
 *                       $ref: '#/components/schemas/Event'
 *       400:
 *         description: Invalid eventId format
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       404:
 *         description: Event not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */
router.get(
    "/:eventId",
    validateObjectId("eventId"),
    eventController.getEventById
);

module.exports = router;
