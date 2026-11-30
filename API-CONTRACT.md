# Event Ticketing System — Shared API Contract

**Version:** 3.1  
**Status:** Proposed shared contract  
**Backend:** Node.js, Express.js, MongoDB, Mongoose  
**Base URL:** `http://localhost:5000/api`

## 1. Purpose

This document defines the agreed API endpoints, data models, request formats, and business rules for the Event Ticketing System.

All backend developers must follow this contract to ensure their modules work together.

## 2. Backend Architecture

The project uses:

- One shared Express backend.
- One shared MongoDB database.
- Shared authentication and authorization.
- Separate attendee and organizer API modules.
- Shared database models.

The attendee and organizer APIs use the same underlying data and business rules.

## 3. Model Files

The existing model filenames are:

| File | Model |
|---|---|
| `users.js` | User |
| `events.js` | Event |
| `bookings.js` | Booking |
| `tickets.js` | Ticket |
| `flags.js` | Flag |
| `reviews.js` | Review |

**Important:** Reviews combine written comments and star ratings into one model. Separate Comment and Rating models are not required.

## 4. Authentication

### Register

`POST /auth/register`

Request:

```json
{
  "name": "Salma",
  "email": "salma@example.com",
  "password": "Password123"
}
```

Rules:
- Passwords must be hashed.
- Public registrations receive the attendee role by default.
- Users cannot assign themselves the organizer role.

### Login

`POST /auth/login`

Request:

```json
{
  "email": "salma@example.com",
  "password": "Password123"
}
```

The response must include the authentication token and user information, including the role.

### Current User

`GET /auth/me`

Requires authentication.

## 5. User Model — `users.js`

| Field | Type | Description |
|---|---|---|
| name | String | User name |
| email | String | Unique email |
| password | String | Hashed password |
| role | String | attendee or organizer |

Organizer access must be approved or assigned through an authorized process.

### User APIs

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/users/me` | Get profile |
| PUT | `/users/me` | Update profile |

## 6. Event Model — `events.js`

| Field | Type | Description |
|---|---|---|
| title | String | Event title |
| description | String | Event description |
| category | String | Event category |
| location | String | Event location |
| venue | String | Venue details |
| image | String | Event image reference or URL |
| startDate | Date | Event start date |
| endDate | Date | Event end date |
| organizer | ObjectId | Reference to User |
| status | String | active, cancelled, completed |

Rules:
- Events do not store ticket prices or ticket quantities.
- Ticket prices and inventory belong to ticket types.
- Events should be soft-cancelled to preserve booking history.

### Event APIs

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/events` | Create event |
| GET | `/events` | List active events |
| GET | `/events/:id` | Get event |
| PUT | `/events/:id` | Update event |
| PATCH | `/events/:id/cancel` | Cancel event |

Search and filtering:

`GET /events?search=music&category=concert&date=2026-12-15`

Only the event owner can update or cancel their event.

## 7. Ticket Types

Ticket types define the different ticket categories available for an event.

| Field | Type | Description |
|---|---|---|
| event | ObjectId | Reference to Event |
| name | String | Ticket category |
| description | String | Ticket description |
| price | Number | Price per ticket |
| quantity | Number | Original inventory |
| remaining | Number | Available inventory |

Examples:
- Regular
- VIP
- Early Bird

### Ticket Type APIs

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/events/:eventId/ticket-types` | Create ticket type |
| GET | `/events/:eventId/ticket-types` | Get event ticket types |
| GET | `/ticket-types/:id` | Get ticket type |
| PUT | `/ticket-types/:id` | Update ticket type |
| DELETE | `/ticket-types/:id` | Delete ticket type |

**Implementation note:** The current model folder does not show a separate `ticketTypes.js` file. The team must agree whether ticket types will be embedded in `events.js` or implemented as a separate model before booking integration.

Rules:
- Remaining inventory cannot become negative.
- Quantity cannot be reduced below tickets already sold.
- Only the event owner can manage ticket types.

## 8. Booking Model — `bookings.js`

| Field | Type | Description |
|---|---|---|
| attendee | ObjectId | Reference to User |
| event | ObjectId | Reference to Event |
| ticketType | ObjectId | Reference to ticket type |
| quantity | Number | Number of tickets |
| unitPrice | Number | Price at purchase time |
| totalPrice | Number | Total booking price |
| status | String | confirmed, cancelled |

### Booking APIs

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/bookings` | Create booking |
| GET | `/bookings/my-bookings` | Get attendee bookings |
| GET | `/bookings/:id` | Get booking details |
| PUT | `/bookings/:id/cancel` | Cancel booking |
| GET | `/events/:eventId/bookings` | Organizer retrieves event bookings |

Booking request:

```json
{
  "ticketTypeId": "TICKET_TYPE_ID",
  "quantity": 2
}
```

The backend must:
1. Validate the ticket type.
2. Retrieve its associated event.
3. Check that the event is active.
4. Validate the requested quantity.
5. Check ticket availability.
6. Calculate the price using the current ticket type price.
7. Reserve inventory atomically.
8. Create the booking.
9. Generate individual tickets.
10. Return booking details.

### Inventory Reservation

Use a conditional atomic update:

```javascript
const ticketType = await TicketType.findOneAndUpdate(
  {
    _id: ticketTypeId,
    remaining: { $gte: quantity }
  },
  {
    $inc: { remaining: -quantity }
  },
  {
    new: true,
    session
  }
);
```

