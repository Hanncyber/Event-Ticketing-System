import { useState } from "react";
import { Link } from "react-router-dom";
import { MapPin, User } from "lucide-react";

// Format an ISO date string like "20 DEC 2026 · 18:00"
export const formatEventDate = (isoDate) => {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return "Date TBA";

  const dayPart = date.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

  const timePart = date.toLocaleTimeString("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });

  return `${dayPart} · ${timePart}`;
};

// Get lowest ticket price and total remaining seats across all ticket types
const getTicketSummary = (ticketTypes = []) => {
  if (!ticketTypes.length) {
    return { minPrice: null, totalRemaining: 0 };
  }

  let minPrice = Infinity;
  let totalRemaining = 0;

  for (const tier of ticketTypes) {
    const remaining =
      typeof tier.remaining === "number"
        ? tier.remaining
        : tier.quantity - tier.sold;

    // Only advertise prices for ticket tiers that still have inventory.
    if (remaining > 0 && tier.price < minPrice) {
      minPrice = tier.price;
    }

    totalRemaining += Math.max(0, remaining);
  }

  return {
    minPrice: minPrice === Infinity ? null : minPrice,
    totalRemaining,
  };
};

export default function EventCard({ event }) {
  const [imageError, setImageError] = useState(false);
  const { minPrice, totalRemaining } = getTicketSummary(event.ticketTypes);
  const showImage = Boolean(event.imageUrl) && !imageError;

  return (
    <Link to={`/events/${event._id}`} className="event-card">
      <div>
        {/* Event Cover Photo (or clean typographic poster fallback) */}
        <div className="event-poster">
          {showImage ? (
            <img
              src={event.imageUrl}
              alt={event.title}
              onError={() => setImageError(true)}
            />
          ) : (
            <div className="event-poster-fallback">
              <span className="font-mono" style={{ fontSize: "0.72rem", opacity: 0.85 }}>
                {event.category?.toUpperCase() || "EVENT"}
              </span>
              <span className="event-poster-fallback-title">{event.title}</span>
            </div>
          )}
        </div>

        {/* Main Info */}
        <div className="event-card-body">
          <div className="event-card-top">
            <span className="badge">{event.category}</span>
            <span className="event-date-label">{formatEventDate(event.date)}</span>
          </div>

          <h3 className="event-card-title">{event.title}</h3>

          <div className="event-meta-row">
            <MapPin size={14} />
            <span>{event.venue}</span>
          </div>

          {event.organizer?.name && (
            <div className="event-meta-row">
              <User size={14} />
              <span>By {event.organizer.name}</span>
            </div>
          )}
        </div>
      </div>

      {/* Ticket Stub Footer */}
      <div className="event-card-footer">
        {event.status === "completed" ? (
          <>
            <span className="text-muted">COMPLETED</span>
            <span className="text-accent" style={{ fontWeight: 700 }}>
              VIEW REVIEWS →
            </span>
          </>
        ) : (
          <>
            <div>
              {minPrice === null ? (
                <span className="text-muted">TBA</span>
              ) : minPrice === 0 ? (
                <strong>FREE</strong>
              ) : (
                <span>
                  <span className="text-muted">FROM </span>
                  <strong>{minPrice} EGP</strong>
                </span>
              )}
            </div>

            {totalRemaining > 0 ? (
              <span className="text-success" style={{ fontWeight: 700 }}>
                {totalRemaining} LEFT
              </span>
            ) : (
              <span style={{ color: "var(--danger)", fontWeight: 700 }}>
                SOLD OUT
              </span>
            )}
          </>
        )}
      </div>
    </Link>
  );
}
