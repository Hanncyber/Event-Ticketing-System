# Event Ticketing System — API Contract

- **Base URL:** `http://localhost:5050` | **Prefix:** `/api` | **Swagger UI:** `http://localhost:5050/api-docs`
- **Frontends (CORS):** `http://localhost:5173` (Organizer), `http://localhost:5174` (Attendee)
- **Status tags:** `Implemented` = wired & verified in backend | `Planned` = contracted from models/requirements, not yet wired (`404`)

---

## 1. Response & Error Format

**Success:** `{ "success": true, "data": { ... } }` *(except `GET /api/health`: `{ "success": true, "message": "API is working" }`)*

**Error:**
```json
{ "success": false, "message": "Description", "code": "ERROR_CODE" }
```
*(Validation errors also include `"errors": [{ "field": "email", "message": "..." }]` with `"code": "VALIDATION_ERROR"`.)*

| Code | HTTP | Meaning |
|---|---|---|
| `VALIDATION_ERROR` / `INVALID_ID` / `INVALID_JSON` | `400` | Bad input, invalid ObjectId, or malformed JSON |
| `NO_TOKEN` / `TOKEN_INVALID` / `TOKEN_EXPIRED` / `TOKEN_NOT_ACTIVE` / `USER_NOT_FOUND` | `401` | Missing, invalid, inactive, or expired `Authorization: Bearer <token>` |
| `FORBIDDEN` / `CORS_FORBIDDEN` | `403` | Role not allowed or blocked origin |
| `NOT_FOUND` | `404` | Route or resource not found |
| `DUPLICATE` / `EMAIL_EXISTS` | `409` | Unique constraint conflict |
| `PAYLOAD_TOO_LARGE` | `413` | Request body exceeds size limit (`1mb`) |
| `INTERNAL_ERROR` | `500` | Unexpected server error |

---

## 2. Models Overview (Source of Truth: `shared/models/`)

- **User (`users.js`):** `name`, `email` (unique, lowercase), `password` (`select: false`), `role` (`attendee` | `organizer`, default `attendee`), `timestamps`
- **Event (`events.js`):** `title`, `description`, `category`, `date`, `venue`, `imageUrl`, `organizer` (`User`), `status` (`active` | `cancelled` | `completed`), **`ticketTypes[]` embedded** (`_id`, `name` unique per event, `price >= 0`, `quantity >= 0`, `sold <= quantity`), indexes `{ status, category, date }`, `{ organizer }`, text `{ title, description, venue }`, `timestamps`
- **Booking (`bookings.js`):** `user`, `event`, `items[]` (non-empty: `ticketTypeId`, `ticketType`, `quantity >= 1`, `price >= 0`), `totalPrice`, `status` (`pending` | `confirmed` | `cancelled`, default `confirmed`), indexes `{ user, createdAt }`, `{ event, status }`, `timestamps`
- **Ticket (`tickets.js`):** `booking`, `event`, `user`, `ticketTypeId`, `ticketType`, `qrCode` (unique), `status` (`valid` | `used` | `cancelled`), `checkedInAt`, indexes `{ event, status }`, `{ user }`, `{ booking }`, `timestamps`
- **Review (`reviews.js`):** `event`, `user`, `rating` (`1..5`), `comment` (max `1000`), unique index `{ event, user }`, `timestamps`
- **Flag (`flags.js`):** `flaggedBy`, `flaggedUser` (cannot equal `flaggedBy`), `event`, `type` (`no_show` | `cancelled_without_notice` | `misrepresented_event` | `inappropriate_content` | `fraud` | `spam` | `other`), `reason`, unique index `{ flaggedBy, flaggedUser, event }`, indexes `{ flaggedUser }`, `{ event }`, `timestamps` *(no moderation status fields)*

---

## 3. Endpoints Summary

