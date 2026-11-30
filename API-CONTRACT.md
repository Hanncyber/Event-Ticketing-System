# Event Ticketing System — Shared API Contract

**Version:** 3.0  
**Backend:** Node.js + Express  
**Database:** MongoDB + Mongoose  
**Frontends:** Organizer React + Attendee React

**Base URL:** `http://localhost:5000/api`

---

# 1. Architecture

- One shared Express backend.
- One shared MongoDB database.
- Organizer frontend: `localhost:5173`
- Attendee frontend: `localhost:5174`
- Backend: `localhost:5000`

Request flow:

`Frontend → app.js → Routes → Controllers → Models → MongoDB`

Both frontends use the same endpoints. Authentication, roles, and ownership control access.

# 2. General API Rules

- All requests and responses use JSON.
- Protected endpoints require JWT authentication.
- Authentication header: `Authorization: Bearer <token>`
- Database IDs use MongoDB ObjectIds.
- Prices use numbers.
- All timestamps use ISO 8601.
- Successful and error responses follow Section 13.

# 3. Authentication APIs

| Method | Endpoint | Access |
|---|---|---|
| POST | `/auth/register` | Public |
| POST | `/auth/login` | Public |
| GET | `/auth/me` | Authenticated |

### POST `/auth/register`

Request:

```json
{
  "name": "Sara Ahmed",
  "email": "sara@example.com",
  "password": "password123"
}
```

- Normal registration creates an `attendee` account.
- Organizer accounts require an approved creation process.

Response:

```json
{
  "success": true,
  "data": {
    "id": "USER_ID",
    "name": "Sara Ahmed",
    "email": "sara@example.com",
    "role": "attendee"
  }
}
```

### POST `/auth/login`

Request:

```json
{
  "email": "sara@example.com",
  "password": "password123"
}
```

Response:

```json
{
  "success": true,
  "data": {
    "token": "JWT_TOKEN",
    "user": {
      "id": "USER_ID",
      "name": "Sara Ahmed",
      "role": "attendee"
    }
  }
}
```

# 4. Event APIs

| Method | Endpoint | Access |
|---|---|---|
| POST | `/events` | Organizer |
| GET | `/events` | Public |
| GET | `/events/:id` | Public |
| PUT | `/events/:id` | Event Owner |
| PATCH | `/events/:id/cancel` | Event Owner |

### Event Fields

```json
{
  "title": "Music Festival",
  "description": "Live music event",
  "category": "Music",
  "location": "Cairo",
  "venue": "Cairo Stadium",
  "image": "IMAGE_URL",
  "startDate": "2027-01-15T18:00:00.000Z",
  "endDate": "2027-01-15T23:00:00.000Z",
  "organizer": "USER_ID",
  "status": "active"
}
```

Event status:
- `active`
- `cancelled`
- `completed`

### GET `/events`

Query parameters:

`/events?search=music&category=Music&date=2027-01-15`

- `search`: Search event title or description.
- `category`: Filter by category.
- `date`: Filter by event date.

# 5. TicketType APIs

| Method | Endpoint | Access |
|---|---|---|
| POST | `/events/:eventId/ticket-types` | Event Owner |
| GET | `/events/:eventId/ticket-types` | Public |
| GET | `/ticket-types/:id` | Public |
| PUT | `/ticket-types/:id` | Event Owner |
| DELETE | `/ticket-types/:id` | Event Owner |

### TicketType Fields

```json
{
  "event": "EVENT_ID",
  "name": "VIP",
  "description": "VIP access",
  "price": 1000,
  "quantity": 100,
  "remaining": 100
}
```

- `quantity`: Initial ticket stock.
- `remaining`: Currently available tickets.
- Each event can have multiple ticket types.
- TicketType owns all ticket prices and inventory.
- A ticket type cannot be deleted if it has existing bookings or issued tickets.
- Quantity cannot be reduced below the number of tickets already sold.

# 6. Booking APIs

| Method | Endpoint | Access |
|---|---|---|
| POST | `/bookings` | Attendee |
| GET | `/bookings/my-bookings` | Attendee |
| GET | `/bookings/:id` | Booking Owner / Event Owner |
| PUT | `/bookings/:id/cancel` | Booking Owner |
| GET | `/events/:eventId/bookings` | Event Owner |
| GET | `/events/:eventId/attendees` | Event Owner |

### POST `/bookings`

Request:

```json
{
  "ticketTypeId": "TICKET_TYPE_ID",
  "quantity": 2
}
```

Response:

```json
{
  "success": true,
  "data": {
    "id": "BOOKING_ID",
    "eventId": "EVENT_ID",
    "ticketTypeId": "TICKET_TYPE_ID",
    "quantity": 2,
    "unitPrice": 1000,
    "totalPrice": 2000,
    "status": "confirmed"
  }
}
```

### Booking Rules

1. Verify the ticket type exists.
2. Retrieve its associated event.
3. Verify the event is active.
4. Verify sufficient ticket availability.
5. Calculate total price using TicketType price.
6. Atomically reserve the requested quantity.
7. Create the booking.
8. Generate individual tickets.

### Booking Status

