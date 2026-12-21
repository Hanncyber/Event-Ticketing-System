const { describe, it, before, after, afterEach, mock } = require("node:test");
const assert = require("node:assert/strict");
const http = require("node:http");
const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");

process.env.JWT_SECRET = process.env.JWT_SECRET || "test-secret-for-organizer-suite";

const app = require("../app");
const swaggerSpec = require("../shared/config/swagger");
const User = require("../shared/models/users");
const Event = require("../shared/models/events");
const Booking = require("../shared/models/bookings");
const Ticket = require("../shared/models/tickets");
const Review = require("../shared/models/reviews");
const Flag = require("../shared/models/flags");

// Controlled test fixture IDs
const ORG_A_ID = new mongoose.Types.ObjectId("65f1a2b3c4d5e6f7a8b9c001");
const ORG_B_ID = new mongoose.Types.ObjectId("65f1a2b3c4d5e6f7a8b9c002");
const ATTENDEE_1_ID = new mongoose.Types.ObjectId("65f1a2b3c4d5e6f7a8b9c003");
const ATTENDEE_2_ID = new mongoose.Types.ObjectId("65f1a2b3c4d5e6f7a8b9c004");
const EVENT_A1_ID = new mongoose.Types.ObjectId("65f1a2b3c4d5e6f7a8b9c011");
const EVENT_A2_ID = new mongoose.Types.ObjectId("65f1a2b3c4d5e6f7a8b9c012");
const EVENT_B1_ID = new mongoose.Types.ObjectId("65f1a2b3c4d5e6f7a8b9c013");
const VIP_TYPE_ID = new mongoose.Types.ObjectId("65f1a2b3c4d5e6f7a8b9c021");
const REG_TYPE_ID = new mongoose.Types.ObjectId("65f1a2b3c4d5e6f7a8b9c022");
const BOOKING_1_ID = new mongoose.Types.ObjectId("65f1a2b3c4d5e6f7a8b9c031");
const BOOKING_B_ID = new mongoose.Types.ObjectId("65f1a2b3c4d5e6f7a8b9c032");
const FLAG_1_ID = new mongoose.Types.ObjectId("65f1a2b3c4d5e6f7a8b9c041");

const USERS = {
    [String(ORG_A_ID)]: {
        _id: ORG_A_ID,
        name: "Organizer A",
        email: "orga@example.com",
        role: "organizer",
    },
    [String(ORG_B_ID)]: {
        _id: ORG_B_ID,
        name: "Organizer B",
        email: "orgb@example.com",
        role: "organizer",
    },
    [String(ATTENDEE_1_ID)]: {
        _id: ATTENDEE_1_ID,
        name: "Salma Hassan",
        email: "salma@example.com",
        role: "attendee",
    },
    [String(ATTENDEE_2_ID)]: {
        _id: ATTENDEE_2_ID,
        name: "Omar Adel",
        email: "omar@example.com",
        role: "attendee",
    },
};

const signToken = (user) =>
    jwt.sign({ id: String(user._id), role: user.role }, process.env.JWT_SECRET, {
        algorithm: "HS256",
        expiresIn: "1h",
    });

const ORG_A_TOKEN = signToken(USERS[String(ORG_A_ID)]);
const ATTENDEE_TOKEN = signToken(USERS[String(ATTENDEE_1_ID)]);

// Helper to create a chainable Mongoose-like query mock
const makeQueryChain = (result) => {
    const chain = {
        calls: {},
        select(fields) {
            this.calls.select = fields;
            return this;
        },
        sort(spec) {
            this.calls.sort = spec;
            return this;
        },
        skip(n) {
            this.calls.skip = n;
            return this;
        },
        limit(n) {
            this.calls.limit = n;
            return this;
        },
        populate(path, fields) {
            this.calls.populate = this.calls.populate || [];
            this.calls.populate.push({ path, fields });
            return this;
        },
        lean() {
            return Promise.resolve(result);
        },
        then(resolve, reject) {
            return Promise.resolve(result).then(resolve, reject);
        },
    };
    return chain;
};

let server;
let baseUrl;

const apiRequest = async (path, { method = "GET", token = ORG_A_TOKEN, body } = {}) => {
    const headers = {};
    if (token) headers.Authorization = `Bearer ${token}`;
    if (body !== undefined) headers["Content-Type"] = "application/json";

    const response = await fetch(`${baseUrl}${path}`, {
        method,
        headers,
        body: body !== undefined ? JSON.stringify(body) : undefined,
    });

    const json = await response.json();
    return { status: response.status, json };
};

