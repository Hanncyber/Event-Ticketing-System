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
    }
  }
);

module.exports = mongoose.model("Ticket", ticketSchema);