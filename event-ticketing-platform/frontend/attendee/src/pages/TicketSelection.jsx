import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  MapPin,
  Minus,
  Plus,
  Ticket,
} from "lucide-react";
import { getEventById } from "../services/bookingService";
import { getErrorMessage } from "../services/api";
import { useAuth } from "../context/AuthContext";

const formatPrice = (amount) => {
  if (amount === 0) return "Free";
  return `${Number(amount).toLocaleString()} EGP`;
};

const formatDate = (isoDate) => {
  if (!isoDate) return "";
  return new Date(isoDate).toLocaleString(undefined, {
    weekday: "short",
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

export default function TicketSelection() {
  const { eventId } = useParams();
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();

  const [event, setEvent] = useState(null);
  const [quantities, setQuantities] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let ignore = false;

    const loadEvent = async () => {
      setLoading(true);
      setError("");

      try {
        const { event: fetchedEvent } = await getEventById(eventId);
        if (ignore) return;

        setEvent(fetchedEvent);

        // Start every ticket type at quantity 0
        const initialQuantities = {};
        (fetchedEvent.ticketTypes || []).forEach((tt) => {
          initialQuantities[tt.name] = 0;
        });
        setQuantities(initialQuantities);
      } catch (err) {
        if (!ignore) {
          setError(getErrorMessage(err, "Failed to load event tickets"));
        }
      } finally {
        if (!ignore) {
          setLoading(false);
        }
      }
    };

    loadEvent();

    return () => {
      ignore = true;
    };
  }, [eventId]);

  const getRemaining = (tt) => {
    if (typeof tt.remaining === "number") return Math.max(0, tt.remaining);
    return Math.max(0, (tt.quantity || 0) - (tt.sold || 0));
  };

  const updateQuantity = (ticketTypeName, delta, maxRemaining) => {
    setQuantities((prev) => {
      const current = prev[ticketTypeName] || 0;
      const next = Math.max(0, Math.min(maxRemaining, current + delta));
      return { ...prev, [ticketTypeName]: next };
    });
  };

  // Build selected items array for summary & Checkout navigation
  const selectedItems = (event?.ticketTypes || [])
    .filter((tt) => (quantities[tt.name] || 0) > 0)
    .map((tt) => ({
      ticketTypeId: tt._id,
      ticketType: tt.name,
      price: tt.price,
      quantity: quantities[tt.name],
    }));

  const totalTickets = selectedItems.reduce(
    (sum, item) => sum + item.quantity,
    0
  );
  const totalPrice = selectedItems.reduce(
    (sum, item) => sum + item.price * item.quantity,
    0
  );

  const isEventActive = event?.status === "active";

  const handleProceedToCheckout = () => {
    if (!event || selectedItems.length === 0 || !isEventActive) return;

    navigate("/checkout", {
      state: {
        event,
        items: selectedItems,
      },
    });
  };

  if (loading) {
    return (
      <div className="container page">
        <div className="loading-state font-mono">Loading ticket options...</div>
      </div>
    );
  }

  if (error || !event) {
    return (
      <div className="container page">
        <div className="alert-error">{error || "Event not found."}</div>
        <Link to="/events" className="btn btn-secondary">
          <ArrowLeft size={15} />
          Back to Events
        </Link>
      </div>
    );
  }

  return (
    <div className="container page">
      <div className="page-header">
        <div>
          <div className="page-eyebrow">Step 1 of 2 · Ticket Selection</div>
          <h1 className="page-title">{event.title}</h1>
        </div>
        <Link to={`/events/${event._id}`} className="btn btn-secondary">
          <ArrowLeft size={15} />
          Back to Event
        </Link>
      </div>

      {/* Event quick details bar */}
      <div
        className="card"
        style={{
          marginBottom: "1.5rem",
          backgroundColor: "var(--surface-tint)",
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          justifyContent: "space-between",
          gap: "0.75rem",
        }}
      >
        <div style={{ display: "flex", flexWrap: "wrap", gap: "1rem", alignItems: "center" }}>
          {event.category && <span className="badge badge-accent">{event.category}</span>}
          <span className="text-muted" style={{ display: "inline-flex", alignItems: "center", gap: "0.4rem", fontSize: "0.92rem" }}>
            <Calendar size={15} />
            {formatDate(event.date)}
          </span>
          <span className="text-muted" style={{ display: "inline-flex", alignItems: "center", gap: "0.4rem", fontSize: "0.92rem" }}>
            <MapPin size={15} />
            {event.venue}
          </span>
        </div>
        {event.status !== "active" && (
          <span className="badge badge-danger">{event.status}</span>
        )}
      </div>

      {!isEventActive && (
        <div className="alert-error">
          This event is currently <strong>{event.status}</strong> and is not accepting new bookings.
        </div>
      )}

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(290px, 1fr))",
          gap: "1.5rem",
          alignItems: "start",
        }}
      >
        {/* Left: Ticket types list */}
        <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
          {(event.ticketTypes || []).length === 0 ? (
            <div className="empty-state">No ticket types available for this event.</div>
          ) : (
            event.ticketTypes.map((tt) => {
              const remaining = getRemaining(tt);
              const qty = quantities[tt.name] || 0;
              const soldOut = remaining === 0;

              return (
                <div
                  key={tt._id || tt.name}
                  className="card"
                  style={{
                    display: "flex",
                    flexWrap: "wrap",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: "1rem",
                    opacity: soldOut ? 0.65 : 1,
                    borderColor: qty > 0 ? "var(--accent)" : "var(--border)",
                  }}
                >
                  <div>
                    <div style={{ display: "flex", alignItems: "center", gap: "0.6rem", marginBottom: "0.3rem" }}>
                      <Ticket size={16} style={{ color: "var(--accent)" }} />
                      <h2 style={{ fontSize: "1.15rem", fontWeight: 700 }}>{tt.name}</h2>
                      {soldOut ? (
                        <span className="badge badge-danger">Sold Out</span>
                      ) : (
                        <span className="badge">{remaining} left</span>
                      )}
                    </div>
                    <div className="font-mono" style={{ fontSize: "1.05rem", fontWeight: 700 }}>
                      {formatPrice(tt.price)}
                      <span className="text-muted" style={{ fontSize: "0.8rem", fontWeight: 400 }}>
                        {" "}
                        / ticket
                      </span>
                    </div>
                  </div>

                  {/* Quantity stepper (0 up to remaining) */}
                  <div style={{ display: "flex", alignItems: "center", gap: "0.6rem" }}>
                    <button
                      type="button"
                      className="btn btn-secondary"
                      aria-label={`Decrease ${tt.name} quantity`}
                      disabled={!isEventActive || qty <= 0}
                      onClick={() => updateQuantity(tt.name, -1, remaining)}
                      style={{ padding: "0.45rem 0.6rem" }}
                    >
                      <Minus size={15} />
                    </button>

                    <span
                      className="font-mono"
                      style={{
                        minWidth: "2.25rem",
                        textAlign: "center",
                        fontSize: "1.05rem",
                        fontWeight: 700,
                      }}
                    >
                      {qty}
                    </span>

                    <button
                      type="button"
                      className="btn btn-secondary"
                      aria-label={`Increase ${tt.name} quantity`}
                      disabled={!isEventActive || soldOut || qty >= remaining}
                      onClick={() => updateQuantity(tt.name, 1, remaining)}
                      style={{ padding: "0.45rem 0.6rem" }}
                    >
                      <Plus size={15} />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Right: Live Order Summary */}
        <aside className="card card-shadow">
          <div className="page-eyebrow">Order Summary</div>
          <h2 style={{ fontSize: "1.25rem", marginBottom: "1rem" }}>Your Selection</h2>

          {selectedItems.length === 0 ? (
            <p className="text-muted" style={{ margin: "0 0 1rem", fontSize: "0.92rem" }}>
              Pick at least one ticket on the left to continue to checkout.
            </p>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: "0.65rem" }}>
              {selectedItems.map((item) => (
                <div
                  key={item.ticketType}
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "baseline",
                    gap: "0.5rem",
                    fontSize: "0.95rem",
                  }}
                >
                  <span>
                    <strong>{item.quantity} ×</strong> {item.ticketType}
                  </span>
                  <span className="font-mono" style={{ fontWeight: 600 }}>
                    {formatPrice(item.price * item.quantity)}
                  </span>
                </div>
              ))}
            </div>
          )}

          <hr className="ticket-divider" />

          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "baseline",
              marginBottom: "0.35rem",
            }}
          >
            <span className="text-muted" style={{ fontSize: "0.9rem" }}>
              Tickets ({totalTickets})
            </span>
            <span className="font-mono" style={{ fontSize: "1.35rem", fontWeight: 700 }}>
              {formatPrice(totalPrice)}
            </span>
          </div>

          {!isAuthenticated && selectedItems.length > 0 && (
            <p className="text-muted" style={{ fontSize: "0.82rem", margin: "0.5rem 0 0" }}>
              You&apos;ll be asked to log in before confirming your booking.
            </p>
          )}

          <button
            type="button"
            className="btn btn-primary btn-block"
            style={{ marginTop: "1rem" }}
            disabled={!isEventActive || selectedItems.length === 0}
            onClick={handleProceedToCheckout}
          >
            Proceed to Checkout
            <ArrowRight size={15} />
          </button>
        </aside>
      </div>
    </div>
  );
}
