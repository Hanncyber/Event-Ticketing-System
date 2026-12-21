const { after, before, test } = require("node:test");
const assert = require("node:assert/strict");
const { createServer } = require("node:http");
const { randomBytes } = require("node:crypto");
const mongoose = require("mongoose");

process.env.JWT_SECRET = randomBytes(32).toString("hex");

const app = require("../app");
const User = require("../shared/models/users");
const ensureUserIndexes = require("../shared/config/userIndexes");
let server;
let baseUrl;

before(async () => {
    server = createServer(app);
    await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
    baseUrl = "http://127.0.0.1:" + server.address().port;
});

after(async () => {
    await new Promise((resolve) => server.close(resolve));
});

async function post(path, data) {
    const response = await fetch(baseUrl + "/api/auth/" + path, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
    });
    return { status: response.status, body: await response.json() };
}

test("an email can register once per role and sign in to each role independently", async ({ mock }) => {
    const users = new Map();
    const key = ({ email, role }) => email + ":" + role;

    mock.method(User, "exists", async (filter) => users.has(key(filter)));
    mock.method(User, "create", async (data) => {
        if (users.has(key(data))) {
            throw Object.assign(new Error("Duplicate fixture"), {
                code: 11000,
                keyPattern: { email: 1, role: 1 },
            });
        }
        const user = { ...data, _id: new mongoose.Types.ObjectId() };
        users.set(key(data), user);
        return user;
    });
    mock.method(User, "findOne", (filter) => ({ select: async () => users.get(key(filter)) }));

    const email = "shared@example.test";
    const attendee = { name: "Attendee", email: " Shared@EXAMPLE.test ", password: "attendee-password" };
    const organizer = { name: "Organizer", email, password: "organizer-password", role: "organizer" };
    const attendeeRegistration = await post("register", attendee);
    const organizerRegistration = await post("register", organizer);
    assert.equal(attendeeRegistration.status, 201);
    assert.equal(organizerRegistration.status, 201);
    assert.equal(attendeeRegistration.body.data.user.email, email);
    assert.notEqual(attendeeRegistration.body.data.user.id, organizerRegistration.body.data.user.id);

    for (const account of [attendee, organizer]) {
        const duplicate = await post("register", account);
        assert.equal(duplicate.status, 409);
        assert.equal(duplicate.body.code, "EMAIL_EXISTS");

        const login = await post("login", { email, password: account.password, role: account.role });
        assert.equal(login.status, 200);
        assert.equal(login.body.data.user.role, account.role ?? "attendee");
    }

    const wrongRole = await post("login", { email, password: attendee.password, role: "organizer" });
    assert.equal(wrongRole.status, 401);
    const invalidRole = await post("login", { email, password: attendee.password, role: "admin" });
    assert.equal(invalidRole.status, 400);

    const sameRole = { ...organizer, email: "organizer-only@example.test" };
    const registrations = await Promise.all([post("register", sameRole), post("register", sameRole)]);
    assert.deepEqual(registrations.map(({ status }) => status).sort(), [201, 409]);
    const legacyLogin = await post("login", { email: sameRole.email, password: sameRole.password });
    assert.equal(legacyLogin.body.data.user.role, "organizer");
});

test("index migration creates the compound constraint before dropping only the old constraint", async ({ mock }) => {
    assert.ok(User.schema.indexes().some(([keys, options]) =>
        keys.email === 1 && keys.role === 1 && options.unique === true,
    ));

    const operations = [];
    mock.method(User, "createIndexes", async () => operations.push("create"));
    mock.method(User, "listIndexes", async () => [
        { name: "email_1", key: { email: 1 }, unique: true },
        { name: "email_1_role_1", key: { email: 1, role: 1 }, unique: true },
        { name: "name_1", key: { name: 1 } },
    ]);
    mock.method(User.collection, "dropIndex", async (name) => operations.push("drop:" + name));
    await ensureUserIndexes();
    assert.deepEqual(operations, ["create", "drop:email_1"]);
});