| Area | Method & URL | Access | Status |
|---|---|---|---|
| Health | `GET /api/health` | Public | Implemented |
| Auth | `POST /api/auth/register` | Public | Implemented |
| Auth | `POST /api/auth/login` | Public | Implemented |
| Auth | `GET /api/auth/me` | Authenticated | Implemented |
| Events | `GET /api/events` | Public | Implemented |
| Events | `GET /api/events/:eventId` | Public | Implemented |
| Events | `POST /api/organizer/events` | Organizer | Planned |
| Events | `GET /api/organizer/events` | Organizer | Planned |
| Events | `PATCH /api/organizer/events/:eventId` | Organizer (owner) | Planned |
| Events | `PATCH /api/organizer/events/:eventId/cancel` | Organizer (owner) | Planned |
| Bookings | `POST /api/bookings` | Attendee | Planned |
| Bookings | `GET /api/bookings/me` | Attendee | Planned |
| Bookings | `GET /api/bookings/:bookingId` | Owner / Event Organizer | Planned |
| Bookings | `PATCH /api/bookings/:bookingId/cancel` | Attendee (owner) | Planned |
| Bookings | `GET /api/organizer/events/:eventId/bookings` | Organizer (owner) | Planned |
| Tickets | `GET /api/tickets/me` | Attendee | Implemented |
| Tickets | `GET /api/tickets/:ticketId` | Owner / Event Organizer | Implemented |
| Tickets | `POST /api/organizer/tickets/check-in` | Organizer (owner) | Planned |
| Reviews | `POST /api/events/:eventId/reviews` | Attendee | Implemented |
| Reviews | `GET /api/events/:eventId/reviews` | Public | Implemented |
| Flags | `POST /api/flags` | Authenticated | Implemented |
| Flags | `GET /api/flags/me` | Authenticated | Implemented |
| Flags | `GET /api/organizer/flags` | Organizer | Planned |

---

## 4. Health & Authentication `[Implemented]`

### `GET http://localhost:5050/api/health`
- **Purpose / Access:** Server health check (`Public`). No params/body.
- **200 Response:** `{ "success": true, "message": "API is working" }`
- **Errors:** `403 CORS_FORBIDDEN`. **Model:** None. Does not check MongoDB.

### `POST http://localhost:5050/api/auth/register`
- **Purpose / Access:** Register an `attendee` or `organizer` (`Public`).
- **Body:** `{ "name": "Salma", "email": "salma@example.com", "password": "password123", "role": "attendee" }` (`role` optional, defaults to `"attendee"`).
- **201 Response:** `{ "success": true, "data": { "user": { "id": "...", "name": "Salma", "email": "salma@example.com", "role": "attendee" } } }`
- **Errors:** `400 VALIDATION_ERROR`, `409 EMAIL_EXISTS`. **Model:** `User`.
- **Rules:** Email trimmed/lowercased; password min 8 chars, hashed with bcrypt (`10` rounds); `role` restricted to `"attendee" | "organizer"`.

### `POST http://localhost:5050/api/auth/login`
- **Purpose / Access:** Authenticate and receive JWT (`Public`).
- **Body:** `{ "email": "salma@example.com", "password": "password123" }`
- **200 Response:** `{ "success": true, "data": { "token": "eyJ...", "user": { "id": "...", "name": "Salma", "email": "salma@example.com", "role": "attendee" } } }`
- **Errors:** `400 VALIDATION_ERROR`, `401 INVALID_CREDENTIALS`. **Model:** `User`.
- **Rules:** HS256 JWT (`{ id, role }`), expires in `JWT_EXPIRES_IN` (`7d`). Same `401` message for bad email or password.

### `GET http://localhost:5050/api/auth/me`
- **Purpose / Access:** Current user profile (`Authenticated`). Header: `Authorization: Bearer <token>`.
- **200 Response:** `{ "success": true, "data": { "user": { "id": "...", "name": "Salma", "email": "salma@example.com", "role": "attendee" } } }`
- **Errors:** `401 NO_TOKEN | TOKEN_INVALID | TOKEN_EXPIRED | USER_NOT_FOUND`. **Model:** `User`.

---

## 5. Events & Embedded Ticket Types `[Planned]`

*Ticket types live inside `Event.ticketTypes` — no separate `TicketType` model.*

### `GET http://localhost:5050/api/events`
- **Purpose / Access:** Browse active public events (`Public`). Query: `category`, `search`, `page`, `limit`.
- **200 Response:** `{ "success": true, "data": { "events": [{ "_id": "...", "title": "Tech Summit", "category": "Tech", "date": "2026-12-20T18:00:00.000Z", "venue": "Cairo Hall", "status": "active", "organizer": { "_id": "...", "name": "Org" }, "ticketTypes": [{ "_id": "...", "name": "VIP", "price": 500, "quantity": 50, "sold": 10 }] }], "pagination": { "page": 1, "limit": 12, "total": 1, "totalPages": 1 } } }`
- **Errors:** `400 VALIDATION_ERROR`. **Models:** `Event`, `User`. **Rules:** Returns `status: "active"` events only.