If no ticket type is returned, respond with HTTP 409.

Booking creation, inventory reservation, and ticket generation must be handled in a MongoDB transaction.

## 9. Ticket Model — `tickets.js`

| Field | Type | Description |
|---|---|---|
| ticketCode | String | Unique ticket identifier |
| qrCode | String | QR code data or image reference |
| booking | ObjectId | Reference to Booking |
| event | ObjectId | Reference to Event |
| attendee | ObjectId | Reference to User |
| ticketType | ObjectId | Reference to ticket type |
| status | String | valid, checked-in, cancelled |

One booking can generate multiple individual tickets.

Each ticket must have a unique ticket code.

### Ticket APIs

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/tickets/my-tickets` | Get attendee tickets |
| GET | `/tickets/:id` | Get ticket details |
| GET | `/bookings/:id/tickets` | Get booking tickets |
| PUT | `/tickets/:id/check-in` | Check in ticket |

Rules:
- Only the ticket owner or authorized organizer can access a ticket.
- Only the event owner or authorized staff can check in tickets.
- Cancelled tickets cannot be checked in.
- A ticket cannot be checked in more than once.

## 10. Cancellation Rules

When an attendee cancels a booking:

1. Verify that the booking belongs to the attendee.
2. Verify that the booking is still confirmed.
3. Change the booking status to cancelled.
4. Change associated tickets to cancelled.
5. Restore the corresponding ticket inventory.
6. Complete all changes in one transaction.

Inventory must only be restored once.

## 11. Organizer Attendee Management

### Get Event Attendees

`GET /events/:eventId/attendees`

Returns attendees with bookings for the specified event.

Only the event owner or authorized staff can access this endpoint.

### Check-in

`PUT /tickets/:id/check-in`

The backend must verify:
- The ticket exists.
- The ticket belongs to the specified event.
- The organizer is authorized to manage the event.
- The ticket is valid.
- The ticket has not already been checked in.

## 12. Review Model — `reviews.js`

The Review model combines comments and ratings in one document.

| Field | Type | Description |
|---|---|---|
| event | ObjectId | Reference to Event |
| attendee | ObjectId | Reference to User |
| rating | Number | Rating from 1 to 5 |
| comment | String | Written review |
| createdAt | Date | Creation date |
| updatedAt | Date | Last update date |

Example review:

```json
{
  "event": "EVENT_ID",
  "attendee": "USER_ID",
  "rating": 5,
  "comment": "Amazing event. Everything was well organized."
}
```

### Review APIs

| Method | Endpoint | Purpose | Access |
|---|---|---|---|
| POST | `/events/:id/reviews` | Submit a review | Authenticated attendee |
| GET | `/events/:id/reviews` | Get event reviews | Public |
| GET | `/events/:id/reviews/summary` | Get AI-generated review summary | Public |
| PUT | `/events/:id/reviews/:reviewId` | Update own review | Review owner |
| DELETE | `/events/:id/reviews/:reviewId` | Delete own review | Review owner |

### Review Rules

1. A review must belong to an existing event.
2. A review must belong to an authenticated attendee.
3. Ratings must be between 1 and 5.
4. Each attendee can submit only one review per event.
5. The database must enforce uniqueness on `{ event, attendee }`.
6. Duplicate reviews must return HTTP 409.
7. Attendees can update or delete only their own reviews.
8. AI summaries must be generated from actual event reviews and must not invent feedback.

### Review Request

`POST /events/:id/reviews`

```json
{
  "rating": 5,
  "comment": "Amazing event!"
}
```

The event ID comes from the URL and the attendee ID must come from the authenticated user's token, not from the request body.

## 13. Flag Model — `flags.js`

| Field | Type |
|---|---|
| reporter | ObjectId |
| targetType | String (attendee or organizer) |
| targetId | ObjectId |
| reason | String |
| status | String |

### Flag API

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/flags` | Report an attendee or organizer |

Only authenticated users can submit flags.

Example:

```json
{
  "targetType": "attendee",
  "targetId": "USER_ID",
  "reason": "Inappropriate behavior"
}
```

## 14. Standard HTTP Status Codes

| Code | Meaning |
|---|---|
| 200 | Successful request |
| 201 | Resource created |
| 400 | Invalid input |
| 401 | Authentication required |
| 403 | Permission denied |
| 404 | Resource not found |
| 409 | Conflict or insufficient inventory |
| 500 | Internal server error |

## 15. Shared Development Rules

1. All members must follow the same model definitions.
2. All endpoint paths must match this contract.
3. All modules must use the shared database connection.
4. Authentication must use shared middleware.
5. Controllers must call their corresponding services.
6. All APIs must be tested using Postman.
7. Changes to the contract must be agreed upon by all three members.
8. No member should create duplicate models or endpoints.
9. Reviews must use the single `reviews.js` model rather than separate comment and rating models.

## 16. Integration Dependencies

| Module | Depends On |
|---|---|
| Authentication | User model and shared middleware |
| Events | User model and authentication |
| Ticket Types | Event model |
| Bookings | User, Event and TicketType |
| Tickets | Booking, Event, TicketType and User |
| Reviews | Event, User and authentication |
| Flags | User and authentication |
| Check-in | Ticket model and organizer authorization |

## 17. Final Agreement

This contract is the shared reference for all backend developers.

Any changes to endpoints, models, request bodies, response formats, or business rules must be communicated and agreed upon before implementation.