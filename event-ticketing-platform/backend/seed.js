const fs = require("fs");
const path = require("path");
const dotenv = require("dotenv");
const bcrypt = require("bcryptjs");
const mongoose = require("mongoose");

// Load .env from backend/ or repo root (same lookup as server.js)
const backendEnvPath = path.resolve(__dirname, ".env");
const rootEnvPath = path.resolve(__dirname, "../../.env");
dotenv.config({
    path: fs.existsSync(backendEnvPath) ? backendEnvPath : rootEnvPath,
});

const connectDB = require("./shared/config/database");
const User = require("./shared/models/users");
const Event = require("./shared/models/events");
const Booking = require("./shared/models/bookings");
const Ticket = require("./shared/models/tickets");
const { generateQrCode } = require("./shared/utils/qrCode");

const SALT_ROUNDS = 10;
const DEMO_PASSWORD = "password123";

const findOrCreateUser = async ({ name, email, role }) => {
    let user = await User.findOne({ email, role });

    if (!user) {
        const hashedPassword = await bcrypt.hash(DEMO_PASSWORD, SALT_ROUNDS);
        user = await User.create({
            name,
            email,
            password: hashedPassword,
            role,
        });
    }

    return user;
};

const seedDatabase = async () => {
    await connectDB();

    // 1. Create (or reuse) 1 demo organizer and 1 demo attendee
    const organizer = await findOrCreateUser({
        name: "Demo Organizer",
        email: "organizer@example.com",
        role: "organizer",
    });

    const attendee = await findOrCreateUser({
        name: "Demo Attendee",
        email: "attendee@example.com",
        role: "attendee",
    });

    // 2. Create (or reuse) 1 sample event
    let event = await Event.findOne({
        title: "Tech Summit 2026",
        organizer: organizer._id,
    });

    if (!event) {
        event = await Event.create({
            title: "Tech Summit 2026",
            description: "Annual technology conference with talks and workshops.",
            category: "Tech",
            date: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000), // 30 days from now
            venue: "Cairo Convention Hall",
            imageUrl: "https://images.unsplash.com/photo-1540575467063-178a50c2df87",
            organizer: organizer._id,
            status: "active",
            ticketTypes: [
                { name: "VIP", price: 500, quantity: 50, sold: 1 },
                { name: "Regular", price: 200, quantity: 200, sold: 0 },
            ],
        });
    }

    const vipType = event.ticketTypes.find((t) => t.name === "VIP");

    // 3. Create (or reuse) 1 sample confirmed booking
    let booking = await Booking.findOne({
        user: attendee._id,
        event: event._id,
    });

    if (!booking) {
        booking = await Booking.create({
            user: attendee._id,
            event: event._id,
            items: [
                {
                    ticketTypeId: vipType._id,
                    ticketType: vipType.name,
                    quantity: 1,
                    price: vipType.price,
                },
            ],
            totalPrice: vipType.price,
            status: "confirmed",
        });
    }

    // 4. Create (or reuse) 1 sample valid ticket with QR code
    let ticket = await Ticket.findOne({ booking: booking._id });

    if (!ticket) {
        ticket = await Ticket.create({
            booking: booking._id,
            event: event._id,
            user: attendee._id,
            ticketTypeId: vipType._id,
            ticketType: vipType.name,
            qrCode: generateQrCode(),
            status: "valid",
        });
    }

    // 5. Create (or reuse) 1 sample PAST event + confirmed booking (for testing reviews)
    let pastEvent = await Event.findOne({
        title: "Cairo JS Meetup 2026",
        organizer: organizer._id,
    });

    if (!pastEvent) {
        pastEvent = await Event.create({
            title: "Cairo JS Meetup 2026",
            description: "Past JavaScript community meetup for testing event reviews.",
            category: "Tech",
            date: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000), // 7 days ago
            venue: "Downtown Tech Hub",
            imageUrl: "https://images.unsplash.com/photo-1515187029135-18ee286d815b",
            organizer: organizer._id,
            status: "completed",
            ticketTypes: [
                { name: "Standard", price: 100, quantity: 50, sold: 1 },
            ],
        });
    }

    const pastStandardType = pastEvent.ticketTypes.find(
        (t) => t.name === "Standard"
    );

    let pastBooking = await Booking.findOne({
        user: attendee._id,
        event: pastEvent._id,
    });

    if (!pastBooking) {
        pastBooking = await Booking.create({
            user: attendee._id,
            event: pastEvent._id,
            items: [
                {
                    ticketTypeId: pastStandardType._id,
                    ticketType: pastStandardType.name,
                    quantity: 1,
                    price: pastStandardType.price,
                },
            ],
            totalPrice: pastStandardType.price,
            status: "confirmed",
        });
    }

    console.log("\nSeed complete! Ready-to-use demo data:");
    console.log("--------------------------------------");
    console.log(`Organizer     : organizer@example.com / ${DEMO_PASSWORD} (id: ${organizer._id})`);
    console.log(`Attendee      : attendee@example.com  / ${DEMO_PASSWORD} (id: ${attendee._id})`);
    console.log(`Upcoming Event: ${event._id} (Tech Summit 2026 - future)`);
    console.log(`Past Event    : ${pastEvent._id} (Cairo JS Meetup 2026 - ready for reviews)`);
    console.log(`Booking ID    : ${booking._id}`);
    console.log(`Ticket ID     : ${ticket._id}`);
    console.log(`QR Code       : ${ticket.qrCode}`);
    console.log("--------------------------------------\n");
};

seedDatabase()
    .catch((error) => {
        console.error("Seed failed:", error.message);
        process.exitCode = 1;
    })
    .finally(async () => {
        await mongoose.disconnect();
    });
