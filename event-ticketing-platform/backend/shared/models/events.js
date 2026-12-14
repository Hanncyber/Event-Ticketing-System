const mongoose = require("mongoose");

const ticketTypeSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true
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
    min: 0,
    // Note: this subdocument validator only runs on .save().
    // Concurrent bookings MUST enforce sold + qty <= quantity atomically in findOneAndUpdate.
    validate: {
      validator: function (value) {
        return value <= this.quantity;
      },
      message: "Sold tickets cannot exceed total quantity."
    }
  }
});

const eventSchema = new mongoose.Schema({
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
  category: {
    type: String,
    required: true,
    trim: true
  },
  date: {
    type: Date,
    required: true
  },
  venue: {
    type: String,
    required: true,
    trim: true
  },
  imageUrl: {
    type: String,
    default: "",
    trim: true,
    validate: {
      validator: (value) => {
        if (!value) return true;
        try {
          const parsed = new URL(value);
          return ["http:", "https:"].includes(parsed.protocol);
        } catch {
          return false;
        }
      },
      message: "imageUrl must be a valid http(s) URL."
    }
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
  ticketTypes: {
    type: [ticketTypeSchema],
    required: true,
    validate: [
      {
        validator: (types) => Array.isArray(types) && types.length > 0,
        message: "An event must have at least one ticket type."
      },
      {
        validator: (types) => {
          if (!Array.isArray(types)) return false;
          const names = types
            .filter((t) => t && typeof t.name === "string")
            .map((t) => t.name.trim().toLowerCase());
          return new Set(names).size === names.length;
        },
        message: "Ticket type names must be unique within an event."
      }
    ]
  }
}, {
  timestamps: true
});

eventSchema.index({ status: 1, category: 1, date: 1 });
eventSchema.index({ organizer: 1 });
eventSchema.index({ title: "text", description: "text", venue: "text" });

module.exports = mongoose.model("Event", eventSchema);