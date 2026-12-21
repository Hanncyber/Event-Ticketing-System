const mongoose = require("mongoose");
const ensureUserIndexes = require("./userIndexes");

const connectDB = async () => {
    if (!process.env.MONGO_URI) {
        throw new Error("MONGO_URI is not configured");
    }

    try {
        const connection = await mongoose.connect(
            process.env.MONGO_URI
        );
        await ensureUserIndexes();

        console.log(
            `MongoDB connected: ${connection.connection.host}`
        );

        return connection;
    } catch (error) {
        console.error(
            "MongoDB connection failed:",
            error.message
        );

        throw error;
    }
};

module.exports = connectDB;
