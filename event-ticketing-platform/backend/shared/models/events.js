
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
      required: true
    },

    category: {
      type: String,
      required: true
    },

    date: {
      type: Date,
      required: true
    },

    venue: {
      type: String,
      required: true
    },

    imageUrl: {
      type: String,
      default: ""
    },

    organizer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true
    },

    status: {
      type: String,
      enum: ["active", "cancelled", "completed"],
      default: "active"
    },

    ticketTypes: [
      {
        name: {
          type: String,
          required: true
        },

        price: {
          type: Number,
          required: true,
          min: 0
        },

        quantity: {
          type: Number,
          required: true,
          min: 0
        },

        sold: {
          type: Number,
          default: 0,
          min: 0
        }
      }
    ]
  },
  {
    timestamps: true
  }
);

module.exports = mongoose.model("Event", eventSchema);
