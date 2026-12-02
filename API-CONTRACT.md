
# Event Ticketing Platform API Contract

**Status:** Source-aligned implementation snapshot  
**Base URL:** `http://localhost:5000`  
**API prefix:** `/api`

This document describes routes and data structures present in the current backend source. A Mongoose model or controller does not by itself mean an API endpoint is available.

## 1. Runtime status

The backend entry point is `server.js`. It loads environment variables, requires `JWT_SECRET`, connects to MongoDB using `MONGO_URI`, and then starts the Express app.

The current app cannot load because `app.js` imports `shared/utils/AppError.js`, which is not present. Auth-related modules also import missing utility modules, including `asyncHandler.js`. Resolve these missing imports before treating any route as runnable.

The app installs Helmet, CORS, and JSON parsing with a 1 MB request-body limit. CORS allows the origins in `CLIENT_ORIGINS`, defaulting to `http://localhost:5173` and `http://localhost:5174`. Requests without an Origin header are allowed.

## 2. Routes declared in the app

| Method | Path | Source status |
|---      |---|---                                   |
| `GET` | `/api/health` | Declared in `app.js`; returns a health response if the app can start.  |
| `GET` | `/api-docs` | Swagger UI is mounted here; this is outside the `/api` prefix. |
| Any unmatched request | Any path | Intended to return a `404` error. |

### Health check

**GET** `/api/health`

Response:

