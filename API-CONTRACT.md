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

- **User (`users.js`):** `name`, `email` (lowercase), `password` (`select: false`), `role` (`attendee` | `organizer`, default `attendee`), compound unique index `{ email, role }`, `timestamps`
- **Event (`events.js`):** `title`, `description`, `category`, `date`, `venue`, `imageUrl`, `organizer` (`User`), `status` (`active` | `cancelled` | `completed`), **`ticketTypes[]` embedded** (`_id`, `name` unique per event, `price >= 0`, `quantity >= 0`, `sold <= quantity`), indexes `{ status, category, date }`, `{ organizer }`, text `{ title, description, venue }`, `timestamps`
- **Booking (`bookings.js`):** `user`, `event`, `items[]` (non-empty: `ticketTypeId`, `ticketType`, `quantity >= 1`, `price >= 0`), `totalPrice`, `status` (`pending` | `confirmed` | `cancelled`, default `confirmed`), indexes `{ user, createdAt }`, `{ event, status }`, `timestamps`
- **Ticket (`tickets.js`):** `booking`, `event`, `user`, `ticketTypeId`, `ticketType`, `qrCode` (unique), `status` (`valid` | `used` | `cancelled`), `checkedInAt`, indexes `{ event, status }`, `{ user }`, `{ booking }`, `timestamps`
- **Review (`reviews.js`):** `event`, `user`, `rating` (`1..5`), `comment` (max `1000`), unique index `{ event, user }`, `timestamps`
- **Flag (`flags.js`):** `flaggedBy`, `flaggedUser` (cannot equal `flaggedBy`), `event`, `type` (`no_show` | `cancelled_without_notice` | `misrepresented_event` | `inappropriate_content` | `fraud` | `spam` | `other`), `reason`, `isRead` (default `false`), `readAt`, `actionTaken` (`none` | `removed_from_event`), `actionTakenAt`, unique index `{ flaggedBy, flaggedUser, event }`, indexes `{ flaggedUser, isRead }`, `{ event }`, `timestamps`
- **Payment (`payments.js`):** `booking` (unique), `user`, `event`, `provider` (`paymob`), `status` (`pending` | `paid` | `failed` | `expired` | `paid_late`), `amountCents`, `currency` (`EGP`), `specialReference` (unique), `paymobIntentionId`, `paymobOrderId`, `paymobTransactionId`, `expiresAt`, `paidAt`, `failureReason`, `needsManualRefund`, `timestamps`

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
| Events | `POST /api/organizer/events` | Organizer | Implemented |
| Events | `GET /api/organizer/events` | Organizer | Implemented |
| Events | `GET /api/organizer/events/:eventId` | Organizer (owner) | Implemented |
| Events | `PATCH /api/organizer/events/:eventId` | Organizer (owner) | Implemented |
| Events | `PATCH /api/organizer/events/:eventId/cancel` | Organizer (owner) | Implemented |
| Bookings | `POST /api/bookings` | Attendee | Implemented |
| Bookings | `GET /api/bookings/me` | Attendee | Implemented |
| Bookings | `GET /api/bookings/:bookingId` | Owner / Event Organizer | Implemented |
| Bookings | `PATCH /api/bookings/:bookingId/cancel` | Attendee (owner) | Implemented |
| Bookings | `GET /api/organizer/bookings` | Organizer | Implemented |
| Bookings | `GET /api/organizer/bookings/:bookingId` | Organizer (owner) | Implemented |
| Bookings | `GET /api/organizer/events/:eventId/bookings` | Organizer (owner) | Implemented |
| Attendees | `GET /api/organizer/events/:eventId/attendees` | Organizer (owner) | Implemented |
| Dashboard | `GET /api/organizer/dashboard` | Organizer | Implemented |
| Analytics | `GET /api/organizer/events/:eventId/analytics` | Organizer (owner) | Implemented |
| Tickets | `GET /api/tickets/me` | Attendee | Implemented |
| Tickets | `GET /api/tickets/:ticketId` | Owner / Event Organizer | Implemented |
| Tickets | `POST /api/organizer/tickets/check-in` | Organizer (owner) | Implemented |
| Reviews | `POST /api/events/:eventId/reviews` | Attendee | Implemented |
| Reviews | `GET /api/events/:eventId/reviews` | Public | Implemented |
| Flags | `POST /api/flags` | Authenticated | Implemented |
| Flags | `GET /api/flags/me` | Authenticated | Implemented |
| Flags | `GET /api/flags/against-me` | Authenticated | Implemented |
| Flags | `PATCH /api/flags/:flagId/read` | Flagged User | Implemented |
| Flags | `POST /api/flags/:flagId/remove-attendee` | Organizer (owner) | Implemented |
| Flags | `POST /api/organizer/flags` | Organizer (owner) | Implemented |
| Flags | `GET /api/organizer/flags` | Organizer | Implemented |
| AI | `POST /api/ai/ask` | Public | Implemented |
| Payments | `POST /api/payments/paymob/intention` | Attendee | Implemented |
| Payments | `POST /api/payments/paymob/webhook` | Public (HMAC) | Implemented |
| Payments | `GET /api/payments/:bookingId/status` | Attendee (owner) | Implemented |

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
- **Rules:** The normalized email is unique within its role. One email can have one attendee account and one organizer account. Passwords require at least 8 characters and use bcrypt with 10 rounds. The backend replaces the legacy email-only index at startup after creating the email-and-role index.