- `confirmed`
- `cancelled`

### Cancellation Rules

- Change booking status to `cancelled`.
- Mark its tickets as `cancelled`.
- Restore inventory exactly once.
- Use MongoDB transactions to maintain consistency.

# 7. Ticket APIs

| Method | Endpoint | Access |
|---|---|---|
| GET | `/tickets/my-tickets` | Attendee |
| GET | `/tickets/:id` | Authorized User |
| GET | `/bookings/:id/tickets` | Booking Owner |
| PUT | `/tickets/:id/check-in` | Event Owner |

### Ticket Fields

```json
{
  "ticketCode": "TICKET-12345",
  "qrCode": "UNIQUE_QR_VALUE",
  "booking": "BOOKING_ID",
  "event": "EVENT_ID",
  "attendee": "USER_ID",
  "ticketType": "TICKET_TYPE_ID",
  "status": "valid"
}
```

- Generate one ticket per booked quantity.
- Every ticket has a unique ticket code and QR code.

### Ticket Status

- `valid`
- `used`
- `cancelled`

### Check-in Rules

- Only the event's authorized organizer can check in tickets.
- Only valid tickets can be checked in.
- Already-used or cancelled tickets cannot be checked in again.

# 8. Comments APIs

| Method | Endpoint | Access |
|---|---|---|
| POST | `/events/:id/comments` | Attendee |
| GET | `/events/:id/comments` | Public |
| GET | `/events/:id/comments/summary` | Public |

### POST `/events/:id/comments`

Request:

```json
{
  "content": "Amazing event!"
}
```

### Comment Fields

- event
- attendee
- content
- createdAt

The summary endpoint returns an AI-generated summary of the event comments.

# 9. Ratings APIs

| Method | Endpoint | Access |
|---|---|---|
| POST | `/events/:id/ratings` | Attendee |
| GET | `/events/:id/ratings` | Public |

### POST `/events/:id/ratings`

Request:

```json
{
  "rating": 5
}
```

### Rating Fields

- event
- attendee
- rating (1–5)
- createdAt

One rating per attendee per event.

# 10. Flag APIs

| Method | Endpoint | Access |
|---|---|---|
| POST | `/flags` | Authenticated |

### POST `/flags`

Request:

```json
{
  "targetType": "organizer",
  "targetId": "USER_ID",
  "reason": "Inappropriate behavior"
}
```

`targetType`:
- `organizer`
- `attendee`

### Flag Fields

- reporter
- targetType
- targetId
- reason
- status

# 11. User APIs

| Method | Endpoint | Access |
|---|---|---|
| GET | `/users/me` | Authenticated |
| PUT | `/users/me` | Authenticated |

### User Fields

- name
- email
- password
- role

Roles:
- `organizer`
- `attendee`

# 12. Database Models

### User
- name
- email
- password
- role

### Event
- title
- description
- category
- location
- venue
- image
- startDate
- endDate
- organizer
- status

### TicketType
- event
- name
- description
- price
- quantity
- remaining

### Booking
- attendee
- event
- ticketType
- quantity
- unitPrice
- totalPrice
- status

### Ticket
- ticketCode
- qrCode
- booking
- event
- attendee
- ticketType
- status

### Comment
- event
- attendee
- content
- createdAt

### Rating
- event
- attendee
- rating
- createdAt

### Flag
- reporter
- targetType
- targetId
- reason
- status

# 13. Standard Response Format

### Success

```json
{
  "success": true,
  "message": "Operation successful",
  "data": {}
}
```

### Error

```json
{
  "success": false,
  "message": "Something went wrong",
  "errors": []
}
```

### HTTP Status Codes

| Code | Meaning |
|---|---|
| 200 | Success |
| 201 | Created |
| 400 | Invalid request |
| 401 | Not authenticated |
| 403 | Not authorized |
| 404 | Not found |
| 409 | Conflict / Insufficient tickets |
| 500 | Server error |

# 14. Backend Responsibilities

- Authentication and JWT generation.
- Role and ownership authorization.
- Event management.
- TicketType management.
- Atomic ticket inventory updates.
- Booking and cancellation.
- Individual ticket and QR generation.
- Ticket check-in.
- Comments and ratings.
- AI comment summaries.
- User flagging.
- MongoDB transactions and validation.

# 15. Frontend Responsibilities

### Organizer App
- Register/login.
- Create, edit, and cancel events.
- Manage ticket types.
- View event bookings.
- View attendees.
- Check in tickets.
- View comments and ratings.

### Attendee App
- Register/login.
- Browse and search events.
- Filter by category and date.
- View event details and ticket types.
- Book and cancel tickets.
- View bookings and QR tickets.
- Comment and rate events.
- Report organizers.

# 16. Implementation Rules

- `app.js` registers shared routes once.
- Both frontends use the same API endpoints.
- Controllers contain request-handling logic.
- Models define MongoDB schemas.
- Middleware handles authentication and authorization.
- Booking and cancellation inventory operations use atomic updates and MongoDB transactions.
- All teams follow this contract.
- Any API change must be agreed upon before implementation.

**Version 3.0 — Shared API Contract**