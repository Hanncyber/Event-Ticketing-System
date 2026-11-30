# Event Ticketing System — Shared API Contract

**Project:** Event Ticketing System  
**Version:** 2.0 — Updated Proposal  
**Backend:** Node.js + Express  
**Database:** MongoDB + Mongoose  
**Frontends:** Organizer React + Attendee React

---
## 1. Purpose

This document defines how the Organizer frontend and Attendee frontend communicate with the shared backend.

Both frontend teams must follow the same:
- API endpoints
- HTTP methods
- Request body formats
- Response formats
- Field names
- Authentication rules
- Error responses

The backend team is responsible for implementing these endpoints.

## 2. Backend connection

Local development base URL:

`http://localhost:5000/api`

Both frontends use the same backend.

- Organizer frontend: `http://localhost:5173`
- Attendee frontend: `http://localhost:5174`
- Backend: `http://localhost:5000`

## 3. General API rules

- All request and response bodies use JSON.
- Use the correct HTTP method for each operation.
- Protected endpoints require a valid authentication token.
- Use `Authorization: Bearer <token>` for authenticated requests.
- Do not change agreed field names without informing both teams.
- All database IDs are MongoDB ObjectIds.
- Prices are represented as numbers.

## 4. Authentication APIs

| Method| Endpoint         | Purpose            | Access |
|---|---|---               |---                 |
| POST  | `/auth/register` | Create an account  | Public |
| POST  | `/auth/login`    | Log in             | Public |
| GET   | `/auth/me`       | Get logged-in user | Authenticated |

### Register — POST `/auth/register`

Request:

```json
{
  "name": "Sara Ahmed",
  "email": "sara@example.com",
  "password": "examplePassword"
}
```

Response:

```json
{
  "success": true,
  "message": "Account created successfully",
  "data": {
    "id": "USER_ID",
    "name": "Sara Ahmed",
    "email": "sara@example.com"
  }
}
```

New accounts default to the `attendee` role. Organizer account creation must follow the team's approved process.

### Login — POST `/auth/login`

Request:

```json
{
  "email": "sara@example.com",
  "password": "examplePassword"
}
```

Response:

```json
{
  "success": true,
  "message": "Login successful",
  "data": {
    "token": "AUTH_TOKEN",
    "user": {
      "id": "USER_ID",
      "name": "Sara Ahmed",
      "role": "attendee"
    }
  }
}
```

## 5. Events APIs

These APIs are shared between the Organizer and Attendee frontends.

| Method | Endpoint      | Purpose         | Access |
|---     |---            |---|---|
| POST   | `/events`     | Create an event | Organizer |
| GET    | `/events`     | Get all available events | Public |
| GET    | `/events/:id` | Get one event   | Public |
| PUT    | `/events/:id` | Update an event | Event owner / Organizer |
| DELETE | `/events/:id` | Delete an event | Event owner / Organizer |

### Create event — POST `/events`

Request:

```json
{
  "title": "Music Festival",
  "description": "A live music event",
  "location": "Cairo",
  "price": 500,
  "availableTickets": 100,
  "startDate": "2027-01-15T18:00:00.000Z",
  "endDate": "2027-01-15T23:00:00.000Z"
}
```

Response:

```json
{
  "success": true,
  "message": "Event created successfully",
  "data": {
    "id": "EVENT_ID",
    "title": "Music Festival",
    "location": "Cairo",
    "price": 500,
    "availableTickets": 100
  }
}
```

**Important event inventory rules:**

- `price` represents the event's starting/display price.
- `availableTickets` represents the total number of tickets available across all ticket types.
- Individual ticket categories and their prices are managed through the Ticket Types APIs.
- The total available quantity across ticket types must match the event's available ticket inventory.

### Get all events — GET `/events`

Response:

```json
{
  "success": true,
  "data": [
    {
      "id": "EVENT_ID",
      "title": "Music Festival",
      "location": "Cairo",
      "price": 500,
      "availableTickets": 100
    }
  ]
}
```

### Get one event — GET `/events/:id`

Returns the details of one event.

### Update event — PUT `/events/:id`

Uses the same event fields as Create Event. The backend validates the updated information.

### Delete event — DELETE `/events/:id`