### `POST http://localhost:5050/api/auth/login`
- **Purpose / Access:** Authenticate and receive JWT (`Public`).
- **Body:** `{ "email": "salma@example.com", "password": "password123", "role": "attendee" }`
- **200 Response:** `{ "success": true, "data": { "token": "eyJ...", "user": { "id": "...", "name": "Salma", "email": "salma@example.com", "role": "attendee" } } }`
- **Errors:** `400 VALIDATION_ERROR`, `401 INVALID_CREDENTIALS`. **Model:** `User`.
- **Rules:** Send `role` to select the intended account. Older clients that omit it select the attendee account when it exists and otherwise select the organizer account. Incorrect credentials return the same `401` message. JWT expiry uses `JWT_EXPIRES_IN` (`7d` by default).

### `GET http://localhost:5050/api/auth/me`
- **Purpose / Access:** Current user profile (`Authenticated`). Header: `Authorization: Bearer <token>`.
- **200 Response:** `{ "success": true, "data": { "user": { "id": "...", "name": "Salma", "email": "salma@example.com", "role": "attendee" } } }`
- **Errors:** `401 NO_TOKEN | TOKEN_INVALID | TOKEN_EXPIRED | USER_NOT_FOUND`. **Model:** `User`.

---

## 5. Events & Embedded Ticket Types

*Ticket types live inside `Event.ticketTypes` — no separate `TicketType` model.*

### `GET http://localhost:5050/api/events`
- **Purpose / Access:** Browse public events (`Public`). Query: `status` (`active` | `completed`, default `active`), `category`, `search`, `date`, `dateFrom`, `dateTo`, `page`, `limit`.
- **200 Response:** `{ "success": true, "data": { "events": [{ "_id": "...", "title": "Tech Summit", "category": "Tech", "date": "2026-12-20T18:00:00.000Z", "venue": "Cairo Hall", "status": "active", "organizer": { "_id": "...", "name": "Org" }, "ticketTypes": [{ "_id": "...", "name": "VIP", "price": 500, "quantity": 50, "sold": 10, "remaining": 40 }] }], "pagination": { "page": 1, "limit": 12, "total": 1, "totalPages": 1 } } }`
- **Errors:** `400 VALIDATION_ERROR`. **Models:** `Event`, `User`. **Rules:** Defaults to upcoming `active` events; `status=completed` returns past/completed events.

### `GET http://localhost:5050/api/events/:eventId`
- **Purpose / Access:** Get one event with embedded ticket types (`Public`). Path: `eventId`.
- **200 Response:** `{ "success": true, "data": { "event": { "_id": "...", "title": "Tech Summit", "description": "...", "category": "Tech", "date": "...", "venue": "Cairo Hall", "imageUrl": "", "status": "active", "ticketTypes": [{ "_id": "...", "name": "VIP", "price": 500, "quantity": 50, "sold": 10 }] } } }`
- **Errors:** `400 INVALID_ID`, `404 NOT_FOUND`. **Model:** `Event`.