const assertNoPasswordKey = (obj) => {
    const serialized = JSON.stringify(obj);
    assert.equal(
        serialized.includes('"password"'),
        false,
        `Response leaked a password field: ${serialized}`
    );
};

before(async () => {
    server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
    const { port } = server.address();
    baseUrl = `http://127.0.0.1:${port}`;
});

after(async () => {
    await new Promise((resolve) => server.close(resolve));
});

afterEach(() => {
    mock.restoreAll();
});

const mockUserAuthLookup = () => {
    mock.method(User, "findById", (id) => {
        const user = USERS[String(id)] || null;
        return makeQueryChain(user);
    });
};

// =====================================================================
// 1. AUTHENTICATION, ROLE ENFORCEMENT & INPUT VALIDATION
// =====================================================================

describe("Auth, role checks, and input validation", () => {
    it("rejects unauthenticated requests with 401 NO_TOKEN", async () => {
        const { status, json } = await apiRequest("/api/organizer/dashboard", { token: null });
        assert.equal(status, 401);
        assert.equal(json.code, "NO_TOKEN");
    });

    it("rejects attendee tokens on organizer endpoints with 403 FORBIDDEN", async () => {
        mockUserAuthLookup();
        const endpoints = [
            "/api/organizer/bookings",
            `/api/organizer/bookings/${BOOKING_1_ID}`,
            `/api/organizer/events/${EVENT_A1_ID}/bookings`,
            `/api/organizer/events/${EVENT_A1_ID}/attendees`,
            "/api/organizer/flags",
            "/api/organizer/dashboard",
            `/api/organizer/events/${EVENT_A1_ID}/analytics`,
        ];

        for (const endpoint of endpoints) {
            const { status, json } = await apiRequest(endpoint, { token: ATTENDEE_TOKEN });
            assert.equal(status, 403, `Expected 403 on ${endpoint}`);
            assert.equal(json.code, "FORBIDDEN");
        }
    });

    it("rejects malformed ObjectIds in path and query params with 400 INVALID_ID", async () => {
        mockUserAuthLookup();

        const badUrls = [
            "/api/organizer/events/not-an-id/bookings",
            "/api/organizer/events/not-an-id/attendees",
            "/api/organizer/events/not-an-id/analytics",
            "/api/organizer/bookings/not-an-id",
            "/api/organizer/bookings?eventId=not-an-id",
            "/api/organizer/flags?eventId=not-an-id",
        ];

        for (const url of badUrls) {
            const { status, json } = await apiRequest(url);
            assert.equal(status, 400, `Expected 400 on ${url}`);
            assert.equal(json.code, "INVALID_ID");
        }
    });

    it("rejects malformed pagination and status filters with 400 VALIDATION_ERROR", async () => {
        mockUserAuthLookup();

        const badBookings = await apiRequest(
            `/api/organizer/events/${EVENT_A1_ID}/bookings?page=0&limit=101&status=paid`
        );
        assert.equal(badBookings.status, 400);
        assert.equal(badBookings.json.code, "VALIDATION_ERROR");
        assert.equal(badBookings.json.errors.length, 3);
        assert.deepEqual(
            badBookings.json.errors.map((e) => e.field).sort(),
            ["limit", "page", "status"]
        );

        const badRoster = await apiRequest(
            `/api/organizer/events/${EVENT_A1_ID}/attendees?page=abc&bookingStatus=unknown&checkInStatus=maybe`
        );
        assert.equal(badRoster.status, 400);
        assert.equal(badRoster.json.code, "VALIDATION_ERROR");
        assert.deepEqual(
            badRoster.json.errors.map((e) => e.field).sort(),
            ["bookingStatus", "checkInStatus", "page"]
        );

        const badFlags = await apiRequest("/api/organizer/flags?type=invalid_type&limit=-1");
        assert.equal(badFlags.status, 400);
        assert.equal(badFlags.json.code, "VALIDATION_ERROR");
        assert.deepEqual(
            badFlags.json.errors.map((e) => e.field).sort(),
            ["limit", "type"]
        );
    });

    it("rejects client-supplied flaggedBy and invalid flag payloads with 400 VALIDATION_ERROR", async () => {
        mockUserAuthLookup();

        const { status, json } = await apiRequest("/api/organizer/flags", {
            method: "POST",
            body: {
                flaggedBy: String(ORG_B_ID),
                eventId: "bad-id",
                flaggedUserId: "bad-id",
                type: "not_a_type",
                reason: "   ",
            },
        });

        assert.equal(status, 400);
        assert.equal(json.code, "VALIDATION_ERROR");
        assert.deepEqual(
            json.errors.map((e) => e.field).sort(),
            ["eventId", "flaggedBy", "flaggedUserId", "reason", "type"]
        );
    });
});