### `GET http://localhost:5050/api/events/:eventId`
- **Purpose / Access:** Get one event with embedded ticket types (`Public`). Path: `eventId`.
- **200 Response:** `{ "success": true, "data": { "event": { "_id": "...", "title": "Tech Summit", "description": "...", "category": "Tech", "date": "...", "venue": "Cairo Hall", "imageUrl": "", "status": "active", "ticketTypes": [{ "_id": "...", "name": "VIP", "price": 500, "quantity": 50, "sold": 10 }] } } }`
- **Errors:** `400 INVALID_ID`, `404 NOT_FOUND`. **Model:** `Event`.

### `POST http://localhost:5050/api/organizer/events`
- **Purpose / Access:** Create event with embedded ticket types (`Organizer`). Header: `Bearer <token>`.
- **Body:** `{ "title": "Tech Summit", "description": "Annual conf", "category": "Tech", "date": "2026-12-20T18:00:00.000Z", "venue": "Cairo Hall", "imageUrl": "", "ticketTypes": [{ "name": "VIP", "price": 500, "quantity": 50 }] }`
- **201 Response:** `{ "success": true, "data": { "event": { "_id": "...", "title": "Tech Summit", "organizer": "...", "status": "active", "ticketTypes": [{ "_id": "...", "name": "VIP", "price": 500, "quantity": 50, "sold": 0 }] } } }`
- **Errors:** `400 VALIDATION_ERROR`, `401 NO_TOKEN`, `403 FORBIDDEN`. **Model:** `Event`.
- **Rules:** Uses `validateCreateEvent`; `organizer` comes from `req.user._id`; client cannot pass `sold`; ticket type names within an event should be unique.

### `GET http://localhost:5050/api/organizer/events`
- **Purpose / Access:** List organizer's own events (`Organizer`). Query: `status`.
- **200 Response:** `{ "success": true, "data": { "events": [ ... ] } }`
- **Errors:** `401 NO_TOKEN`, `403 FORBIDDEN`. **Model:** `Event`. **Rules:** Filtered by `{ organizer: req.user._id }`.

### `PATCH http://localhost:5050/api/organizer/events/:eventId`
- **Purpose / Access:** Update own event fields or `ticketTypes` (`Organizer`, owner). Path: `eventId`.
- **Body:** `{ "venue": "New Arena", "ticketTypes": [{ "name": "VIP", "price": 550, "quantity": 60 }] }`
- **200 Response:** `{ "success": true, "data": { "event": { ... } } }`
- **Errors:** `400 VALIDATION_ERROR | INVALID_ID`, `401 NO_TOKEN`, `403 FORBIDDEN`, `404 NOT_FOUND`, `409 EVENT_NOT_ACTIVE`. **Model:** `Event`.
- **Rules:** Uses `validateUpdateEvent` (blocks `status` and `sold`). Service must preserve existing `sold` counts and reject `quantity < sold`.

### `PATCH http://localhost:5050/api/organizer/events/:eventId/cancel`
- **Purpose / Access:** Cancel own event (`Organizer`, owner). Path: `eventId`. No body.
- **200 Response:** `{ "success": true, "data": { "event": { "_id": "...", "status": "cancelled" } } }`
- **Errors:** `400 INVALID_ID`, `401 NO_TOKEN`, `403 FORBIDDEN`, `404 NOT_FOUND`. **Models:** `Event`, `Booking`, `Ticket`.
- **Rules:** Sets `Event.status = "cancelled"` and cancels related active bookings/valid tickets.

---

## 6. Bookings `[Planned]`

### `POST http://localhost:5050/api/bookings`
- **Purpose / Access:** Book tickets for an active event (`Attendee`).
- **Body:** `{ "eventId": "...", "items": [{ "ticketType": "VIP", "quantity": 2 }] }`
- **201 Response:** `{ "success": true, "data": { "booking": { "_id": "...", "items": [{ "ticketType": "VIP", "quantity": 2, "price": 500 }], "totalPrice": 1000, "status": "confirmed" }, "tickets": [{ "_id": "...", "ticketType": "VIP", "qrCode": "TKT-...", "status": "valid" }] } }`
- **Errors:** `400 VALIDATION_ERROR | INVALID_ID`, `401 NO_TOKEN`, `403 FORBIDDEN`, `404 NOT_FOUND`, `409 INSUFFICIENT_TICKETS | EVENT_NOT_ACTIVE`. **Models:** `Booking`, `Event`, `Ticket`.
- **Rules:** Server looks up unit `price` from `Event.ticketTypes`, computes `totalPrice`, atomically increments `sold` (`sold + qty <= quantity`), and generates 1 `Ticket` per unit quantity with a unique `qrCode`.

