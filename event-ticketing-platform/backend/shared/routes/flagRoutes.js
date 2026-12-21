const express = require("express");
const router = express.Router();

const flagController = require("../controllers/flagController");
const requireAuth = require("../middleware/authMiddleware");
const roleMiddleware = require("../middleware/roleMiddleware");
const {
    validateObjectId,
    validateQueryObjectId,
} = require("../middleware/validateObjectId");
const { validateCreateFlag } = require("../validators/flagValidator");

/**
 * @swagger
 * tags:
 *   name: Flags
 *   description: Flagging organizers or attendees for an event
 */

/**
 * @swagger
 * /flags:
 *   post:
 *     summary: Submit a flag (attendee flags organizer, or organizer flags attendee)
 *     tags: [Flags]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - eventId
 *               - flaggedUserId
 *               - type
 *               - reason
 *             properties:
 *               eventId:
 *                 type: string
 *                 example: 65f1a2b3c4d5e6f7a8b9c0d3
 *               flaggedUserId:
 *                 type: string
 *                 example: 65f1a2b3c4d5e6f7a8b9c0d8
 *               type:
 *                 type: string
 *                 enum:
 *                   - no_show
 *                   - cancelled_without_notice
 *                   - misrepresented_event
 *                   - inappropriate_content
 *                   - fraud
 *                   - spam
 *                   - other
 *                 example: misrepresented_event
 *               reason:
 *                 type: string
 *                 example: The event venue and schedule did not match the listing.
 *     responses:
 *       201:
 *         description: Flag submitted successfully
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
 *                     flag:
 *                       $ref: '#/components/schemas/Flag'
 *       400:
 *         description: Validation failed
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ValidationErrorResponse'
 *       401:
 *         description: Authentication required
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       403:
 *         description: Not authorized to flag for this event
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       404:
 *         description: Event or user not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       409:
 *         description: Duplicate flag already submitted
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */
router.post(
    "/",
    requireAuth,
    validateCreateFlag,
    flagController.createFlag
);

/**
 * @swagger
 * /flags/me:
 *   get:
 *     summary: View flags submitted by the logged-in user
 *     tags: [Flags]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: eventId
 *         schema:
 *           type: string
 *         description: Filter flags by event ID
 *     responses:
 *       200:
 *         description: Flags retrieved successfully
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
 *                     flags:
 *                       type: array
 *                       items:
 *                         $ref: '#/components/schemas/Flag'
 *       400:
 *         description: Invalid eventId query parameter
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
 */
router.get(
    "/me",
    requireAuth,
    validateQueryObjectId("eventId"),
    flagController.getMyFlags
);

/**
 * @swagger
 * /flags/against-me:
 *   get:
 *     summary: View flag notifications received by the logged-in user (attendee or organizer)
 *     tags: [Flags]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: unreadOnly
 *         schema:
 *           type: boolean
 *         description: Set to true to return only unread flag notifications
 *     responses:
 *       200:
 *         description: Received flag notifications retrieved successfully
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
 *                     unreadCount:
 *                       type: integer
 *                       example: 1
 *                     flags:
 *                       type: array
 *                       items:
 *                         $ref: '#/components/schemas/Flag'
 *       401:
 *         description: Authentication required
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */
router.get(
    "/against-me",
    requireAuth,
    flagController.getFlagsAgainstMe
);

/**
 * @swagger
 * /flags/{flagId}/read:
 *   patch:
 *     summary: Mark a received flag notification as read
 *     tags: [Flags]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: flagId
 *         required: true
 *         schema:
 *           type: string
 *         description: Flag ID
 *     responses:
 *       200:
 *         description: Flag notification marked as read
 *       400:
 *         description: Invalid flagId
 *       401:
 *         description: Authentication required
 *       403:
 *         description: Only the flagged user can mark this notification as read
 *       404:
 *         description: Flag not found
 */
router.patch(
    "/:flagId/read",
    requireAuth,
    validateObjectId("flagId"),
    flagController.markFlagAsRead
);

/**
 * @swagger
 * /flags/{flagId}/remove-attendee:
 *   post:
 *     summary: Remove a flagged attendee from an organizer-owned event (cancels bookings/tickets and frees seats)
 *     tags: [Flags]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: flagId
 *         required: true
 *         schema:
 *           type: string
 *         description: Flag ID targeting an attendee of the organizer's event
 *     responses:
 *       200:
 *         description: Flagged attendee removed from event
 *       400:
 *         description: Invalid flagId or flagged user is not an attendee
 *       401:
 *         description: Authentication required
 *       403:
 *         description: Organizer does not own this event
 *       404:
 *         description: Flag not found
 *       409:
 *         description: Attendee has already been removed for this flag
 */
router.post(
    "/:flagId/remove-attendee",
    requireAuth,
    roleMiddleware("organizer"),
    validateObjectId("flagId"),
    flagController.removeFlaggedAttendee
);

module.exports = router;