// =====================================================================
// 2. BOOKINGS & OWNERSHIP ISOLATION
// =====================================================================

describe("Organizer bookings endpoints", () => {
    it("returns paginated, status-filtered bookings only for organizer-owned event and omits passwords", async () => {
        mockUserAuthLookup();

        const eventFixture = {
            _id: EVENT_A1_ID,
            title: "Tech Summit 2026",
            date: new Date("2026-12-20T18:00:00.000Z"),
            venue: "Cairo Hall",
            status: "active",
        };
        const bookingFixture = {
            _id: BOOKING_1_ID,
            user: { _id: ATTENDEE_1_ID, name: "Salma Hassan", email: "salma@example.com" },
            event: eventFixture,
            items: [{ ticketTypeId: VIP_TYPE_ID, ticketType: "VIP", quantity: 2, price: 500 }],
            totalPrice: 1000,
            status: "confirmed",
        };

        let capturedEventFilter;
        mock.method(Event, "findOne", (filter) => {
            capturedEventFilter = filter;
            return makeQueryChain(eventFixture);
        });

        let capturedBookingFilter;
        const bookingChain = makeQueryChain([bookingFixture]);
        mock.method(Booking, "find", (filter) => {
            capturedBookingFilter = filter;
            return bookingChain;
        });
        mock.method(Booking, "countDocuments", () => Promise.resolve(3));

        const { status, json } = await apiRequest(
            `/api/organizer/events/${EVENT_A1_ID}/bookings?status=confirmed&page=2&limit=1`
        );

        assert.equal(status, 200);
        assert.equal(json.success, true);
        assert.equal(String(capturedEventFilter.organizer), String(ORG_A_ID));
        assert.equal(capturedBookingFilter.status, "confirmed");
        assert.equal(bookingChain.calls.skip, 1);
        assert.equal(bookingChain.calls.limit, 1);
        assert.deepEqual(json.data.pagination, {
            page: 2,
            limit: 1,
            total: 3,
            totalPages: 3,
        });
        assert.equal(json.data.bookings.length, 1);
        assert.equal(
            bookingChain.calls.populate.find((p) => p.path === "user").fields,
            "_id name email"
        );
        assertNoPasswordKey(json);
    });

    it("blocks cross-organizer access to another organizer's event bookings with 404 NOT_FOUND", async () => {
        mockUserAuthLookup();
        mock.method(Event, "findOne", () => makeQueryChain(null));

        const { status, json } = await apiRequest(
            `/api/organizer/events/${EVENT_B1_ID}/bookings`
        );
        assert.equal(status, 404);
        assert.equal(json.code, "NOT_FOUND");
    });

    it("returns booking details + tickets for owned event and blocks rival organizer's booking", async () => {
        mockUserAuthLookup();

        // Case 1: Owned booking succeeds
        mock.method(Booking, "findById", () =>
            makeQueryChain({
                _id: BOOKING_1_ID,
                user: { _id: ATTENDEE_1_ID, name: "Salma Hassan", email: "salma@example.com" },
                event: {
                    _id: EVENT_A1_ID,
                    title: "Tech Summit 2026",
                    date: new Date("2026-12-20T18:00:00.000Z"),
                    venue: "Cairo Hall",
                    status: "active",
                    organizer: ORG_A_ID,
                },
                items: [{ ticketTypeId: VIP_TYPE_ID, ticketType: "VIP", quantity: 1, price: 500 }],
                totalPrice: 500,
                status: "confirmed",
            })
        );
        mock.method(Ticket, "find", () =>
            makeQueryChain([
                {
                    _id: new mongoose.Types.ObjectId(),
                    ticketTypeId: VIP_TYPE_ID,
                    ticketType: "VIP",
                    qrCode: "TKT-A9F3C1E2B4D87610",
                    status: "valid",
                    checkedInAt: null,
                },
            ])
        );

        const ownRes = await apiRequest(`/api/organizer/bookings/${BOOKING_1_ID}`);
        assert.equal(ownRes.status, 200);
        assert.equal(ownRes.json.data.tickets.length, 1);
        assert.equal(ownRes.json.data.booking.event.organizer, undefined);
        assertNoPasswordKey(ownRes.json);

        // Case 2: Booking belonging to Organizer B's event returns 404
        mock.restoreAll();
        mockUserAuthLookup();
        mock.method(Booking, "findById", () =>
            makeQueryChain({
                _id: BOOKING_B_ID,
                user: { _id: ATTENDEE_2_ID, name: "Omar Adel", email: "omar@example.com" },
                event: {
                    _id: EVENT_B1_ID,
                    title: "Other Org Event",
                    organizer: ORG_B_ID,
                },
            })
        );

        const foreignRes = await apiRequest(`/api/organizer/bookings/${BOOKING_B_ID}`);
        assert.equal(foreignRes.status, 404);
        assert.equal(foreignRes.json.code, "NOT_FOUND");
    });

    it("lists global organizer bookings scoped exclusively to owned events", async () => {
        mockUserAuthLookup();
        mock.method(Event, "find", (filter) => {
            assert.equal(String(filter.organizer), String(ORG_A_ID));
            return makeQueryChain([{ _id: EVENT_A1_ID }, { _id: EVENT_A2_ID }]);
        });

        let capturedFilter;
        mock.method(Booking, "find", (filter) => {
            capturedFilter = filter;
            return makeQueryChain([]);
        });
        mock.method(Booking, "countDocuments", () => Promise.resolve(0));

        const { status, json } = await apiRequest("/api/organizer/bookings?page=1&limit=10");
        assert.equal(status, 200);
        assert.equal(capturedFilter.event.$in.length, 2);
        assert.deepEqual(json.data.pagination, { page: 1, limit: 10, total: 0, totalPages: 0 });
    });
});