### `POST http://localhost:5050/api/organizer/events`
- **Access** requires an organizer's `Authorization: Bearer <token>`. The same authentication and role checks apply to all organizer event operations below.
- **Required fields** are non-empty strings `title`, `category`, and `venue`, plus `date` and a non-empty `ticketTypes` array. `description` and `imageUrl` are optional and default to empty strings. A non-empty `imageUrl` must use HTTP or HTTPS.
- **Dates** use ISO 8601 date-time strings with an explicit timezone on create and update, for example `2026-12-20T18:00:00.000Z` or `2026-12-20T20:00:00+02:00`. Responses use UTC.
- **Ticket types** require a non-empty `name`, a non-negative numeric `price`, and a non-negative integer `quantity`. Names are unique within an event after trimming and ignoring case.
- **Request example** `{ "title": "Alice's Concert", "category": "Music", "date": "2026-12-20T18:00:00.000Z", "venue": "Cairo Hall", "ticketTypes": [{ "name": "General Admission", "price": 250, "quantity": 100 }] }`
- **201 Created** returns `{ "success": true, "data": { "event": { "_id": "65f1a2b3c4d5e6f7a8b9c001", "title": "Alice's Concert", "description": "", "category": "Music", "date": "2026-12-20T18:00:00.000Z", "venue": "Cairo Hall", "imageUrl": "", "organizer": "65f1a2b3c4d5e6f7a8b9c002", "status": "active", "ticketTypes": [{ "_id": "65f1a2b3c4d5e6f7a8b9c003", "name": "General Admission", "price": 250, "quantity": 100, "sold": 0 }] } } }`
- **Server-managed fields** include the generated event and ticket type IDs, `organizer` from `req.user._id`, initial status `active`, and initial `sold: 0` for each ticket type. Clients must omit these fields on create.
- **Errors** include `400 VALIDATION_ERROR`, `401` for authentication errors, and `403 FORBIDDEN` for a non-organizer. A missing title returns `{ "success": false, "message": "Event validation failed", "code": "VALIDATION_ERROR", "errors": [{ "field": "title", "message": "title must be a non-empty string" }] }`.

### `GET http://localhost:5050/api/organizer/events`
- **Access** is scoped to `{ organizer: req.user._id }`. The optional `status` query parameter accepts `active`, `cancelled`, or `completed`. Omitting `status` returns events in all statuses.
- **200 OK** returns `{ "success": true, "data": { "events": [ ... ] } }` with the same event shape as create. The list is unpaginated and returns an empty array when no events match.
- **Errors** include `400 VALIDATION_ERROR` for an invalid status filter, `401` for authentication errors, and `403 FORBIDDEN` for a non-organizer.

### `GET http://localhost:5050/api/organizer/events/:eventId`
- **Access** is limited to the owning organizer. Look up the event by `{ _id: eventId, organizer: req.user._id }`. All event statuses are eligible.
- **200 OK** returns `{ "success": true, "data": { "event": { ... } } }` with the same event shape as create, including embedded ticket types.
- **Errors** include `400 INVALID_ID` for a malformed `eventId`, `401` for authentication errors, `403 FORBIDDEN` for a non-organizer, and `404 NOT_FOUND` for either a missing event or one owned by another organizer.

