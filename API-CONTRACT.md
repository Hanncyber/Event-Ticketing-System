# Event Ticketing Platform – API Contract

**Version:** 5.1  
**Base URL:** `http://localhost:5000/api`  
**Architecture:** One shared Express backend, two React frontends, one MongoDB database.

---

# 1. General API Specifications

## 1.1 Request Format

All requests and responses use JSON.

Protected endpoints require:

```http
Authorization: Bearer <JWT_TOKEN>
Content-Type: application/json
```

## 1.2 Standard Success Response

```json
{
  "success": true,
  "message": "Operation successful",
  "data": {}
}
```

## 1.3 Standard Error Response

```json
{
  "success": false,
  "message": "Error description"
}
```

## 1.4 HTTP Status Codes

| Code | Meaning |
|---|---|
| 200 | OK |
| 201 | Created |
| 400 | Bad Request |
| 401 | Unauthorized |
| 403 | Forbidden |
| 404 | Not Found |
| 409 | Conflict |
| 500 | Internal Server Error |

## 1.5 Authentication and Authorization

JWT authentication is implemented through `authMiddleware`.

The middleware:
1. Extracts the JWT from the Authorization header.
2. Verifies the token.
3. Retrieves the user from MongoDB.
4. Attaches the authenticated user to `req.user`.
5. Passes control to the next middleware or controller.

User roles:

- `attendee`
- `organizer`

Organizers can only manage their own events.

Attendees can only access and manage their own bookings and tickets.

---

# 2. Authentication APIs

Base path: `/api/auth`

| Method | Endpoint | Access | Description |
|---|---|---|---|
| POST | `/auth/register` | Public | Register a user |
| POST | `/auth/login` | Public | Login and receive JWT |
| GET | `/auth/me` | Authenticated | Retrieve current user |

## 2.1 Register

**POST** `/api/auth/register`

Request:

```json
{
  "name": "Salma",
  "email": "salma@example.com",
  "password": "password123",
  "role": "attendee"
}
```

Rules:
- Name, email and password are required.
- Email must be unique.
- Password must be hashed before storage.
- Email is stored in lowercase.
- Role defaults to `attendee`.
- Public registration must not allow users to assign themselves the organizer role. Organizer accounts must be created or approved through an authorized process.

Response:

```json
{
  "success": true,
  "message": "Registration successful",
  "data": {
    "user": {
      "_id": "USER_ID",
      "name": "Salma",
      "email": "salma@example.com",
      "role": "attendee"
    }
  }
}
```

## 2.2 Login

**POST** `/api/auth/login`

Request:

```json
{
  "email": "salma@example.com",
  "password": "password123"
}
```

Response:

```json
{
  "success": true,
  "message": "Login successful",
  "data": {
    "token": "JWT_TOKEN",
    "user": {
      "_id": "USER_ID",
      "name": "Salma",
      "email": "salma@example.com",
      "role": "attendee"
    }
  }
}
```

The password must never be returned.

## 2.3 Get Current User

**GET** `/api/auth/me`

Access: Authenticated.

Response:

```json
{
  "success": true,
  "data": {
    "_id": "USER_ID",
    "name": "Salma",
    "email": "salma@example.com",
    "role": "attendee"
  }
}
```

---

# 3. User APIs

Base path: `/api/users`

| Method | Endpoint | Access | Description |
|---|---|---|---|
| GET | `/users/me` | Authenticated | Get own profile |
| PUT | `/users/me` | Authenticated | Update own profile |
| GET | `/users/:id` | Authenticated | View permitted public user information |

## 3.1 Get Profile

**GET** `/api/users/me`

Response:

```json
{
  "success": true,
  "data": {
    "_id": "USER_ID",
    "name": "Salma",
    "email": "salma@example.com",
    "role": "attendee"
  }
}
```

## 3.2 Update Profile

**PUT** `/api/users/me`

Request:

```json
{
  "name": "Salma El Sherif",
  "email": "salma@example.com"
}
```

Rules:
- Users can update their own profile only.
- Password changes should use a separate authenticated password-change operation if implemented.
- Users cannot change their own role.
- Password must not be exposed.

---

# 4. Event APIs

Base path: `/api/events`