// =====================================================================
// 3. ATTENDEE ROSTER & FLAGGING
// =====================================================================

describe("Attendee roster and attendee flagging", () => {
    it("builds attendee roster with safe user projection, filters, and confirmedBookingValue", async () => {
        mockUserAuthLookup();
        mock.method(Event, "findOne", () =>
            makeQueryChain({
                _id: EVENT_A1_ID,
                title: "Tech Summit 2026",
                date: new Date("2026-12-20T18:00:00.000Z"),
                venue: "Cairo Hall",
                status: "active",
            })
        );

        const bookingChain = makeQueryChain([
            {
                _id: BOOKING_1_ID,
                user: { _id: ATTENDEE_1_ID, name: "Salma Hassan", email: "salma@example.com" },
                items: [{ ticketTypeId: VIP_TYPE_ID, ticketType: "VIP", quantity: 2, price: 500 }],
                totalPrice: 1000,
                status: "confirmed",
                createdAt: "2026-12-14T12:00:00.000Z",
            },
            {
                _id: new mongoose.Types.ObjectId(),
                user: { _id: ATTENDEE_2_ID, name: "Omar Adel", email: "omar@example.com" },
                items: [{ ticketTypeId: REG_TYPE_ID, ticketType: "Regular", quantity: 1, price: 200 }],
                totalPrice: 200,
                status: "confirmed",
                createdAt: "2026-12-14T13:00:00.000Z",
            },
        ]);
        mock.method(Booking, "find", () => bookingChain);
        mock.method(Ticket, "find", () =>
            makeQueryChain([
                { user: ATTENDEE_1_ID, status: "used", checkedInAt: "2026-12-14T18:00:00.000Z" },
                { user: ATTENDEE_1_ID, status: "valid", checkedInAt: null },
                { user: ATTENDEE_2_ID, status: "valid", checkedInAt: null },
            ])
        );
        mock.method(Flag, "find", () => makeQueryChain([]));

        const { status, json } = await apiRequest(
            `/api/organizer/events/${EVENT_A1_ID}/attendees?bookingStatus=confirmed&checkInStatus=partial&search=salma&page=1&limit=10`
        );

        assert.equal(status, 200);
        assert.equal(json.data.attendees.length, 1);
        assert.equal(json.data.attendees[0].attendee.name, "Salma Hassan");
        assert.equal(json.data.attendees[0].bookingSummary.confirmedBookingValue, 1000);
        assert.equal(json.data.attendees[0].bookingSummary.totalTicketsBooked, 2);
        assert.equal(json.data.attendees[0].checkInStatus, "partial");
        assert.deepEqual(json.data.pagination, { page: 1, limit: 10, total: 1, totalPages: 1 });
        assert.equal(
            bookingChain.calls.populate.find((p) => p.path === "user").fields,
            "_id name email"
        );
        assertNoPasswordKey(json);
    });

    it("enforces flagging rules: valid flag, self-flag blocked, non-booked blocked, duplicate returns 409", async () => {
        mockUserAuthLookup();

        // 1. Self-flagging blocked
        mock.method(Event, "findOne", () =>
            makeQueryChain({ _id: EVENT_A1_ID, title: "Tech Summit 2026" })
        );
        const selfFlag = await apiRequest("/api/organizer/flags", {
            method: "POST",
            body: {
                eventId: String(EVENT_A1_ID),
                flaggedUserId: String(ORG_A_ID),
                type: "no_show",
                reason: "Self flag attempt",
            },
        });
        assert.equal(selfFlag.status, 400);
        assert.equal(selfFlag.json.code, "VALIDATION_ERROR");

        // 2. Non-booked user blocked
        mock.method(Booking, "exists", () => Promise.resolve(null));
        const notBooked = await apiRequest("/api/organizer/flags", {
            method: "POST",
            body: {
                eventId: String(EVENT_A1_ID),
                flaggedUserId: String(ATTENDEE_2_ID),
                type: "no_show",
                reason: "Never booked",
            },
        });
        assert.equal(notBooked.status, 400);
        assert.equal(notBooked.json.code, "NO_BOOKING_FOR_EVENT");

        // 3. Duplicate flag returns 409 DUPLICATE
        mock.restoreAll();
        mockUserAuthLookup();
        mock.method(Event, "findOne", () =>
            makeQueryChain({ _id: EVENT_A1_ID, title: "Tech Summit 2026" })
        );
        mock.method(Booking, "exists", () => Promise.resolve({ _id: BOOKING_1_ID }));
        mock.method(Flag, "exists", () => Promise.resolve({ _id: FLAG_1_ID }));

        const dupFlag = await apiRequest("/api/organizer/flags", {
            method: "POST",
            body: {
                eventId: String(EVENT_A1_ID),
                flaggedUserId: String(ATTENDEE_1_ID),
                type: "no_show",
                reason: "Did not show up",
            },
        });
        assert.equal(dupFlag.status, 409);
        assert.equal(dupFlag.json.code, "DUPLICATE");

        // 4. Valid flag succeeds with 201 and derives flaggedBy from req.user._id
        mock.restoreAll();
        mockUserAuthLookup();
        mock.method(Event, "findOne", () =>
            makeQueryChain({ _id: EVENT_A1_ID, title: "Tech Summit 2026" })
        );
        mock.method(Booking, "exists", () => Promise.resolve({ _id: BOOKING_1_ID }));
        mock.method(Flag, "exists", () => Promise.resolve(null));

        let createdPayload;
        mock.method(Flag, "create", (payload) => {
            createdPayload = payload;
            return Promise.resolve({ _id: FLAG_1_ID, ...payload });
        });
        mock.method(Flag, "findById", () =>
            makeQueryChain({
                _id: FLAG_1_ID,
                flaggedBy: { _id: ORG_A_ID, name: "Organizer A", email: "orga@example.com", role: "organizer" },
                flaggedUser: { _id: ATTENDEE_1_ID, name: "Salma Hassan", email: "salma@example.com", role: "attendee" },
                event: { _id: EVENT_A1_ID, title: "Tech Summit 2026", status: "active" },
                type: "no_show",
                reason: "Did not show up",
            })
        );

        const created = await apiRequest("/api/organizer/flags", {
            method: "POST",
            body: {
                eventId: String(EVENT_A1_ID),
                flaggedUserId: String(ATTENDEE_1_ID),
                type: "no_show",
                reason: "Did not show up",
            },
        });
        assert.equal(created.status, 201);
        assert.equal(String(createdPayload.flaggedBy), String(ORG_A_ID));
        assert.equal(created.json.data.flag.type, "no_show");
        assertNoPasswordKey(created.json);
    });
});

