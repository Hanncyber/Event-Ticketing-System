
const mongoose = require("mongoose");

const ticketTypeSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true
    },

    description: {
      type: String,
      default: ""
    },

    price: {
      type: Number,
      required: true,
      min: 0
    },

    availableTickets: {
      type: Number,
      required: true,
      min: 0
    },

    event: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Event",
      required: true
    }
  },
  {
    timestamps: true
  }
);

module.exports = mongoose.model("TicketType", ticketTypeSchema);

