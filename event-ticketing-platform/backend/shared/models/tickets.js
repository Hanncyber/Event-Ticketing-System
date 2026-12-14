const mongoose = require("mongoose");

const ticketSchema = new mongoose.Schema(
  {
    booking: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Booking",
      required: true
    },

    event: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Event",
      required: true
    },

    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true
    },

    ticketTypeId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true
    },

    ticketType: {
      type: String,
      required: true,
      trim: true
    },

    qrCode: {
      type: String,
      required: true,
      unique: true
    },

    status: {
      type: String,
      enum: ["valid", "used", "cancelled"],
      default: "valid"
    },

    checkedInAt: {
      type: Date,
      default: null
    }
  },
  {
    timestamps: true
  }
);

ticketSchema.index({ event: 1, status: 1 });
ticketSchema.index({ user: 1 });
ticketSchema.index({ booking: 1 });

module.exports = mongoose.model("Ticket", ticketSchema);