```json
{
  "success": true,
  "message": "API is working"
}

This handler does not check MongoDB connectivity; it only responds from the Express app.

3. Authentication source status

Authentication services, a controller, middleware, and a route file exist, but the current route wiring does not expose a working authentication API:

• authRoutes.js declares only POST /register, with a placeholder handler that sends no response.
• app.js registers the not-found and error handlers before mounting /api/auth. The auth route mount therefore comes too late to receive requests.
• The auth controller’s register, login, and me functions are not connected to routes.
• No active login or current-user routes are declared.

Accordingly, the paths below are not currently usable API endpoints:

┌────────┬────────────────────┬───────────────────────────────────────────────────────────────────────────────┐
│ Method │ Path               │ Current status                                                                │
├────────┼────────────────────┼───────────────────────────────────────────────────────────────────────────────┤
│ POST   │ /api/auth/register │ Declared by a placeholder route, but unreachable and has no response handler. │
├────────┼────────────────────┼───────────────────────────────────────────────────────────────────────────────┤
│ POST   │ /api/auth/login    │ Controller exists; no route is declared.                                      │
├────────┼────────────────────┼───────────────────────────────────────────────────────────────────────────────┤
│ GET    │ /api/auth/me       │ Controller exists; no route is declared.                                      │
└────────┴────────────────────┴───────────────────────────────────────────────────────────────────────────────┘

Auth controller behavior (not an active endpoint contract)

The controller code currently produces these response shapes if it is wired and its dependencies are available:

• Registration: HTTP 201, { "success": true, "data": { "user": ... } }
• Login: HTTP 200, { "success": true, "data": { "token": "...", "user": ... } }
• Current user: HTTP 200, { "success": true, "data": { "user": ... } }

The public-user object uses id, name, email, and role—not _id. Registration forces the role to attendee, regardless of a submitted role. Passwords are hashed before storage. Login tokens use HS256 and expire according to JWT_EXPIRES_IN, defaulting to seven days.

The auth middleware expects Authorization: Bearer <token>, verifies the token, loads the user from MongoDB, and assigns the user to req.user. It is not currently mounted on any API route.

4. Error response behavior

The configured error middleware returns this shape:

{
  "success": false,
  "message": "Error description",
  "code": "ERROR_CODE"
}

The middleware maps these error types:

┌───────────────────────────┬────────┬──────────────────┐
│ Condition                 │ Status │ Code             │
├───────────────────────────┼────────┼──────────────────┤
│ CORS origin rejected      │    403 │ CORS_FORBIDDEN   │
├───────────────────────────┼────────┼──────────────────┤
│ Unmatched route           │    404 │ NOT_FOUND        │
├───────────────────────────┼────────┼──────────────────┤
│ Mongoose validation error │    400 │ VALIDATION_ERROR │
├───────────────────────────┼────────┼──────────────────┤
│ Invalid MongoDB ObjectId  │    400 │ INVALID_ID       │
├───────────────────────────┼────────┼──────────────────┤
│ Duplicate MongoDB key     │    409 │ DUPLICATE        │
├───────────────────────────┼────────┼──────────────────┤
│ Missing auth token        │    401 │ NO_TOKEN         │
├───────────────────────────┼────────┼──────────────────┤
│ Expired JWT               │    401 │ TOKEN_EXPIRED    │
├───────────────────────────┼────────┼──────────────────┤
│ Invalid JWT               │    401 │ TOKEN_INVALID    │
├───────────────────────────┼────────┼──────────────────┤
│ Malformed JSON            │    400 │ INVALID_JSON     │
├───────────────────────────┼────────┼──────────────────┤
│ Other unexpected error    │    500 │ INTERNAL_ERROR   │
└───────────────────────────┴────────┴──────────────────┘

These mappings describe the middleware source; missing utility imports currently prevent the app from starting.

5. Data models present

The following are persistence schemas, not evidence that corresponding HTTP endpoints are implemented.

User

shared/models/users.js

• name: required string
• email: required, unique, lowercase, trimmed string
• password: required string, excluded from normal query results by default
• role: attendee or organizer; defaults to attendee
• Mongoose timestamps enabled

Event

shared/models/events.js

• title, category, date, venue, and organizer: required
• description and imageUrl: default to an empty string
• organizer: reference to User
• status: active, cancelled, or completed; defaults to active
• ticketTypes: embedded subdocuments with name, price, quantity, and sold
• Ticket prices and quantities cannot be negative; sold cannot exceed quantity
• At least one ticket type is required

Booking

shared/models/bookings.js

• References to user and event
• items: ticket type, quantity, and price
• totalPrice: required and non-negative
• status: pending, confirmed, or cancelled; defaults to pending
• Mongoose timestamps enabled

Ticket

shared/models/tickets.js

• References to booking, event, and user
• ticketType and unique qrCode
• status: valid, used, or cancelled; defaults to valid

Review

shared/models/reviews.js

• References to event and user
• rating: required, from 1 to 5
• Optional comment, maximum 1,000 characters
• Unique index on { event, user }

Flag

shared/models/flags.js

• References to flaggedBy, flaggedUser, and event
• type: misrepresented_event, inappropriate_content, fraud, spam, or other
• Required, trimmed reason
• Mongoose timestamps enabled
• No moderation status field is defined

6. Other API areas

The backend tree contains attendee and organizer route, controller, service, and validator files for events, bookings, tickets, and organizer/attendee management. The current source does not declare working routes in those areas. Review and flag schemas exist, but no corresponding routes are mounted.

Therefore, the following paths from the previous contract are not part of the current API: /api/users, /api/events, /api/bookings, /api/tickets, /api/flags, and event review routes.

7. Backend folder structure

event-ticketing-platform/backend/
├── app.js
├── server.js
├── package.json
├── package-lock.json
├── attendee/
│   ├── controllers/
│   │   ├── bookingController.js
│   │   ├── eventController.js
│   │   └── ticketController.js
│   ├── routes/
│   │   ├── bookingRoutes.js
│   │   ├── eventRoutes.js
│   │   └── ticketRoutes.js
│   ├── services/
│   │   ├── bookingService.js
│   │   ├── eventService.js
│   │   └── ticketService.js
│   └── validators/
│       └── bookingValidator.js
├── organizer/
│   ├── controllers/
│   │   ├── attendeeController.js
│   │   ├── eventController.js
│   │   ├── organizerController.js
│   │   └── ticketController.js
│   ├── routes/
│   │   ├── attendeeRoutes.js
│   │   ├── eventRoutes.js
│   │   ├── organizerRoutes.js
│   │   └── ticketRoutes.js
│   ├── services/
│   │   ├── attendeeService.js
│   │   ├── eventService.js
│   │   ├── organizerService.js
│   │   └── ticketService.js
│   └── validators/
│       ├── eventValidator.js
│       └── ticketValidator.js
└── shared/
    ├── config/
    │   ├── database.js
    │   └── swagger.js
    ├── controllers/
    │   └── authController.js
    ├── middleware/
    │   ├── authMiddleware.js
    │   ├── errorMiddleware.js
    │   └── roleMiddleware.js
    ├── models/
    │   ├── bookings.js
    │   ├── events.js
    │   ├── flags.js
    │   ├── reviews.js
    │   ├── tickets.js
    │   └── users.js
    ├── routes/
    │   └── authRoutes.js
    ├── services/
    │   └── authService.js
    └── validators/
        └── authValidator.js

shared/utils/ is not present, although current source imports utility files from it.

8. Environment variables

• PORT: server port; defaults to 5000
• MONGO_URI: MongoDB connection string used by database.js
• JWT_SECRET: required by server.js
• JWT_EXPIRES_IN: token lifetime; defaults to 7d
• CLIENT_ORIGINS: comma-separated allowed browser origins
• NODE_ENV: controls whether unexpected 500 errors expose their original message

9. Implementation boundary

This contract intentionally documents only the current route declarations, controller behavior that exists in source, and model schemas. It does not specify booking, ticketing, reviews, flags, profile management, or organizer operations as API behavior until corresponding routes and handlers are wired and the backend can start.