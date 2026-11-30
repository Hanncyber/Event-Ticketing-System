const mongoose = require("mongoose");

const eventSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true
    },

    description: {
      type: String,
      default: "",
      trim: true
    },

    location: {
      type: String,
      required: true,
      trim: true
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

    startDate: {
      type: Date,
      required: true
    },

    endDate: {
      type: Date,
      required: true
    },

    organizer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true
    }
  },
  ticketTypes: {
    type: [ticketTypeSchema],
    required: true,
    validate: {
      validator: types => types.length > 0,
      message: "An event must have at least one ticket type."
    }
  }
}, {
  timestamps: true
});

module.exports = mongoose.model("Event", eventSchema);