const express = require("express");
const router = express.Router();

// Import authentication controller
const authController = require("../controllers/authController");

// Import authentication validators
const {
    validateRegister,
    validateLogin
} = require("../validators/authValidator");

// Import authentication middleware
const requireAuth = require("../middleware/authMiddleware");


/**
 * @swagger
 * tags:
 *   name: Authentication
 *   description: User authentication and account management
 */


/**
 * @swagger
 * /auth/register:
 *   post:
 *     summary: Register a new attendee
 *     summary: Register a new attendee
 *     tags: [Authentication]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - name
 *               - email
 *               - password
 *             properties:
 *               name:
 *                 type: string
 *                 example: Salma
 *               email:
 *                 type: string
 *                 example: salma@example.com
 *               password:
 *                 type: string
 *                 example: password123
 *     responses:
 *       201:
 *         description: User registered successfully
 *       400:
 *         description: Validation failed
 *       409:
 *         description: Email already exists
 */
router.post(
    "/register",
    validateRegister,
    authController.register
);


/**
 * @swagger
 * /auth/login:
 *   post:
 *     summary: Login to an existing account
 *     tags: [Authentication]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - email
 *               - password
 *             properties:
 *               email:
 *                 type: string
 *                 example: salma@example.com
 *               password:
 *                 type: string
 *                 example: password123
 *     responses:
 *       200:
 *         description: Login successful
 *       400:
 *         description: Invalid request data
 *       401:
 *         description: Invalid credentials
 */
router.post(
    "/login",
    validateLogin,
    authController.login
);


/**
 * @swagger
 * /auth/me:
 *   get:
 *     summary: Get the currently authenticated user
 *     tags: [Authentication]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Authenticated user retrieved successfully
 *       401:
 *         description: Authentication required or invalid token
 */
router.get(
    "/me",
    requireAuth,
    authController.me
);


module.exports = router;