| Method | Endpoint | Access | Description |
|---|---|---|---|
| POST | `/events` | Organizer | Create event |
| GET | `/events` | Public | Browse active events |
| GET | `/events/my-events` | Organizer | Get own events |
| GET | `/events/:id` | Public | Get event details |
| PUT | `/events/:id` | Organizer (owner) | Update event |
| DELETE | `/events/:id` | Organizer (owner) | Delete event, subject to booking restrictions |
| PATCH | `/events/:id/cancel` | Organizer (owner) | Cancel event |
| GET | `/events/:id/bookings` | Organizer (owner) | View event bookings |

## 4.1 Create Event

**POST** `/api/events`

Request:

```json
{
  "title": "Music Concert",
  "description": "A live music event",
  "category": "Music",
  "date": "2026-12-20T18:00:00Z",
  "venue": "Cairo Stadium",
  "imageUrl": "https://example.com/image.jpg",
  "ticketTypes": [
    {
      "name": "General",
      "price": 150,
      "quantity": 100
    },
    {
      "name": "VIP",
      "price": 300,
      "quantity": 50
    }
  ]
}
```

The organizer ID is obtained from `req.user._id`.

It must not be trusted from the frontend.

Response:

```json
{
  "success": true,
  "message": "Event created successfully",
  "data": {
    "event": {
      "_id": "EVENT_ID",
      "title": "Music Concert",
      "organizer": "USER_ID",
      "status": "active",
      "ticketTypes": []
    }
  }
}
```

## 4.2 Browse Events

**GET** `/api/events`

Optional query parameters:

- `search`: Search by title.
- `category`: Filter by category.
- `date`: Filter by event date.
- `status`: Filter by event status, subject to authorization.
- `page`: Pagination page.
- `limit`: Number of results.

Example:

`GET /api/events?category=Music&page=1&limit=10`

Public users should only see active events.

## 4.3 Get Event Details

**GET** `/api/events/:id`

Returns:
- Event information.
- Organizer information where appropriate.
- Ticket types.
- Ticket prices.
- Available quantities (`quantity - sold`).
- Event status.

## 4.4 Update Event

**PUT** `/api/events/:id`

Access: Event owner.

Request:

```json
{
  "title": "Updated Music Concert",
  "description": "Updated description",
  "category": "Music",
  "date": "2026-12-22T18:00:00Z",
  "venue": "New Cairo",
  "ticketTypes": [
    {
      "name": "General",
      "price": 180,
      "quantity": 100
    }
  ]
}
```

Rules:
- Only the event owner can update the event.
- Ticket quantities cannot be reduced below the number already sold.
- Ticket types with existing tickets must not be deleted or invalidated without handling those tickets.
- Organizer ownership cannot be changed through the request.

## 4.5 Cancel Event

**PATCH** `/api/events/:id/cancel`

Access: Event owner.

Updates event status to:

```json
{
  "status": "cancelled"
}
```

New bookings must be rejected.

Existing bookings and tickets must be handled according to the cancellation/refund policy.

## 4.6 Get Event Bookings

**GET** `/api/events/:id/bookings`

Access: Event owner.

Returns bookings belonging to the requested event.

Sensitive attendee information must only be returned when needed for event management.

---

# 5. Booking APIs

Base path: `/api/bookings`

A Booking represents the complete purchase made by one attendee for one event.

One booking can contain multiple ticket types and quantities.

| Method | Endpoint | Access | Description |
|---|---|---|---|
| POST | `/bookings` | Attendee | Create booking |
| GET | `/bookings/my-bookings` | Attendee | Get own bookings |
| GET | `/bookings/:id` | Booking owner / authorized organizer | Get booking details |
| PATCH | `/bookings/:id/cancel` | Booking owner | Cancel booking |

## 5.1 Create Booking

**POST** `/api/bookings`

Request:

```json
{
  "event": "EVENT_ID",
  "items": [
    {
      "ticketType": "General",
      "quantity": 2
    },
    {
      "ticketType": "VIP",
      "quantity": 1
    }
  ]
}
```

The user ID is obtained from `req.user._id`.

The frontend must not submit trusted prices or total prices.

Backend responsibilities:

