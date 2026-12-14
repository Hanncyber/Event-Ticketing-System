const fs = require("fs");
const path = require("path");
const dotenv = require("dotenv");

const backendEnvPath = path.resolve(__dirname, ".env");
const rootEnvPath = path.resolve(__dirname, "../../.env");
dotenv.config({
    path: fs.existsSync(backendEnvPath) ? backendEnvPath : rootEnvPath,
});

const app = require("./app");
const connectDB = require("./shared/config/database");

const PORT = process.env.PORT || 5050;

const startServer = async () => {
    try {
        if (!process.env.JWT_SECRET) throw new Error("JWT_SECRET is not set");
        await connectDB();
        app.listen(PORT, () => console.log(`Server running on http://localhost:${PORT}`));
    } catch (error) {
        console.error("Server startup failed:", error.message);
        process.exit(1);
    }
};

startServer();