### `GET http://localhost:5050/api/bookings/me`
- **Purpose / Access:** View my bookings (`Attendee`). Query: `status`.
- **200 Response:** `{ "success": true, "data": { "bookings": [ ... ] } }`
- **Errors:** `401 NO_TOKEN`, `403 FORBIDDEN`. **Models:** `Booking`, `Event`. **Rules:** Scoped to `{ user: req.user._id }`.

### `GET http://localhost:5050/api/bookings/:bookingId`
- **Purpose / Access:** View booking details + tickets (`Authenticated`: booking owner or event organizer). Path: `bookingId`.
- **200 Response:** `{ "success": true, "data": { "booking": { ... }, "tickets": [ ... ] } }`
- **Errors:** `400 INVALID_ID`, `401 NO_TOKEN`, `403 FORBIDDEN`, `404 NOT_FOUND`. **Models:** `Booking`, `Event`, `Ticket`.

### `PATCH http://localhost:5050/api/bookings/:bookingId/cancel`
- **Purpose / Access:** Cancel my booking (`Attendee`, owner). Path: `bookingId`. No body.
- **200 Response:** `{ "success": true, "data": { "booking": { "_id": "...", "status": "cancelled" } } }`
- **Errors:** `400 INVALID_ID`, `401 NO_TOKEN`, `403 FORBIDDEN`, `404 NOT_FOUND`, `409 ALREADY_CANCELLED | TICKET_ALREADY_USED`. **Models:** `Booking`, `Event`, `Ticket`.
- **Rules:** Blocks cancel if any ticket is `"used"`; marks booking & tickets `"cancelled"` and decrements `Event.ticketTypes[].sold`.

### `GET http://localhost:5050/api/organizer/events/:eventId/bookings`
- **Purpose / Access:** View all bookings for an organizer's event (`Organizer`, owner). Path: `eventId`.
- **200 Response:** `{ "success": true, "data": { "bookings": [ ... ] } }`
- **Errors:** `400 INVALID_ID`, `401 NO_TOKEN`, `403 FORBIDDEN`, `404 NOT_FOUND`. **Models:** `Booking`, `Event`, `User`.

---

## 7. Tickets & Check-In `[Planned]`

### `GET http://localhost:5050/api/tickets/me`
- **Purpose / Access:** View my tickets & QR codes (`Attendee`). Query: `eventId`, `bookingId`, `status`.
- **200 Response:** `{ "success": true, "data": { "tickets": [{ "_id": "...", "event": { "_id": "...", "title": "..." }, "ticketType": "VIP", "qrCode": "TKT-...", "status": "valid" }] } }`
- **Errors:** `400 INVALID_ID`, `401 NO_TOKEN`, `403 FORBIDDEN`. **Models:** `Ticket`, `Event`.

### `GET http://localhost:5050/api/tickets/:ticketId`
- **Purpose / Access:** View one ticket (`Authenticated`: ticket owner or event organizer). Path: `ticketId`.
- **200 Response:** `{ "success": true, "data": { "ticket": { "_id": "...", "booking": "...", "event": { ... }, "user": { "_id": "...", "name": "Salma" }, "ticketType": "VIP", "qrCode": "TKT-...", "status": "valid" } } }`
- **Errors:** `400 INVALID_ID`, `401 NO_TOKEN`, `403 FORBIDDEN`, `404 NOT_FOUND`. **Models:** `Ticket`, `Event`.

### `POST http://localhost:5050/api/organizer/tickets/check-in`
- **Purpose / Access:** Validate QR code and check in attendee (`Organizer`, event owner).
- **Body:** `{ "qrCode": "TKT-...", "eventId": "..." }`
- **200 Response:** `{ "success": true, "data": { "message": "Ticket checked in", "ticket": { "_id": "...", "ticketType": "VIP", "qrCode": "TKT-...", "status": "used" } } }`
- **Errors:** `400 VALIDATION_ERROR`, `401 NO_TOKEN`, `403 FORBIDDEN`, `404 NOT_FOUND`, `409 TICKET_ALREADY_USED | TICKET_CANCELLED | EVENT_NOT_ACTIVE`. **Models:** `Ticket`, `Event`.
- **Rules:** Atomic `findOneAndUpdate({ qrCode, status: "valid" }, { status: "used" })` prevents duplicate check-ins.

---

## 8. Reviews `[Planned]`