Deletes an event if the requesting organizer is authorized to do so.

## 6. Ticket Types APIs

Ticket types allow organizers to create different ticket categories for an event, each with its own price and available quantity.

Examples:
- VIP
- Regular
- Economy

These are examples, not mandatory fixed categories. Organizers define the categories available for their events.

| Method | Endpoint                        | Purpose              | Access                  |
|---     |---                              |---                   |---                      |
| POST   | `/events/:eventId/ticket-types` | Create a ticket type | Event owner / Organizer |
| GET    | `/events/:eventId/ticket-types` | Get ticket types for an event | Public         |
| GET    | `/ticket-types/:id`             | Get one ticket type  | Public                  |
| PUT    | `/ticket-types/:id`             | Update a ticket type | Event owner / Organizer |
| DELETE | `/ticket-types/:id`             | Delete a ticket type | Event owner / Organizer |

### Create ticket type — POST `/events/:eventId/ticket-types`

Request:

```json
{
  "name": "VIP",
  "description": "VIP access with premium seating",
  "price": 1000,
  "availableTickets": 20
}
```

Response:

```json
{
  "success": true,
  "message": "Ticket type created successfully",
  "data": {
    "id": "TICKET_TYPE_ID",
    "eventId": "EVENT_ID",
    "name": "VIP",
    "description": "VIP access with premium seating",
    "price": 1000,
    "availableTickets": 20
  }
}
```

### Get ticket types — GET `/events/:eventId/ticket-types`

Response:

```json
{
  "success": true,
  "data": [
    {
      "id": "VIP_TYPE_ID",
      "name": "VIP",
      "price": 1000,
      "availableTickets": 20
    },
    {
      "id": "REGULAR_TYPE_ID",
      "name": "Regular",
      "price": 500,
      "availableTickets": 80
    }
  ]
}
```

### Update ticket type — PUT `/ticket-types/:id`

Updates the name, description, price, or available ticket quantity.

### Delete ticket type — DELETE `/ticket-types/:id`

Deletes a ticket type if it has no existing bookings or issued tickets.

## 7. Booking APIs

| Method                         | Endpoint               | Purpose | Access |
|---                             |---                     |---            |---|
| POST | `/bookings`             | Book tickets           | Attendee        |
| GET  | `/bookings/my-bookings` | View my bookings       | Attendee        |
| GET  | `/bookings/:id`         | View one booking       | Authorized user |
| PUT  | `/bookings/:id/cancel`  | Cancel a booking       | Authorized user |
| GET  | `/events/:eventId/bookings`| View bookings for an event | Event owner / Organizer |

### Create booking — POST `/bookings`

The attendee must select an event, a ticket type, and the quantity.

Request:

```json
{
  "eventId": "EVENT_ID",
  "ticketTypeId": "TICKET_TYPE_ID",
  "quantity": 2
}
```

Response:

```json
{
  "success": true,
  "message": "Booking created successfully",
  "data": {
    "id": "BOOKING_ID",
    "eventId": "EVENT_ID",
    "ticketTypeId": "TICKET_TYPE_ID",
    "quantity": 2,
    "totalPrice": 2000,
    "status": "confirmed"
  }
}
```

### Booking rules

The backend must:

1. Verify that the event exists.
2. Verify that the selected ticket type belongs to that event.
3. Check that the requested quantity is available.
4. Calculate the total price using the selected ticket type's price.
5. Create the booking.
6. Reduce the ticket type's available quantity.
7. Reduce the event's total available ticket quantity.
8. Generate individual tickets for the booking.

If there are insufficient tickets, the backend must return HTTP `409 Conflict`.

### View my bookings — GET `/bookings/my-bookings`

Returns all bookings belonging to the authenticated attendee.

### View one booking — GET `/bookings/:id`

Returns booking details if the requesting user is authorized.

### Cancel booking — PUT `/bookings/:id/cancel`

Cancels a booking if cancellation is allowed.

When a booking is successfully cancelled:
- Its status changes to `cancelled`.
- Its issued tickets become `cancelled`.
- Its ticket quantities are returned to the corresponding ticket type and event inventory.

The cancellation and inventory updates must be performed consistently.