// =====================================================================
// 4. DASHBOARD & EVENT ANALYTICS FIXTURE MATH
// =====================================================================

describe("Organizer dashboard and event analytics calculations", () => {
    it("returns clean zeroed dashboard metrics when organizer has no events", async () => {
        mockUserAuthLookup();
        mock.method(Event, "find", () => makeQueryChain([]));

        const { status, json } = await apiRequest("/api/organizer/dashboard");
        assert.equal(status, 200);
        assert.deepEqual(json.data.summary, {
            events: { total: 0, active: 0, cancelled: 0, completed: 0 },
            inventory: { totalCapacity: 0, totalSold: 0, remainingTickets: 0, sellThroughRate: 0 },
            bookings: { total: 0, confirmed: 0, pending: 0, cancelled: 0, confirmedBookingValue: 0 },
            tickets: { total: 0, valid: 0, used: 0, cancelled: 0, checkInRate: 0 },
            reviews: { totalReviews: 0, averageRating: 0 },
            flags: { totalFlags: 0 },
        });
        assert.deepEqual(json.data.upcomingEvents, []);
        assert.deepEqual(json.data.recentBookings, []);
    });

    it("matches controlled fixture totals on GET /api/organizer/dashboard and labels booking value correctly", async () => {
        mockUserAuthLookup();

        const futureDate1 = new Date(Date.now() + 10 * 24 * 60 * 60 * 1000);
        const futureDate2 = new Date(Date.now() + 20 * 24 * 60 * 60 * 1000);
        const pastDate = new Date(Date.now() - 10 * 24 * 60 * 60 * 1000);

        mock.method(Event, "find", () =>
            makeQueryChain([
                {
                    _id: EVENT_A2_ID,
                    title: "Later Active Event",
                    category: "Music",
                    date: futureDate2,
                    venue: "Arena",
                    status: "active",
                    ticketTypes: [{ _id: REG_TYPE_ID, name: "Regular", price: 200, quantity: 100, sold: 25 }],
                },
                {
                    _id: EVENT_A1_ID,
                    title: "Sooner Active Event",
                    category: "Tech",
                    date: futureDate1,
                    venue: "Cairo Hall",
                    status: "active",
                    ticketTypes: [{ _id: VIP_TYPE_ID, name: "VIP", price: 500, quantity: 100, sold: 75 }],
                },
                {
                    _id: new mongoose.Types.ObjectId(),
                    title: "Cancelled Event",
                    category: "Tech",
                    date: pastDate,
                    venue: "Old Hall",
                    status: "cancelled",
                    ticketTypes: [{ _id: new mongoose.Types.ObjectId(), name: "Gen", price: 100, quantity: 50, sold: 0 }],
                },
            ])
        );

        let bookingFindCall = 0;
        mock.method(Booking, "find", () => {
            bookingFindCall += 1;
            if (bookingFindCall === 1) {
                return makeQueryChain([
                    { status: "confirmed", totalPrice: 10000 },
                    { status: "confirmed", totalPrice: 2500 },
                    { status: "pending", totalPrice: 1000 },
                    { status: "cancelled", totalPrice: 500 },
                ]);
            }
            return makeQueryChain([
                {
                    _id: BOOKING_1_ID,
                    user: { _id: ATTENDEE_1_ID, name: "Salma Hassan", email: "salma@example.com" },
                    event: { _id: EVENT_A1_ID, title: "Sooner Active Event", status: "active" },
                    totalPrice: 1000,
                    status: "confirmed",
                },
            ]);
        });
        mock.method(Ticket, "find", () =>
            makeQueryChain([
                { status: "valid" },
                { status: "valid" },
                { status: "valid" },
                { status: "used" },
                { status: "used" },
                { status: "cancelled" },
            ])
        );
        mock.method(Review, "find", () =>
            makeQueryChain([{ rating: 5 }, { rating: 4 }, { rating: 4 }])
        );
        mock.method(Flag, "countDocuments", () => Promise.resolve(2));

        const { status, json } = await apiRequest("/api/organizer/dashboard");
        assert.equal(status, 200);

        const { summary, upcomingEvents } = json.data;
        assert.deepEqual(summary.events, { total: 3, active: 2, cancelled: 1, completed: 0 });
        assert.deepEqual(summary.inventory, {
            totalCapacity: 250,
            totalSold: 100,
            remainingTickets: 150,
            sellThroughRate: 40,
        });
        assert.deepEqual(summary.bookings, {
            total: 4,
            confirmed: 2,
            pending: 1,
            cancelled: 1,
            confirmedBookingValue: 12500,
        });
        assert.equal(summary.bookings.revenue, undefined);
        assert.equal(summary.bookings.cashCollected, undefined);
        assert.deepEqual(summary.tickets, {
            total: 6,
            valid: 3,
            used: 2,
            cancelled: 1,
            checkInRate: 40,
        });
        assert.deepEqual(summary.reviews, { totalReviews: 3, averageRating: 4.33 });
        assert.deepEqual(summary.flags, { totalFlags: 2 });

        // Upcoming events sorted soonest first, excluding cancelled/past
        assert.equal(upcomingEvents.length, 2);
        assert.equal(upcomingEvents[0].title, "Sooner Active Event");
        assert.equal(upcomingEvents[1].title, "Later Active Event");
        assertNoPasswordKey(json);
    });

    it("matches controlled fixture totals on GET /api/organizer/events/:eventId/analytics", async () => {
        mockUserAuthLookup();

        mock.method(Event, "findOne", () =>
            makeQueryChain({
                _id: EVENT_A1_ID,
                title: "Tech Summit 2026",
                category: "Tech",
                date: new Date("2026-12-20T18:00:00.000Z"),
                venue: "Cairo Hall",
                status: "active",
                ticketTypes: [
                    { _id: VIP_TYPE_ID, name: "VIP", price: 500, quantity: 20, sold: 10 },
                    { _id: REG_TYPE_ID, name: "Regular", price: 200, quantity: 80, sold: 20 },
                ],
            })
        );

        mock.method(Booking, "find", () =>
            makeQueryChain([
                {
                    user: ATTENDEE_1_ID,
                    status: "confirmed",
                    totalPrice: 5000,
                    items: [{ ticketTypeId: VIP_TYPE_ID, quantity: 10, price: 500 }],
                },
                {
                    user: ATTENDEE_2_ID,
                    status: "confirmed",
                    totalPrice: 4000,
                    items: [{ ticketTypeId: REG_TYPE_ID, quantity: 20, price: 200 }],
                },
                {
                    user: ATTENDEE_2_ID,
                    status: "cancelled",
                    totalPrice: 500,
                    items: [{ ticketTypeId: VIP_TYPE_ID, quantity: 1, price: 500 }],
                },
            ])
        );
        mock.method(Ticket, "find", () =>
            makeQueryChain([
                { ticketTypeId: VIP_TYPE_ID, status: "used" },
                { ticketTypeId: VIP_TYPE_ID, status: "used" },
                { ticketTypeId: VIP_TYPE_ID, status: "used" },
                { ticketTypeId: VIP_TYPE_ID, status: "valid" },
                { ticketTypeId: VIP_TYPE_ID, status: "valid" },
                { ticketTypeId: REG_TYPE_ID, status: "valid" },
                { ticketTypeId: REG_TYPE_ID, status: "valid" },
                { ticketTypeId: REG_TYPE_ID, status: "valid" },
                { ticketTypeId: REG_TYPE_ID, status: "used" },
                { ticketTypeId: REG_TYPE_ID, status: "cancelled" },
            ])
        );
        mock.method(Review, "find", () =>
            makeQueryChain([{ rating: 5 }, { rating: 4 }])
        );
        mock.method(Flag, "countDocuments", () => Promise.resolve(1));

        const { status, json } = await apiRequest(
            `/api/organizer/events/${EVENT_A1_ID}/analytics`
        );
        assert.equal(status, 200);
        assert.deepEqual(json.data.inventory, {
            totalCapacity: 100,
            totalSold: 30,
            remainingTickets: 70,
            sellThroughRate: 30,
        });
        assert.deepEqual(json.data.bookings, {
            total: 3,
            confirmed: 2,
            pending: 0,
            cancelled: 1,
            uniqueActiveAttendees: 2,
            confirmedBookingValue: 9000,
        });
        assert.deepEqual(json.data.tickets, {
            total: 10,
            valid: 5,
            used: 4,
            cancelled: 1,
            checkInRate: 44.44,
        });

        const vipTier = json.data.ticketTypes.find((t) => t.name === "VIP");
        assert.equal(vipTier.remaining, 10);
        assert.equal(vipTier.sellThroughRate, 50);
        assert.equal(vipTier.confirmedBookingValue, 5000);
        assert.equal(vipTier.tickets.checkInRate, 60);
    });

    it("documents all 8 Person 2 endpoints in Swagger OpenAPI spec", () => {
        assert.ok(swaggerSpec.paths["/organizer/bookings"]?.get);
        assert.ok(swaggerSpec.paths["/organizer/bookings/{bookingId}"]?.get);
        assert.ok(swaggerSpec.paths["/organizer/events/{eventId}/bookings"]?.get);
        assert.ok(swaggerSpec.paths["/organizer/events/{eventId}/attendees"]?.get);
        assert.ok(swaggerSpec.paths["/organizer/flags"]?.post);
        assert.ok(swaggerSpec.paths["/organizer/flags"]?.get);
        assert.ok(swaggerSpec.paths["/organizer/dashboard"]?.get);
        assert.ok(swaggerSpec.paths["/organizer/events/{eventId}/analytics"]?.get);
    });
});

