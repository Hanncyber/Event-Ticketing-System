const express = require("express");
const requireAuth = require("../../shared/middleware/authMiddleware");
const requireRole = require("../../shared/middleware/roleMiddleware");
const {
    validateObjectId,
    validateQueryObjectId,
} = require("../../shared/middleware/validateObjectId");
const {
    validateBookingsQuery,
    validateAttendeeRosterQuery,
    validateFlagsQuery,
    validateCreateFlag,
} = require("../validators/attendeeValidator");
const attendeeController = require("../controllers/attendeeController");

const router = express.Router();
const requireOrganizer = [requireAuth, requireRole("organizer")];

/**
 * @swagger
 * tags:
 *   - name: Organizer Bookings & Attendees
 *     description: Organizer booking visibility, attendee rosters, and attendee flagging
 */

/**
 * @swagger
 * /organizer/bookings:
 *   get:
 *     summary: List bookings across all events owned by the organizer
 *     tags: [Organizer Bookings & Attendees]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: eventId
 *         schema:
 *           type: string
 *         description: Filter bookings by a specific owned event ID
 *       - in: query
 *         name: status
 *         schema:
 *           type: string
 *           enum: [pending, confirmed, cancelled]
 *         description: Filter by booking status
 *       - in: query
 *         name: search
 *         schema:
 *           type: string
 *         description: Search by attendee name or email
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           minimum: 1
 *           default: 1
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           minimum: 1
 *           maximum: 100
 *           default: 12
 *     responses:
 *       200:
 *         description: Bookings retrieved successfully
 *       400:
 *         description: Invalid query parameters or eventId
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
 *         description: Organizer role required
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       404:
 *         description: Specified eventId not found or not owned by organizer
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */
router.get(
    "/bookings",
    requireOrganizer,
    validateQueryObjectId("eventId"),
    validateBookingsQuery,
    attendeeController.listOrganizerBookings
);

/**
 * @swagger
 * /organizer/bookings/{bookingId}:
 *   get:
 *     summary: Get booking details and associated tickets for an owned event
 *     tags: [Organizer Bookings & Attendees]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: bookingId
 *         required: true
 *         schema:
 *           type: string
 *         description: Booking ObjectId
 *     responses:
 *       200:
 *         description: Booking details and tickets retrieved successfully
 *       400:
 *         description: Invalid bookingId
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       401:
 *         description: Authentication required
 *       403:
 *         description: Organizer role required
 *       404:
 *         description: Booking not found or belongs to another organizer's event
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */
router.get(
    "/bookings/:bookingId",
    requireOrganizer,
    validateObjectId("bookingId"),
    attendeeController.getBookingDetails
);

/**
 * @swagger
 * /organizer/events/{eventId}/bookings:
 *   get:
 *     summary: List bookings for a specific event owned by the organizer
 *     tags: [Organizer Bookings & Attendees]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: eventId
 *         required: true
 *         schema:
 *           type: string
 *         description: Event ObjectId
 *       - in: query
 *         name: status
 *         schema:
 *           type: string
 *           enum: [pending, confirmed, cancelled]
 *       - in: query
 *         name: search
 *         schema:
 *           type: string
 *         description: Search by attendee name or email
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           minimum: 1
 *           default: 1
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           minimum: 1
 *           maximum: 100
 *           default: 12
 *     responses:
 *       200:
 *         description: Event bookings retrieved successfully
 *       400:
 *         description: Invalid eventId or query parameters
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ValidationErrorResponse'
 *       401:
 *         description: Authentication required
 *       403:
 *         description: Organizer role required
 *       404:
 *         description: Event not found or not owned by organizer
 */
router.get(
    "/events/:eventId/bookings",
    requireOrganizer,
    validateObjectId("eventId"),
    validateBookingsQuery,
    attendeeController.listEventBookings
);

/**
 * @swagger
 * /organizer/events/{eventId}/attendees:
 *   get:
 *     summary: Get the attendee roster for an organizer-owned event
 *     tags: [Organizer Bookings & Attendees]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: eventId
 *         required: true
 *         schema:
 *           type: string
 *         description: Event ObjectId
 *       - in: query
 *         name: bookingStatus
 *         schema:
 *           type: string
 *           enum: [pending, confirmed, cancelled]
 *       - in: query
 *         name: checkInStatus
 *         schema:
 *           type: string
 *           enum: [checked_in, partial, not_checked_in]
 *       - in: query
 *         name: search
 *         schema:
 *           type: string
 *         description: Search by attendee name or email
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           minimum: 1
 *           default: 1
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           minimum: 1
 *           maximum: 100
 *           default: 12
 *     responses:
 *       200:
 *         description: Attendee roster retrieved successfully
 *       400:
 *         description: Invalid eventId or query parameters
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ValidationErrorResponse'
 *       401:
 *         description: Authentication required
 *       403:
 *         description: Organizer role required
 *       404:
 *         description: Event not found or not owned by organizer
 */
router.get(
    "/events/:eventId/attendees",
    requireOrganizer,
    validateObjectId("eventId"),
    validateAttendeeRosterQuery,
    attendeeController.getEventAttendees
);

/**
 * @swagger
 * /organizer/flags:
 *   post:
 *     summary: Flag an attendee for an organizer-owned event (e.g., no-show)
 *     tags: [Organizer Bookings & Attendees]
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
 *                 example: 65f1a2b3c4d5e6f7a8b9c0d1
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
 *                 example: no_show
 *               reason:
 *                 type: string
 *                 example: Attendee booked 2 VIP tickets and did not show up.
 *     responses:
 *       201:
 *         description: Attendee flagged successfully
 *       400:
 *         description: Validation failed, self-flagging attempted, or attendee did not book this event
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ValidationErrorResponse'
 *       401:
 *         description: Authentication required
 *       403:
 *         description: Organizer role required
 *       404:
 *         description: Event or attendee not found
 *       409:
 *         description: Organizer has already flagged this attendee for this event
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *   get:
 *     summary: List flags for events owned by the organizer
 *     tags: [Organizer Bookings & Attendees]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: eventId
 *         schema:
 *           type: string
 *         description: Filter flags by a specific owned event ID
 *       - in: query
 *         name: type
 *         schema:
 *           type: string
 *           enum:
 *             - no_show
 *             - cancelled_without_notice
 *             - misrepresented_event
 *             - inappropriate_content
 *             - fraud
 *             - spam
 *             - other
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           minimum: 1
 *           default: 1
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           minimum: 1
 *           maximum: 100
 *           default: 12
 *     responses:
 *       200:
 *         description: Flags retrieved successfully
 *       400:
 *         description: Invalid query parameters or eventId
 *       401:
 *         description: Authentication required
 *       403:
 *         description: Organizer role required
 *       404:
 *         description: Specified eventId not found or not owned by organizer
 */
router.post(
    "/flags",
    requireOrganizer,
    validateCreateFlag,
    attendeeController.flagAttendee
);

router.get(
    "/flags",
    requireOrganizer,
    validateQueryObjectId("eventId"),
    validateFlagsQuery,
    attendeeController.listOrganizerFlags
);

module.exports = router;