### View event bookings — GET `/events/:eventId/bookings`

Returns the bookings associated with an event for its authorized organizer.

## 8. Ticket APIs

Each ticket represents one individual ticket issued as part of a booking.

| Method | Endpoint | Purpose | Access |
|---|---|---|---|
| GET | `/tickets/my-tickets` | View my tickets | Attendee |
| GET | `/tickets/:id` | View one ticket | Authorized user |
| PUT | `/tickets/:id/check-in` | Mark a ticket as used | Event owner / Organizer |

### Ticket generation

After a booking is successfully created, the backend generates one individual ticket for each booked quantity.

For example, a booking with quantity `2` generates two separate tickets.

Each ticket must contain:
- Unique ticket code
- Booking ID
- Event ID
- Attendee ID
- Ticket type ID
- Ticket status

### Ticket status

Allowed values:

- `valid`
- `used`
- `cancelled`

Newly generated tickets have the status `valid`.

### Check-in — PUT `/tickets/:id/check-in`

Marks a valid ticket as used when the attendee enters the event.

A cancelled or already-used ticket cannot be checked in again.

Response:

```json
{
  "success": true,
  "message": "Ticket checked in successfully",
  "data": {
    "id": "TICKET_ID",
    "ticketCode": "TICKET-12345",
    "status": "used"
  }
}
```

## 9. User APIs

| Method | Endpoint | Purpose | Access |
|---|---|---|---|
| GET | `/users/me` | View my profile | Authenticated |
| PUT | `/users/me` | Update my profile | Authenticated |

### View profile — GET `/users/me`

Returns the authenticated user's profile.

### Update profile — PUT `/users/me`

Allows the authenticated user to update permitted profile information, such as name and email.

## 10. Database model relationships

The backend uses the following Mongoose models:

### User
Stores:
- name
- email
- password
- role

### Event
Stores:
- title
- description
- location
- price
- availableTickets
- startDate
- endDate
- organizer (User reference)

### TicketType
Stores:
- name
- description
- price
- availableTickets
- event (Event reference)

### Booking
Stores:
- attendee (User reference)
- event (Event reference)
- quantity
- totalPrice
- status

### Ticket
Stores:
- ticketCode
- booking (Booking reference)
- event (Event reference)
- attendee (User reference)
- ticketType (TicketType reference)
- status

## 11. Standard response format

Successful response:

```json
{
  "success": true,
  "message": "Operation successful",
  "data": {}
}
```

Error response:

```json
{
  "success": false,
  "message": "Something went wrong",
  "errors": []
}
```

## 12. HTTP status codes

| Status | Meaning |
|---|---|
| 200 | Request successful |
| 201 | Resource created |
| 400 | Invalid request data |
| 401 | Not authenticated |
| 403 | Not authorized |
| 404 | Resource not found |
| 409 | Conflict, such as insufficient tickets |
| 500 | Internal server error |

## 13. Responsibilities

**Backend team**
- Implement the endpoints.
- Validate incoming data.
- Apply authentication and authorization.
- Read and write data in MongoDB.
- Manage event and ticket type inventory.
- Calculate booking prices.
- Generate individual tickets.
- Handle cancellations and check-ins.
- Return responses according to this contract.

**Organizer frontend team**
- Use the agreed event management endpoints.
- Create and manage events.
- Create and manage ticket types.
- View bookings for their events.
- Check in valid tickets.
- Send requests using the agreed field names.

**Attendee frontend team**
- Browse available events.
- View event ticket types and prices.
- Select a ticket type and quantity.
- Create and cancel bookings.
- View bookings and individual tickets.
- Send requests using the agreed field names.

## 14. Features not included yet

The following functionality is not defined in this version:

- Payment processing and refunds.
- User reporting or event flagging (`Flag.js`).
- Organizer account approval or registration workflow.
- Detailed cancellation policies and deadlines.
- Ticket transfer between users.

These features require further team agreement before implementation.

## 15. Important team agreement

Before implementation, both frontend teams and the backend team must review this document.

Any change to an endpoint, field name, request format, response format, or authentication rule must be agreed upon and communicated to all teams.

**Version 2.0 introduces ticket categories and individual ticket generation while keeping the shared backend and the two separate frontends.**