1. Verify the attendee's identity.
2. Find the requested event.
3. Verify that the event is active.
4. Validate each ticket type name against the event's embedded `ticketTypes` array.
5. Check available inventory.
6. Retrieve the matching ticket type's price from the event document. The frontend must not supply or override this price.
7. Calculate the total price using the database prices and requested quantities.
8. Create the Booking document.
9. Generate one individual Ticket document per purchased ticket.
10. Update the event's `sold` quantities safely.
11. Return the booking and generated tickets.

Example response:

```json
{
  "success": true,
  "message": "Booking created successfully",
  "data": {
    "booking": {
      "_id": "BOOKING_ID",
      "user": "USER_ID",
      "event": "EVENT_ID",
      "items": [
        {
          "ticketType": "General",
          "quantity": 2,
          "price": 150
        },
        {
          "ticketType": "VIP",
          "quantity": 1,
          "price": 300
        }
      ],
      "totalPrice": 600,
      "status": "confirmed"
    },
    "tickets": [
      {
        "_id": "TICKET_1",
        "qrCode": "QR_CODE_VALUE_001",
        "ticketType": "General",
        "status": "valid"
      },
      {
        "_id": "TICKET_2",
        "qrCode": "QR_CODE_VALUE_002",
        "ticketType": "General",
        "status": "valid"
      },
      {
        "_id": "TICKET_3",
        "qrCode": "QR_CODE_VALUE_003",
        "ticketType": "VIP",
        "status": "valid"
      }
    ]
  }
}
```

**Note:** This contract assumes payment is handled outside this booking operation or that the system confirms bookings immediately. If online payment is required, the booking should generally start as `pending` and become `confirmed` only after successful payment.

## 5.2 Get My Bookings

**GET** `/api/bookings/my-bookings`

Returns all bookings belonging to the authenticated attendee.

Optional filters:
- `status`
- `event`
- `page`
- `limit`

## 5.3 Get Booking Details

**GET** `/api/bookings/:id`

Access:
- Booking owner.
- Organizer who owns the associated event.

Returns:
- Booking details.
- Event information.
- Purchased items.
- Total price.
- Booking status.
- Associated tickets.

## 5.4 Cancel Booking

**PATCH** `/api/bookings/:id/cancel`

Access: Booking owner.

Responsibilities:
1. Verify ownership.
2. Check whether cancellation is allowed.
3. Prevent repeated cancellation.
4. Update booking status to `cancelled`.
5. Cancel associated tickets that have not been used.
6. Restore inventory exactly once.
7. Apply refund rules if payment integration exists.

A booking containing used tickets needs a defined partial-cancellation policy; it must not blindly invalidate checked-in tickets.

---

# 6. Ticket APIs

Base path: `/api/tickets`

A Ticket represents one individual entry pass.

Each ticket has a unique `qrCode` used for QR generation and validation. The QR code value is stored in the `qrCode` field.

| Method | Endpoint | Access | Description |
|---|---|---|---|
| GET | `/tickets` | Attendee | Get own tickets |
| GET | `/tickets/:id` | Ticket owner / authorized organizer | Get ticket details |
| POST | `/tickets/validate` | Organizer | Validate QR code |
| PATCH | `/tickets/:id/check-in` | Organizer | Check in ticket |

## 6.1 Get My Tickets

**GET** `/api/tickets`

Returns individual tickets owned by the authenticated attendee.

Optional filters:
- `event`
- `status`
- `page`
- `limit`

## 6.2 Get Ticket Details

**GET** `/api/tickets/:id`

Returns:
- QR code value (`qrCode`).
- Booking ID.
- Event information.
- Attendee information, subject to authorization.
- Ticket type.
- Ticket status.

## 6.3 Validate Ticket QR Code

**POST** `/api/tickets/validate`

Request:

```json
{
  "qrCode": "QR_CODE_VALUE_001"
}
```

Backend checks:

1. The submitted `qrCode` matches an existing ticket.
2. Ticket is associated with a valid booking.
3. Event is not cancelled.
4. Ticket status is `valid`.
5. Ticket has not already been used.
6. Organizer is authorized to validate tickets for this event.

Response:

```json
{
  "success": true,
  "message": "Ticket is valid",
  "data": {
    "ticket": {
      "_id": "TICKET_ID",
      "qrCode": "QR_CODE_VALUE_001",
      "status": "valid",
      "ticketType": "General"
    }
  }
}
```

## 6.4 Check In Ticket

**PATCH** `/api/tickets/:id/check-in`

Access: Organizer who owns the event.

Updates:

```json
{
  "status": "used"
}
```

The operation must be atomic so the same ticket cannot be checked in twice.

A second check-in attempt should return HTTP 409.

---

# 7. Review APIs

Base path: `/api/events/:eventId/reviews`

The Review model combines ratings and comments.

One attendee can submit only one review per event.

| Method | Endpoint | Access | Description |
|---|---|---|---|
| POST | `/events/:eventId/reviews` | Attendee | Create review |
| GET | `/events/:eventId/reviews` | Public | Get event reviews |
| PUT | `/events/:eventId/reviews/:reviewId` | Review owner | Update review |
| DELETE | `/events/:eventId/reviews/:reviewId` | Review owner | Delete review |

## 7.1 Create Review

**POST** `/api/events/:eventId/reviews`

Request:

```json
{
  "rating": 5,
  "comment": "Amazing event!"
}
```

Backend:
- Retrieves user ID from authentication middleware.
- Verifies event existence.
- Verifies the attendee's eligibility to review.
- Validates rating between 1 and 5.
- Prevents duplicate reviews.

The unique index `{ event: 1, user: 1 }` enforces one review per attendee per event.

## 7.2 Get Reviews

**GET** `/api/events/:eventId/reviews`

Returns reviews for the selected event.

Example:

```json
{
  "success": true,
  "data": {
    "reviews": [
      {
        "_id": "REVIEW_ID",
        "user": {
          "name": "Salma"
        },
        "rating": 5,
        "comment": "Amazing event!"
      }
    ],
    "averageRating": 5,
    "totalReviews": 1
  }
}
```

Average rating and total review count are calculated from the reviews.

## 7.3 Update Review

**PUT** `/api/events/:eventId/reviews/:reviewId`

Request:

```json
{
  "rating": 4,
  "comment": "Really good event!"
}
```

Only the review owner can update it.

## 7.4 Delete Review

**DELETE** `/api/events/:eventId/reviews/:reviewId`

Only the review owner can delete it.

---

# 8. Flag APIs

Base path: `/api/flags`

The Flag model allows an authenticated user to report another user in connection with an event.

The current `Flag.js` model contains these required fields:

| Field | Type | Reference / Rules |
|---|---|---|
| `flaggedBy` | ObjectId | Required; references `User`; set by the backend from `req.user._id` |
| `flaggedUser` | ObjectId | Required; references `User`; the user being reported |
| `event` | ObjectId | Required; references `Event` |
| `type` | String | Required; must match one of the allowed report types below |
| `reason` | String | Required; trimmed before storage |

The model uses Mongoose timestamps (`createdAt` and `updatedAt`). It does not currently define a moderation `status` field.

| Method | Endpoint | Access | Description |
|---|---|---|---|
| POST | `/flags` | Authenticated | Create report |
| GET | `/flags` | Authorized staff, if implemented | View reports |
| GET | `/flags/:id` | Authorized staff, if implemented | View report |
| PATCH | `/flags/:id/status` | Authorized staff, if implemented | Update moderation status |

## 8.1 Create Flag

**POST** `/api/flags`

Request:

```json
{
  "flaggedUser": "USER_ID",
  "event": "EVENT_ID",
  "type": "inappropriate_content",
  "reason": "Inappropriate behavior during the event."
}
```

Available types:

- `misrepresented_event`
- `inappropriate_content`
- `fraud`
- `spam`
- `other`

The backend automatically sets `flaggedBy` from `req.user._id`; it must not accept a reporter ID supplied by the frontend.

The backend should verify that `flaggedUser` and `event` exist, and validate `type` against the enum. `reason` is required and trimmed by the model. Users cannot report themselves.

The `Flag` model is imported from `../models/Flag`.

## 8.2 View Reports

**GET** `/api/flags`

Requires an authorized moderation role.

