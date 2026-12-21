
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

// Check in an attendee using their QR code
router.post(
    "/tickets/check-in",
    requireAuth,
    roleMiddleware("organizer"),
    validateTicketCheckIn,
    ticketController.checkIn
);

module.exports = router;