### `POST http://localhost:5050/api/events/:eventId/reviews`
- **Purpose / Access:** Submit an event review (`Attendee`). Path: `eventId`.
- **Body:** `{ "rating": 5, "comment": "Great event!" }` (`comment` optional, max 1000 chars).
- **201 Response:** `{ "success": true, "data": { "review": { "_id": "...", "event": "...", "user": "...", "rating": 5, "comment": "Great event!" } } }`
- **Errors:** `400 VALIDATION_ERROR | INVALID_ID`, `401 NO_TOKEN`, `403 FORBIDDEN`, `404 NOT_FOUND`, `409 DUPLICATE | EVENT_NOT_PASSED | EVENT_CANCELLED`. **Models:** `Review`, `Event`, `Booking`.
- **Rules:** `rating` must be integer `1..5`; attendee must have a `confirmed` booking for the event; allowed only after `event.date` has passed (and not for cancelled events); one review per user per event (`{ event, user }` unique index).

### `GET http://localhost:5050/api/events/:eventId/reviews`
- **Purpose / Access:** View reviews and average rating for an event (`Public`). Path: `eventId`.
- **200 Response:** `{ "success": true, "data": { "summary": { "averageRating": 5, "totalReviews": 1 }, "reviews": [{ "_id": "...", "user": { "_id": "...", "name": "Salma" }, "rating": 5, "comment": "Great event!" }] } }`
- **Errors:** `400 INVALID_ID`, `404 NOT_FOUND`. **Model:** `Review`.

---

## 9. Flags `[Planned]`

### `POST http://localhost:5050/api/flags` `[Implemented]`
- **Purpose / Access:** Report an organizer or attendee for an event (`Authenticated`).
- **Body:** `{ "eventId": "...", "flaggedUserId": "...", "type": "misrepresented_event", "reason": "Misleading listing" }`
- **201 Response:** `{ "success": true, "data": { "flag": { "_id": "...", "flaggedBy": "...", "flaggedUser": "...", "event": "...", "type": "misrepresented_event", "reason": "Misleading listing" } } }`
- **Errors:** `400 VALIDATION_ERROR`, `401 NO_TOKEN`, `403 FORBIDDEN`, `404 NOT_FOUND`, `409 DUPLICATE`. **Models:** `Flag`, `Event`, `User`, `Booking`.
- **Rules:** `type` enum: `no_show | cancelled_without_notice | misrepresented_event | inappropriate_content | fraud | spam | other`. `flaggedBy` from `req.user._id`; self-flagging blocked; unique `{ flaggedBy, flaggedUser, event }`. Attendees can only flag the event's organizer (not `no_show`); organizers can only flag attendees with a booking for their own event.

### `GET http://localhost:5050/api/flags/me` `[Implemented]`
- **Purpose / Access:** View flags submitted by the logged-in user (`Authenticated`). Query: `eventId` (optional).
- **200 Response:** `{ "success": true, "data": { "flags": [ ... ] } }`
- **Errors:** `400 INVALID_ID`, `401 NO_TOKEN`. **Models:** `Flag`, `Event`, `User`.

### `GET http://localhost:5050/api/organizer/flags`
- **Purpose / Access:** View flags for organizer's events (`Organizer`). Query: `eventId` (optional).
- **200 Response:** `{ "success": true, "data": { "flags": [ ... ] } }`
- **Errors:** `400 INVALID_ID`, `401 NO_TOKEN`, `403 FORBIDDEN`, `404 NOT_FOUND`. **Models:** `Flag`, `Event`.

---

## 10. Implementation Checklist & Order

1. **Implemented & working:** `app.js`, `server.js`, `database.js`, `swagger.js`, `AppError.js`, `asyncHandler.js`, `errorMiddleware.js`, `authMiddleware.js`, `GET /api/health`, `GET /api-docs`, `POST /api/auth/register` (supports `attendee` & `organizer`), `POST /api/auth/login`, `GET /api/auth/me`, all 6 Mongoose models.
2. **Exists in source, not connected yet:** `shared/middleware/roleMiddleware.js`, `organizer/validators/eventValidator.js`.
3. **Still needs implementation:** Organizer events (`organizer/routes/eventRoutes.js`, controller, service) -> Public events (`attendee/routes/eventRoutes.js`) -> Bookings & Ticket generation -> QR Check-in -> Reviews & Flags -> Frontend integration.
4. **Needs team approval:** Review eligibility (any attendee vs confirmed booking only) and whether comments should stay inside `Review` or be a separate model.
