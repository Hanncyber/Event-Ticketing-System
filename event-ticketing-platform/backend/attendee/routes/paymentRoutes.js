const express = require("express");
const router = express.Router();

const paymentController = require("../controllers/paymentController");
const requireAuth = require("../../shared/middleware/authMiddleware");
const roleMiddleware = require("../../shared/middleware/roleMiddleware");
const validateObjectId = require("../../shared/middleware/validateObjectId");

/**
 * @swagger
 * tags:
 *   name: Payments
 *   description: Paymob test-mode checkout and payment status
 */

/**
 * @swagger
 * /payments/paymob/intention:
 *   post:
 *     summary: Create a pending booking and Paymob checkout intention
 *     tags: [Payments]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [eventId, items, phoneNumber]
 *             properties:
 *               eventId: { type: string }
 *               phoneNumber: { type: string, example: "+201001234567" }
 *               items:
 *                 type: array
 *                 items:
 *                   type: object
 *                   required: [ticketType, quantity]
 *                   properties:
 *                     ticketType: { type: string, example: "Standard" }
 *                     quantity: { type: integer, minimum: 1, example: 1 }
 *     responses:
 *       201:
 *         description: Paymob checkout intention created
 *       400:
 *         description: Invalid request
 *       401:
 *         description: Authentication required
 *       502:
 *         description: Paymob intention could not be created
 */
router.post(
    "/paymob/intention",
    requireAuth,
    roleMiddleware("attendee"),
    paymentController.createPaymobIntent
);

/**
 * @swagger
 * /payments/paymob/webhook:
 *   post:
 *     summary: Paymob transaction-processed callback (HMAC verified)
 *     tags: [Payments]
 *     description: Public server-to-server callback. Payment state is changed only after callback HMAC and amount checks pass.
 *     responses:
 *       200: { description: Callback received }
 *       401: { description: Invalid callback HMAC }
 */
router.post("/paymob/webhook", paymentController.paymobWebhook);

/**
 * @swagger
 * /payments/{bookingId}/status:
 *   get:
 *     summary: Get the current Paymob payment status for the attendee's booking
 *     tags: [Payments]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: bookingId
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200: { description: Payment status retrieved }
 *       401: { description: Authentication required }
 *       404: { description: Payment not found }
 */
router.get(
    "/:bookingId/status",
    requireAuth,
    roleMiddleware("attendee"),
    validateObjectId("bookingId"),
    paymentController.getPaymentStatus
);

module.exports = router;
