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

router.post("/", requireOrganizer, validateCreateEvent, createEvent);
router.get("/", requireOrganizer, validateListEvents, listEvents);
router.get("/:eventId", requireOrganizer, validateObjectId("eventId"), getEvent);
router.patch("/:eventId", requireOrganizer, validateObjectId("eventId"), validateUpdateEvent, updateEvent);
router.patch("/:eventId/cancel", requireOrganizer, validateObjectId("eventId"), cancelEvent);

module.exports = router;
