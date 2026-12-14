const express = require("express");
const requireAuth = require("../../shared/middleware/authMiddleware");
const requireRole = require("../../shared/middleware/roleMiddleware");
const validateObjectId = require("../../shared/middleware/validateObjectId");
const organizerController = require("../controllers/organizerController");

const router = express.Router();
const requireOrganizer = [requireAuth, requireRole("organizer")];

/**
 * @swagger
 * tags:
 *   - name: Organizer Dashboard & Analytics
 *     description: Organizer performance overview and event-level analytics
 */

/**
 * @swagger
 * /organizer/dashboard:
 *   get:
 *     summary: Get organizer dashboard summary, upcoming events, and recent bookings
 *     tags: [Organizer Dashboard & Analytics]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Dashboard summary retrieved successfully (confirmedBookingValue represents confirmed booking totals, not settled cash revenue)
 *       401:
 *         description: Authentication required
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       403:
 *         description: Organizer role required
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */
router.get(
    "/dashboard",
    requireOrganizer,
    organizerController.getDashboard
);

/**
 * @swagger
 * /organizer/events/{eventId}/analytics:
 *   get:
 *     summary: Get detailed performance analytics for an organizer-owned event
 *     tags: [Organizer Dashboard & Analytics]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: eventId
 *         required: true
 *         schema:
 *           type: string
 *         description: Event ObjectId
 *     responses:
 *       200:
 *         description: Event analytics retrieved successfully
 *       400:
 *         description: Invalid eventId
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       401:
 *         description: Authentication required
 *       403:
 *         description: Organizer role required
 *       404:
 *         description: Event not found or not owned by organizer
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */
router.get(
    "/events/:eventId/analytics",
    requireOrganizer,
    validateObjectId("eventId"),
    organizerController.getEventAnalytics
);

module.exports = router;