### `PATCH http://localhost:5050/api/organizer/events/:eventId`
- **Access** is limited to the owning organizer and requires an `active` event.
- **Editable fields** are `title`, `description`, `category`, `date`, `venue`, `imageUrl`, and `ticketTypes`. Supply at least one editable field. The server manages `organizer`, `status`, and `sold`.
- **Ticket type updates** use the embedded `_id` from the event response to identify an existing type. Each supplied entry includes `name`, `price`, and `quantity`. An entry without `_id` adds a new type with `sold: 0`. Omitted types stay on the event. A malformed, repeated, or unknown ticket type `_id` produces `400 VALIDATION_ERROR` on the affected entry.
- **Capacity changes** preserve the existing `sold` count. If Alice has sold 30 General Admission tickets, `quantity: 30` passes the capacity check. A value of `29` returns `400 VALIDATION_ERROR` with an entry for `ticketTypes.0.quantity` when it is the first entry.
- **Request example** `{ "ticketTypes": [{ "_id": "65f1a2b3c4d5e6f7a8b9c003", "name": "General Admission", "price": 250, "quantity": 30 }] }`
- **200 OK** returns `{ "success": true, "data": { "event": { ... } } }` with the updated event and all its ticket types.
- **Errors** include `400 VALIDATION_ERROR | INVALID_ID`, `401` for authentication errors, `403 FORBIDDEN` for a non-organizer, `404 NOT_FOUND` for a missing event or one owned by another organizer, and `409 EVENT_NOT_ACTIVE` for a cancelled or completed event.
- **Concurrent changes** are checked against the latest stored ticket counts. If the event keeps changing and the update cannot be saved after retries, the endpoint returns `409 EVENT_UPDATE_CONFLICT`.

### `PATCH http://localhost:5050/api/organizer/events/:eventId/cancel`
- **Access** is limited to the owning organizer. The request has no body.
- **Status transition** changes an `active` event to `cancelled` and cancels its `pending` or `confirmed` bookings and `valid` tickets. All changes commit in one MongoDB transaction before the response. The MongoDB deployment must support transactions.
- **200 OK** returns `{ "success": true, "data": { "event": { "_id": "65f1a2b3c4d5e6f7a8b9c001", "status": "cancelled" } } }`. Retrying a completed cancellation returns the same success response without repeating the transition.
- **Errors** include `400 INVALID_ID`, `401` for authentication errors, `403 FORBIDDEN` for a non-organizer, `404 NOT_FOUND` for a missing event or one owned by another organizer, and `409 EVENT_NOT_ACTIVE` for a `completed` event.

---

## 6. Bookings & Attendee Roster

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

### `GET http://localhost:5050/api/organizer/bookings` `[Implemented]`
- **Purpose / Access:** List bookings across all events owned by the authenticated organizer (`Organizer`). Query: `eventId`, `status` (`pending` | `confirmed` | `cancelled`), `search` (attendee name/email), `page`, `limit` (`1..100`).
- **200 Response:** `{ "success": true, "data": { "bookings": [{ "_id": "...", "user": { "_id": "...", "name": "Salma", "email": "salma@example.com" }, "event": { "_id": "...", "title": "Tech Summit", "date": "...", "venue": "Cairo Hall", "status": "active" }, "items": [ ... ], "totalPrice": 1000, "status": "confirmed" }], "pagination": { "page": 1, "limit": 12, "total": 1, "totalPages": 1 } } }`
- **Errors:** `400 INVALID_ID | VALIDATION_ERROR`, `401`, `403 FORBIDDEN`, `404 NOT_FOUND` (if `eventId` is missing or owned by another organizer). **Models:** `Booking`, `Event`, `User`.
- **Rules:** Scoped strictly to events owned by `req.user._id`. User responses include `_id`, `name`, `email` only (never `password`).

