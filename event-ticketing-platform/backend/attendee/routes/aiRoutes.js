
const express = require("express");
const router = express.Router();

const aiController = require("../controllers/aiController");

/**
 * @swagger
 * tags:
 *   name: AI Assistant
 *   description: FOMO AI event discovery assistant
 */

/**
 * @swagger
 * /ai/ask:
 *   post:
 *     summary: Ask FOMO AI about upcoming events
 *     description: >
 *       Allows attendees and guests to ask natural-language
 *       questions about upcoming events. The assistant uses
 *       actual event information from MongoDB.
 *     tags: [AI Assistant]
 *
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - message
 *             properties:
 *               message:
 *                 type: string
 *                 maxLength: 1200
 *                 example: "Find me music events in Cairo under 500 EGP"
 *
 *               eventId:
 *                 type: string
 *                 description: Optional Event ObjectId (used to summarize attendee reviews for that specific event)
 *                 example: "65f1a2b3c4d5e6f7a8b9c0d3"
 *
 *               history:
 *                 type: array
 *                 description: Previous conversation messages
 *                 items:
 *                   type: object
 *                   properties:
 *                     role:
 *                       type: string
 *                       enum: [user, assistant]
 *                     content:
 *                       type: string
 *
 *     responses:
 *       200:
 *         description: AI response generated successfully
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
 *                     reply:
 *                       type: string
 *                       example: "I found some music events matching your budget."
 *                     events:
 *                       type: array
 *                       items:
 *                         $ref: '#/components/schemas/Event'
 *
 *       400:
 *         description: Invalid message or conversation history
 *
 *       502:
 *         description: AI provider error
 *
 *       503:
 *         description: AI service unavailable or rate limit reached
 *
 *       504:
 *         description: AI request timed out
 */

// Ask the FOMO AI assistant
router.post("/ask", aiController.askAssistant);

module.exports = router;
