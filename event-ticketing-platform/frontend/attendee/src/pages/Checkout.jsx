import { useState } from "react";
import { Link, Navigate, useLocation } from "react-router-dom";
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  CreditCard,
  MapPin,
  Ticket,
} from "lucide-react";
import { createBooking } from "../services/bookingService";
import { getErrorMessage } from "../services/api";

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

export default function Checkout() {
  const location = useLocation();
  const state = location.state;

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [confirmedData, setConfirmedData] = useState(null);

  // If user navigated to /checkout directly without selecting tickets, redirect to /events
  if (
    !confirmedData &&
    (!state?.event || !Array.isArray(state?.items) || state.items.length === 0)
  ) {
    return <Navigate to="/events" replace />;
  }

  const event = state?.event;
  const items = state?.items || [];

  const totalTickets = items.reduce((sum, item) => sum + item.quantity, 0);
  const estimatedTotal = items.reduce(
    (sum, item) => sum + item.price * item.quantity,
    0
  );

  const handleConfirmBooking = async () => {
    if (submitting) return;

    setSubmitting(true);
    setError("");

    try {
      const result = await createBooking({
        eventId: event._id,
        items,
      });

      setConfirmedData(result);
    } catch (err) {
      setError(
        getErrorMessage(err, "Could not complete your booking. Please try again.")
      );
    } finally {
      setSubmitting(false);
    }
  };

  // Success State after booking is confirmed
  if (confirmedData) {
    const { booking, tickets = [] } = confirmedData;

    return (
      <div className="container page">
        <div className="page-header">
          <div>
            <div className="page-eyebrow">Booking Confirmed</div>
            <h1 className="page-title">You&apos;re Going!</h1>
          </div>
          <span className="badge badge-success">
            <CheckCircle2 size={13} />
            {booking.status}
          </span>
        </div>

        <div className="alert-success">
          Your booking is confirmed and{" "}
          <strong>
            {tickets.length} ticket{tickets.length === 1 ? "" : "s"}
          </strong>{" "}
          with unique QR codes have been added to your account.
        </div>

        <div className="card card-shadow" style={{ maxWidth: "700px" }}>
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              justifyContent: "space-between",
              alignItems: "flex-start",
              gap: "0.75rem",
            }}
          >
            <div>
              <div className="page-eyebrow">Event</div>
              <h2 style={{ fontSize: "1.4rem", marginBottom: "0.4rem" }}>
                {event?.title || "Event Booking"}
              </h2>
              {event?.date && (
                <div
                  className="text-muted"
                  style={{ display: "flex", alignItems: "center", gap: "0.4rem", fontSize: "0.9rem" }}
                >
                  <Calendar size={14} />
                  {formatDate(event.date)}
                </div>
              )}
              {event?.venue && (
                <div
                  className="text-muted"
                  style={{ display: "flex", alignItems: "center", gap: "0.4rem", fontSize: "0.9rem", marginTop: "0.2rem" }}
                >
                  <MapPin size={14} />
                  {event.venue}
                </div>
              )}
            </div>

            <div style={{ textAlign: "right" }}>
              <div className="label text-muted">Booking ID</div>
              <div className="font-mono" style={{ fontSize: "0.82rem" }}>
                {booking._id}
              </div>
            </div>
          </div>

          <hr className="ticket-divider" />

          {/* Generated Tickets Summary */}
          <div className="label" style={{ marginBottom: "0.6rem" }}>
            Issued Tickets ({tickets.length})
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
            {tickets.map((t) => (
              <div
                key={t._id}
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  justifyContent: "space-between",
                  alignItems: "center",
                  gap: "0.5rem",
                  padding: "0.55rem 0.75rem",
                  backgroundColor: "var(--surface-tint)",
                  border: "1px solid var(--border-soft)",
                }}
              >
                <span style={{ display: "inline-flex", alignItems: "center", gap: "0.45rem", fontWeight: 600 }}>
                  <Ticket size={14} style={{ color: "var(--accent)" }} />
                  {t.ticketType}
                </span>
                <span className="font-mono" style={{ fontSize: "0.85rem" }}>
                  {t.qrCode}
                </span>
                <span className="badge badge-success">{t.status}</span>
              </div>
            ))}
          </div>

          <hr className="ticket-divider" />

          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "baseline",
              marginBottom: "1.25rem",
            }}
          >
            <span className="label">Total Paid (Simulated)</span>
            <span className="font-mono" style={{ fontSize: "1.35rem", fontWeight: 700 }}>
              {formatPrice(booking.totalPrice)}
            </span>
          </div>

          <div style={{ display: "flex", flexWrap: "wrap", gap: "0.75rem" }}>
            <Link to="/tickets" className="btn btn-primary">
              <Ticket size={15} />
              View My Tickets
            </Link>
            <Link to="/bookings" className="btn btn-secondary">
              View My Bookings
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // Review & Confirm Order State
  return (
    <div className="container page">
      <div className="page-header">
        <div>
          <div className="page-eyebrow">Step 2 of 2 · Simulated Checkout</div>
          <h1 className="page-title">Confirm Your Order</h1>
        </div>
        <Link to={`/events/${event._id}/tickets`} className="btn btn-secondary">
          <ArrowLeft size={15} />
          Change Tickets
        </Link>
      </div>

      {error && (
        <div className="alert-error">
          <strong>Booking failed:</strong> {error}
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
        {/* Left: Event & Order Breakdown */}
        <div className="card">
          <div className="page-eyebrow">Event Summary</div>
          <h2 style={{ fontSize: "1.4rem", marginBottom: "0.6rem" }}>{event.title}</h2>

          <div style={{ display: "flex", flexWrap: "wrap", gap: "1rem", marginBottom: "1rem" }}>
            {event.category && <span className="badge badge-accent">{event.category}</span>}
            <span className="text-muted" style={{ display: "inline-flex", alignItems: "center", gap: "0.4rem", fontSize: "0.9rem" }}>
              <Calendar size={14} />
              {formatDate(event.date)}
            </span>
            <span className="text-muted" style={{ display: "inline-flex", alignItems: "center", gap: "0.4rem", fontSize: "0.9rem" }}>
              <MapPin size={14} />
              {event.venue}
            </span>
          </div>

          <hr className="ticket-divider" />

          <div className="label" style={{ marginBottom: "0.75rem" }}>
            Selected Tickets ({totalTickets})
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
            {items.map((item) => (
              <div
                key={item.ticketType}
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  gap: "0.75rem",
                  padding: "0.65rem 0.85rem",
                  backgroundColor: "var(--surface-tint)",
                  border: "1px solid var(--border-soft)",
                }}
              >
                <div>
                  <div style={{ fontWeight: 700 }}>{item.ticketType}</div>
                  <div className="text-muted font-mono" style={{ fontSize: "0.82rem" }}>
                    {item.quantity} × {formatPrice(item.price)}
                  </div>
                </div>
                <div className="font-mono" style={{ fontWeight: 700 }}>
                  {formatPrice(item.price * item.quantity)}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Right: Simulated Payment & Confirm Card */}
        <aside className="card card-shadow">
          <div className="page-eyebrow">Payment Summary</div>
          <h2 style={{ fontSize: "1.25rem", marginBottom: "0.75rem" }}>
            Simulated Checkout
          </h2>

          <div
            style={{
              display: "flex",
              alignItems: "flex-start",
              gap: "0.6rem",
              padding: "0.75rem",
              backgroundColor: "var(--surface-alt)",
              border: "1px solid var(--border-soft)",
              fontSize: "0.88rem",
              marginBottom: "1rem",
            }}
          >
            <CreditCard size={18} style={{ flexShrink: 0, marginTop: "2px", color: "var(--accent)" }} />
            <span>
              No real card or payment gateway is required. Clicking{" "}
              <strong>Confirm Booking</strong> immediately reserves your seats and generates your QR tickets.
            </span>
          </div>

          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              fontSize: "0.92rem",
              marginBottom: "0.4rem",
            }}
          >
            <span className="text-muted">Tickets</span>
            <span className="font-mono">{totalTickets}</span>
          </div>

          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              fontSize: "0.92rem",
            }}
          >
            <span className="text-muted">Service Fee</span>
            <span className="font-mono">0 EGP</span>
          </div>

          <hr className="ticket-divider" />

          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "baseline",
              marginBottom: "1.25rem",
            }}
          >
            <span className="label">Total</span>
            <span className="font-mono" style={{ fontSize: "1.4rem", fontWeight: 700 }}>
              {formatPrice(estimatedTotal)}
            </span>
          </div>

          <button
            type="button"
            className="btn btn-primary btn-block"
            disabled={submitting}
            onClick={handleConfirmBooking}
          >
            {submitting ? "Confirming Booking..." : "Confirm Booking"}
          </button>
        </aside>
      </div>
    </div>
  );
}