The current User model has no admin role, and the current `Flag.js` model has no moderation status field. Therefore, report-listing and status-update endpoints are not part of the currently supported implementation. Add an authorized moderation role and a status field to the schema before implementing those operations.

---

# 9. Database Relationships

The platform uses the following relationships:

## User – Event
- One organizer can create multiple events.
- Each event belongs to one organizer.

## User – Booking
- One attendee can create multiple bookings.
- Each booking belongs to one attendee.

## Event – Booking
- One event can have multiple bookings.
- Each booking belongs to one event.

## Booking – Ticket
- One booking can generate multiple individual tickets.
- Each ticket belongs to one booking.

## Event – Ticket
- One event can have multiple tickets.
- Each ticket belongs to one event.

## Event – Ticket Types
- Ticket types are embedded subdocuments inside Event.
- They are not separate collection documents.

## User – Review – Event
- One user can review multiple events.
- One event can have multiple reviews.
- One user can submit only one review per event.

## User – Flag – Event
- One user can submit multiple flags.
- Each flag identifies the reporting user, reported user and associated event.

---

# 10. Business Rules

1. Every event must have an organizer.
2. Only organizers can create events.
3. Organizers can modify only their own events.
4. Attendees can only book active events.
5. Booking quantities must be greater than zero.
6. Ticket type names must be unique within an event. Booking requests identify a ticket type by its name (for example, `General` or `VIP`).
7. Ticket prices must come from the Event model.
8. Total booking price must be calculated by the backend.
9. One booking can generate multiple individual tickets.
10. Each ticket must have a unique `qrCode` value.
11. Tickets cannot be checked in more than once.
12. Cancelled bookings must not be used for entry.
13. Ticket inventory must be updated atomically.
14. Inventory cannot become negative or exceed the configured quantity.
15. Attendees can access only their own bookings and tickets.
16. Organizers can view bookings and validate tickets only for their own events.
17. One attendee can review an event only once.
18. Review ratings must be between 1 and 5.
19. Users cannot report themselves.
20. Cancelled events must not accept new bookings.
21. Sensitive information such as passwords must never be exposed.

---

# 11. Validation and Error Handling

| Scenario | HTTP Status |
|---|---|
| Missing token | 401 |
| Invalid or expired JWT | 401 |
| Insufficient permissions | 403 |
| Invalid request body | 400 |
| Invalid ObjectId | 400 |
| User not found | 404 |
| Event not found | 404 |
| Booking not found | 404 |
| Ticket not found | 404 |
| Insufficient ticket inventory | 409 |
| Duplicate email | 409 |
| Duplicate review | 409 |
| Ticket already used | 409 |
| Booking already cancelled       | 409 |
| Database or unexpected server failure | 500 |

---

# 12. Backend Folder Structure

```text
backend/
│
├── config/
│   └── db.js
│
├── models/
│   ├── User.js
│   ├── Event.js
│   ├── Booking.js
│   ├── Ticket.js
│   ├── Review.js
│   └── Flag.js
│
├── controllers/
│   ├── authController.js
│   ├── userController.js
│   ├── eventController.js
│   ├── bookingController.js
│   ├── ticketController.js
│   ├── reviewController.js
│   └── flagController.js
│
├── routes/
│   ├── authRoutes.js
│   ├── userRoutes.js
│   ├── eventRoutes.js
│   ├── bookingRoutes.js
│   ├── ticketRoutes.js
│   ├── reviewRoutes.js
│   └── flagRoutes.js
│
├── middleware/
│   ├── authMiddleware.js
│   ├── roleMiddleware.js
│   └── errorMiddleware.js
│
├── app.js
├── server.js
└── .env
```

---

# 13. Implementation and Testing Status

This document represents the agreed API contract, not proof that endpoints are implemented.

Each endpoint should be marked:

- Planned
- Implemented
- Tested in Postman

Only mark an endpoint as tested after a successful request and verification of its database behavior.

Important implementation dependencies:

1. Authentication must work before protected endpoints.
2. Event creation must work before booking.
3. Booking and ticket generation must work before QR check-in.
4. Event and user models must exist before reviews and flags.
5. Authorization must be tested for both attendee and organizer accounts.

**End of API Contract – Version 5.1**