### `GET http://localhost:5050/api/organizer/bookings/:bookingId` `[Implemented]`
- **Purpose / Access:** View one booking's details and its tickets for an organizer-owned event (`Organizer`, owner). Path: `bookingId`.
- **200 Response:** `{ "success": true, "data": { "booking": { "_id": "...", "user": { "_id": "...", "name": "Salma", "email": "salma@example.com" }, "event": { "_id": "...", "title": "Tech Summit", "date": "...", "venue": "Cairo Hall", "status": "active" }, "items": [ ... ], "totalPrice": 1000, "status": "confirmed" }, "tickets": [{ "_id": "...", "ticketTypeId": "...", "ticketType": "VIP", "qrCode": "TKT-...", "status": "valid", "checkedInAt": null }] } }`
- **Errors:** `400 INVALID_ID`, `401`, `403 FORBIDDEN`, `404 NOT_FOUND` (missing booking or belongs to another organizer's event). **Models:** `Booking`, `Event`, `Ticket`, `User`.

### `GET http://localhost:5050/api/organizer/events/:eventId/bookings` `[Implemented]`
- **Purpose / Access:** View paginated bookings for one organizer-owned event (`Organizer`, owner). Path: `eventId`. Query: `status`, `search`, `page`, `limit`.
- **200 Response:** `{ "success": true, "data": { "event": { "_id": "...", "title": "Tech Summit", "date": "...", "venue": "Cairo Hall", "status": "active" }, "bookings": [ ... ], "pagination": { "page": 1, "limit": 12, "total": 1, "totalPages": 1 } } }`
- **Errors:** `400 INVALID_ID | VALIDATION_ERROR`, `401`, `403 FORBIDDEN`, `404 NOT_FOUND` (missing event or owned by another organizer). **Models:** `Booking`, `Event`, `User`.

### `GET http://localhost:5050/api/organizer/events/:eventId/attendees` `[Implemented]`
- **Purpose / Access:** View aggregated attendee roster for one organizer-owned event (`Organizer`, owner). Path: `eventId`. Query: `bookingStatus` (`pending` | `confirmed` | `cancelled`), `checkInStatus` (`checked_in` | `partial` | `not_checked_in`), `search`, `page`, `limit`.
- **200 Response:** `{ "success": true, "data": { "event": { ... }, "attendees": [{ "attendee": { "_id": "...", "name": "Salma", "email": "salma@example.com" }, "bookingSummary": { "bookingCount": 1, "bookingStatuses": ["confirmed"], "totalTicketsBooked": 2, "confirmedBookingValue": 1000, "latestBookingAt": "..." }, "tickets": { "total": 2, "valid": 1, "used": 1, "cancelled": 0, "lastCheckedInAt": "..." }, "checkInStatus": "partial", "isFlagged": false, "flag": null }], "pagination": { "page": 1, "limit": 12, "total": 1, "totalPages": 1 } } }`
- **Errors:** `400 INVALID_ID | VALIDATION_ERROR`, `401`, `403 FORBIDDEN`, `404 NOT_FOUND` (missing event or owned by another organizer). **Models:** `Booking`, `Event`, `Ticket`, `User`, `Flag`.
- **Rules:** Grouped per unique attendee (`user`). Confirmed totals are labelled `confirmedBookingValue` (not cash revenue). Passwords and private fields are omitted.

---

## 7. Tickets & Check-In `[Implemented]`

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
- **Errors:** `400 VALIDATION_ERROR`, `401 NO_TOKEN`, `403 FORBIDDEN`, `404 NOT_FOUND`, `409 TICKET_ALREADY_USED | TICKET_CANCELLED | TICKET_EXPIRED | TICKET_EVENT_MISMATCH | EVENT_NOT_ACTIVE`. **Models:** `Ticket`, `Event`.
- **Rules:** Rejects check-in if event date has passed (`TICKET_EXPIRED`); atomic `findOneAndUpdate({ _id, event, status: "valid" }, { status: "used", checkedInAt })` prevents duplicate check-ins.

---

## 8. Reviews `[Implemented]`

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

## 9. Flags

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

### `GET http://localhost:5050/api/flags/against-me` `[Implemented]`
- **Purpose / Access:** View flag notifications received by the logged-in user (`Authenticated` — attendee or organizer). Query: `unreadOnly` (`true` optional).
- **200 Response:** `{ "success": true, "data": { "unreadCount": 1, "flags": [ ... ] } }`
- **Errors:** `401 NO_TOKEN`. **Models:** `Flag`, `Event`, `User`.

### `PATCH http://localhost:5050/api/flags/:flagId/read` `[Implemented]`
- **Purpose / Access:** Mark a received flag notification as read (`Authenticated`, must be `flag.flaggedUser`). Path: `flagId`.
- **200 Response:** `{ "success": true, "data": { "flag": { "_id": "...", "isRead": true, "readAt": "..." } } }`
- **Errors:** `400 INVALID_ID`, `401 NO_TOKEN`, `403 FORBIDDEN`, `404 NOT_FOUND`. **Model:** `Flag`.

### `POST http://localhost:5050/api/flags/:flagId/remove-attendee` `[Implemented]`
- **Purpose / Access:** Remove a flagged attendee from an organizer-owned event (`Organizer`, event owner). Path: `flagId`.
- **200 Response:** `{ "success": true, "data": { "message": "Flagged attendee removed from event", "flag": { "_id": "...", "actionTaken": "removed_from_event", "actionTakenAt": "...", "isRead": false }, "cancelledBookingsCount": 1, "cancelledTicketsCount": 2 } }`
- **Errors:** `400 INVALID_ID | VALIDATION_ERROR`, `401 NO_TOKEN`, `403 FORBIDDEN`, `404 NOT_FOUND`, `409 ALREADY_REMOVED`. **Models:** `Flag`, `Booking`, `Ticket`, `Event`.
- **Rules:** Cancels active bookings & `"valid"` tickets for that attendee on the event, atomically decrements `Event.ticketTypes[].sold` by `ticketTypeId`, marks `actionTaken = "removed_from_event"`, and resets `isRead = false` to notify the attendee.

### `POST http://localhost:5050/api/organizer/flags` `[Implemented]`
- **Purpose / Access:** Flag an attendee (e.g., for `no_show`) on an organizer-owned event (`Organizer`, owner).
- **Body:** `{ "eventId": "...", "flaggedUserId": "...", "type": "no_show", "reason": "Attendee booked 2 VIP tickets and did not show up." }`
- **201 Response:** `{ "success": true, "data": { "flag": { "_id": "...", "flaggedBy": { "_id": "...", "name": "Org", "email": "org@example.com", "role": "organizer" }, "flaggedUser": { "_id": "...", "name": "Salma", "email": "salma@example.com", "role": "attendee" }, "event": { "_id": "...", "title": "Tech Summit", "date": "...", "venue": "Cairo Hall", "status": "active" }, "type": "no_show", "reason": "..." } } }`
- **Errors:** `400 VALIDATION_ERROR | NO_BOOKING_FOR_EVENT`, `401`, `403 FORBIDDEN`, `404 NOT_FOUND`, `409 DUPLICATE`. **Models:** `Flag`, `Event`, `Booking`, `User`.
- **Rules:** `flaggedBy` always comes from `req.user._id` (rejected if sent in body). Blocks self-flagging, requires the event to belong to the organizer, requires `flaggedUserId` to have booked the event, and enforces one flag per `(flaggedBy, flaggedUser, event)`.

### `GET http://localhost:5050/api/organizer/flags` `[Implemented]`
- **Purpose / Access:** View paginated flags for the organizer's events (`Organizer`). Query: `eventId` (optional), `type` (optional), `page`, `limit`.
- **200 Response:** `{ "success": true, "data": { "flags": [ ... ], "pagination": { "page": 1, "limit": 12, "total": 1, "totalPages": 1 } } }`
- **Errors:** `400 INVALID_ID | VALIDATION_ERROR`, `401`, `403 FORBIDDEN`, `404 NOT_FOUND` (if `eventId` is missing or owned by another organizer). **Models:** `Flag`, `Event`, `User`.

---

## 10. Organizer Dashboard & Analytics `[Implemented]`

### `GET http://localhost:5050/api/organizer/dashboard`
- **Purpose / Access:** Organizer-wide performance overview, upcoming events, and recent bookings (`Organizer`). Scoped strictly to events owned by `req.user._id`.
- **200 Response:** `{ "success": true, "data": { "summary": { "events": { "total": 2, "active": 2, "cancelled": 0, "completed": 0 }, "inventory": { "totalCapacity": 250, "totalSold": 40, "remainingTickets": 210, "sellThroughRate": 16 }, "bookings": { "total": 15, "confirmed": 12, "pending": 1, "cancelled": 2, "confirmedBookingValue": 14500 }, "tickets": { "total": 45, "valid": 28, "used": 12, "cancelled": 5, "checkInRate": 30 }, "reviews": { "totalReviews": 4, "averageRating": 4.5 }, "flags": { "totalFlags": 1 } }, "upcomingEvents": [ ... ], "recentBookings": [ ... ] } }`
- **Errors:** `401`, `403 FORBIDDEN`. **Models:** `Event`, `Booking`, `Ticket`, `Review`, `Flag`, `User`.
- **Rules:** Confirmed booking totals are labelled `confirmedBookingValue` (not settled cash revenue). `checkInRate` is computed as `used / (valid + used) * 100`.

### `GET http://localhost:5050/api/organizer/events/:eventId/analytics`
- **Purpose / Access:** Detailed analytics and per-ticket-type breakdown for one organizer-owned event (`Organizer`, owner). Path: `eventId`.
- **200 Response:** `{ "success": true, "data": { "event": { "_id": "...", "title": "Tech Summit", "category": "Tech", "date": "...", "venue": "Cairo Hall", "status": "active" }, "inventory": { "totalCapacity": 250, "totalSold": 40, "remainingTickets": 210, "sellThroughRate": 16 }, "bookings": { "total": 15, "confirmed": 12, "pending": 1, "cancelled": 2, "uniqueActiveAttendees": 11, "confirmedBookingValue": 14500 }, "tickets": { "total": 45, "valid": 28, "used": 12, "cancelled": 5, "checkInRate": 30 }, "ticketTypes": [{ "_id": "...", "name": "VIP", "price": 500, "quantity": 50, "sold": 10, "remaining": 40, "sellThroughRate": 20, "confirmedBookingValue": 5000, "tickets": { "valid": 6, "used": 4, "cancelled": 0, "checkInRate": 40 } }], "reviews": { "totalReviews": 4, "averageRating": 4.5 }, "flags": { "totalFlags": 1 } } }`
- **Errors:** `400 INVALID_ID`, `401`, `403 FORBIDDEN`, `404 NOT_FOUND` (missing event or owned by another organizer). **Models:** `Event`, `Booking`, `Ticket`, `Review`, `Flag`.

---

## 11. AI Assistant & Review Summarization `[Implemented]`

### `POST http://localhost:5050/api/ai/ask`
- **Purpose / Access:** Ask FOMO AI to discover upcoming events or summarize attendee review comments for a specific event (`Public`).
- **Body:** `{ "message": "Summarize the reviews for this event", "eventId": "...", "history": [{ "role": "user", "content": "..." }] }` (`eventId` and `history` optional).
- **200 Response:** `{ "success": true, "data": { "reply": "...", "events": [ ... ] } }`
- **Errors:** `400`, `502`, `503`, `504`. **Models:** `Event`, `Review`.

---

## 12. Payments (Paymob Test Mode) `[Implemented]`

### `POST http://localhost:5050/api/payments/paymob/intention`
- **Purpose / Access:** Reserve capacity with a pending booking and create a Paymob checkout intention (`Attendee`).
- **Body:** `{ "eventId": "...", "phoneNumber": "+201001234567", "items": [{ "ticketType": "VIP", "quantity": 1 }] }`
- **201 Response:** `{ "success": true, "data": { "bookingId": "...", "paymentId": "...", "checkoutUrl": "...", "expiresAt": "..." } }`
- **Errors:** `400`, `401`, `403`, `404`, `409`, `502`. **Models:** `Payment`, `Booking`, `Event`.

### `POST http://localhost:5050/api/payments/paymob/webhook`
- **Purpose / Access:** Server-to-server Paymob callback (`Public`, HMAC-verified). Confirms paid booking & issues QR tickets, or releases capacity on failure.

### `GET http://localhost:5050/api/payments/:bookingId/status`
- **Purpose / Access:** Check payment status for the authenticated attendee's booking (`Attendee`, owner). Path: `bookingId`.
- **200 Response:** `{ "success": true, "data": { "payment": { ... }, "booking": { ... }, "tickets": [ ... ] } }`
- **Errors:** `400 INVALID_ID`, `401`, `403`, `404`. **Models:** `Payment`, `Booking`, `Ticket`.

---

## 13. Implementation Status

1. **Implemented & verified on `main`:** Auth (dual-role per email + strict email format validation), all 7 Mongoose models, Public Events discovery (`active`/`completed`, search, category, date range), Organizer Events CRUD & transactional cancel, Attendee Bookings (atomic capacity check + cancel), Attendee Ticket wallet & Organizer QR check-in (with expired ticket guard), Reviews (booked attendees after event date), Flags (attendee & organizer), Organizer Dashboard & Analytics, AI Assistant + Event Review Summarization, Paymob checkout integration, and both Attendee & Organizer React frontends.
