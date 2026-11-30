
const mongoose = require("mongoose");

const flagSchema = new mongoose.Schema({
    flaggedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true
    },

    flaggedUser: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true
    },

    event: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Event",
        required: true
    },

    type: {
        type: String,
        enum: [
            "misrepresented_event",
            "inappropriate_content",
            "fraud",
            "spam",
            "other"
        ],
        required: true
    },

    reason: {
        type: String,
        required: true,
        trim: true
    }

}, { timestamps: true });

module.exports = mongoose.model("Flag", flagSchema);
