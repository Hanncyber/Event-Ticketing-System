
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
        required: true,
        validate: {
            validator: function (value) {
                return !this.flaggedBy || !value.equals(this.flaggedBy);
            },
            message: "You cannot flag yourself."
        }
    },

    event: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Event",
        required: true
    },

    type: {
        type: String,
        enum: [
            "no_show",
            "cancelled_without_notice",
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
    },

    isRead: {
        type: Boolean,
        default: false
    },

    readAt: {
        type: Date,
        default: null
    },

    actionTaken: {
        type: String,
        enum: ["none", "removed_from_event"],
        default: "none"
    },

    actionTakenAt: {
        type: Date,
        default: null
    }

}, { timestamps: true });

// One flag per reporter per target user per event
flagSchema.index({ flaggedBy: 1, flaggedUser: 1, event: 1 }, { unique: true });
flagSchema.index({ flaggedUser: 1, isRead: 1 });
flagSchema.index({ event: 1 });

module.exports = mongoose.model("Flag", flagSchema);