// =====================================================================
// 5. EXPIRED EVENTS & EXPIRED TICKET CHECK-IN RULES
// =====================================================================

describe("Expired events and expired ticket check-in rules", () => {
    it("rejects organizer ticket check-in with 409 TICKET_EXPIRED when event date has passed", async () => {
        mockUserAuthLookup();

        const pastDate = new Date(Date.now() - 24 * 60 * 60 * 1000);
        mock.method(Event, "findOne", () =>
            Promise.resolve({
                _id: EVENT_A1_ID,
                organizer: ORG_A_ID,
                status: "active",
                date: pastDate,
            })
        );

        const { status, json } = await apiRequest("/api/organizer/tickets/check-in", {
            method: "POST",
            body: {
                eventId: String(EVENT_A1_ID),
                qrCode: "TKT-A9F3C1E2B4D87610",
            },
        });

        assert.equal(status, 409);
        assert.equal(json.code, "TICKET_EXPIRED");
    });

    it("marks past active events as completed in organizer list and excludes them from status=active", async () => {
        mockUserAuthLookup();

        const pastDate = new Date(Date.now() - 24 * 60 * 60 * 1000);
        const futureDate = new Date(Date.now() + 10 * 24 * 60 * 60 * 1000);

        let capturedActiveFilter;
        mock.method(Event, "find", (filter) => {
            if (filter.status === "active") {
                capturedActiveFilter = filter;
                return Promise.resolve([
                    { _id: EVENT_A1_ID, title: "Upcoming", status: "active", date: futureDate },
                ]);
            }
            return Promise.resolve([
                { _id: EVENT_A1_ID, title: "Upcoming", status: "active", date: futureDate },
                { _id: EVENT_A2_ID, title: "Passed", status: "active", date: pastDate },
            ]);
        });

        const allRes = await apiRequest("/api/organizer/events");
        assert.equal(allRes.status, 200);
        assert.equal(allRes.json.data.events[0].status, "active");
        assert.equal(allRes.json.data.events[1].status, "completed");

        const activeRes = await apiRequest("/api/organizer/events?status=active");
        assert.equal(activeRes.status, 200);
        assert.ok(capturedActiveFilter.date.$gte instanceof Date);
        assert.equal(activeRes.json.data.events.length, 1);
    });

    it("counts past active events as completed on organizer dashboard instead of active", async () => {
        mockUserAuthLookup();

        const pastDate = new Date(Date.now() - 24 * 60 * 60 * 1000);
        const futureDate = new Date(Date.now() + 10 * 24 * 60 * 60 * 1000);

        mock.method(Event, "find", () =>
            makeQueryChain([
                { _id: EVENT_A1_ID, title: "Upcoming", status: "active", date: futureDate, ticketTypes: [] },
                { _id: EVENT_A2_ID, title: "Passed", status: "active", date: pastDate, ticketTypes: [] },
            ])
        );
        mock.method(Booking, "find", () => makeQueryChain([]));
        mock.method(Ticket, "find", () => makeQueryChain([]));
        mock.method(Review, "find", () => makeQueryChain([]));
        mock.method(Flag, "countDocuments", () => Promise.resolve(0));

        const { status, json } = await apiRequest("/api/organizer/dashboard");
        assert.equal(status, 200);
        assert.deepEqual(json.data.summary.events, {
            total: 2,
            active: 1,
            cancelled: 0,
            completed: 1,
        });
    });
});
