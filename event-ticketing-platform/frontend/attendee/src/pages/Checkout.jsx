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
import { createBooking, createPaymobPayment } from "../services/bookingService";
import { getErrorMessage } from "../services/api";

const formatPrice = (amount) => {
  if (Number(amount) === 0) return "Free";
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
  const [phoneNumber, setPhoneNumber] = useState("");
  const [confirmedData, setConfirmedData] = useState(null);

  if (!confirmedData && (!state?.event || !Array.isArray(state?.items) || state.items.length === 0)) {
    return <Navigate to="/events" replace />;
  }

  const event = state?.event;
  const items = state?.items || [];
  const totalTickets = items.reduce((sum, item) => sum + item.quantity, 0);
  const estimatedTotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const isFree = estimatedTotal === 0;

  const handlePayment = async () => {
    if (submitting) return;
    setSubmitting(true);
    setError("");

    try {
      if (isFree) {
        const result = await createBooking({ eventId: event._id, items });
        setConfirmedData(result);
        return;
      }

      const normalizedPhone = phoneNumber.trim().replace(/[\s()-]/g, "");
      if (!/^\+?[0-9]{8,15}$/.test(normalizedPhone)) {
        setError("Enter a valid phone number with country code, e.g. +201001234567.");
        return;
      }

      const result = await createPaymobPayment({
        eventId: event._id,
        items,
        phoneNumber: normalizedPhone,
      });

      if (!result?.checkoutUrl || !/^https:\/\//i.test(result.checkoutUrl)) {
        throw new Error("Paymob did not return a valid checkout URL.");
      }

      window.location.assign(result.checkoutUrl);
    } catch (err) {
      setError(getErrorMessage(err, "Could not start checkout. Please try again."));
    } finally {
      setSubmitting(false);
    }
  };

  if (confirmedData) {
    const { booking, tickets = [] } = confirmedData;
    return (
      <div className="container page">
        <div className="page-header">
          <div>
            <div className="page-eyebrow">Free booking confirmed</div>
            <h1 className="page-title">You&apos;re Going!</h1>
          </div>
          <span className="badge badge-success"><CheckCircle2 size={13} />{booking.status}</span>
        </div>
        <div className="alert-success">
          Your free booking is confirmed and <strong>{tickets.length} ticket{tickets.length === 1 ? "" : "s"}</strong> with unique QR codes have been added to your account.
        </div>
        <div className="card card-shadow" style={{ maxWidth: "700px" }}>
          <div className="page-eyebrow">Booking ID</div>
          <div className="font-mono">{booking._id}</div>
          <hr className="ticket-divider" />
          <div className="label" style={{ marginBottom: "0.6rem" }}>Issued Tickets ({tickets.length})</div>
          {tickets.map((ticket) => (
            <div key={ticket._id} style={{ display: "flex", justifyContent: "space-between", gap: "0.5rem", padding: "0.6rem", border: "1px solid var(--border-soft)", marginBottom: "0.5rem" }}>
              <strong>{ticket.ticketType}</strong><span className="font-mono">{ticket.qrCode}</span><span className="badge badge-success">{ticket.status}</span>
            </div>
          ))}
          <div style={{ display: "flex", gap: "0.75rem", flexWrap: "wrap", marginTop: "1rem" }}>
            <Link to="/tickets" className="btn btn-primary"><Ticket size={15} />View My Tickets</Link>
            <Link to="/bookings" className="btn btn-secondary">View My Bookings</Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="container page">
      <div className="page-header">
        <div>
          <div className="page-eyebrow">Step 2 of 2 · Secure checkout</div>
          <h1 className="page-title">Confirm Your Order</h1>
        </div>
        <Link to={`/events/${event._id}/tickets`} className="btn btn-secondary"><ArrowLeft size={15} />Change Tickets</Link>
      </div>

      {error && <div className="alert-error"><strong>Checkout failed:</strong> {error}</div>}

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(290px, 1fr))", gap: "1.5rem", alignItems: "start" }}>
        <div className="card">
          <div className="page-eyebrow">Event Summary</div>
          <h2 style={{ fontSize: "1.4rem", marginBottom: "0.6rem" }}>{event.title}</h2>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "1rem", marginBottom: "1rem" }}>
            {event.category && <span className="badge badge-accent">{event.category}</span>}
            <span className="text-muted" style={{ display: "inline-flex", alignItems: "center", gap: "0.4rem", fontSize: "0.9rem" }}><Calendar size={14} />{formatDate(event.date)}</span>
            <span className="text-muted" style={{ display: "inline-flex", alignItems: "center", gap: "0.4rem", fontSize: "0.9rem" }}><MapPin size={14} />{event.venue}</span>
          </div>
          <hr className="ticket-divider" />
          <div className="label" style={{ marginBottom: "0.75rem" }}>Selected Tickets ({totalTickets})</div>
          {items.map((item) => (
            <div key={item.ticketType} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "0.75rem", padding: "0.65rem 0.85rem", backgroundColor: "var(--surface-tint)", border: "1px solid var(--border-soft)", marginBottom: "0.65rem" }}>
              <div><div style={{ fontWeight: 700 }}>{item.ticketType}</div><div className="text-muted font-mono" style={{ fontSize: "0.82rem" }}>{item.quantity} × {formatPrice(item.price)}</div></div>
              <div className="font-mono" style={{ fontWeight: 700 }}>{formatPrice(item.price * item.quantity)}</div>
            </div>
          ))}
        </div>

        <aside className="card card-shadow">
          <div className="page-eyebrow">Payment Summary</div>
          <h2 style={{ fontSize: "1.25rem", marginBottom: "0.75rem" }}>{isFree ? "Free Checkout" : "Pay securely with Paymob"}</h2>
          <div style={{ display: "flex", alignItems: "flex-start", gap: "0.6rem", padding: "0.75rem", backgroundColor: "var(--surface-alt)", border: "1px solid var(--border-soft)", fontSize: "0.88rem", marginBottom: "1rem" }}>
            <CreditCard size={18} style={{ flexShrink: 0, marginTop: "2px", color: "var(--accent)" }} />
            <span>{isFree ? "This event has free tickets. No payment is required." : "You will be redirected to Paymob's secure hosted checkout. FOMO never collects or stores your card number or CVV."}</span>
          </div>

          {!isFree && (
            <label style={{ display: "block", marginBottom: "1rem" }}>
              <span className="label">Mobile number for payment</span>
              <input
                type="tel"
                value={phoneNumber}
                onChange={(event) => setPhoneNumber(event.target.value)}
                placeholder="+201001234567"
                autoComplete="tel"
                style={{ width: "100%", marginTop: "0.4rem" }}
              />
              <span className="text-muted" style={{ display: "block", fontSize: "0.78rem", marginTop: "0.35rem" }}>Include your country code. Paymob requires a billing phone number.</span>
            </label>
          )}

          <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.92rem", marginBottom: "0.4rem" }}><span className="text-muted">Tickets</span><span className="font-mono">{totalTickets}</span></div>
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.92rem" }}><span className="text-muted">Service Fee</span><span className="font-mono">0 EGP</span></div>
          <hr className="ticket-divider" />
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: "1.25rem" }}>
            <span className="label">Total</span><span className="font-mono" style={{ fontSize: "1.4rem", fontWeight: 700 }}>{formatPrice(estimatedTotal)}</span>
          </div>
          {!isFree && <div className="text-muted" style={{ fontSize: "0.78rem", marginBottom: "0.9rem" }}>TEST MODE · Use Paymob test credentials and test cards only. No live payment should be made.</div>}
          <button type="button" className="btn btn-primary btn-block" disabled={submitting} onClick={handlePayment}>
            {submitting ? "Preparing checkout..." : isFree ? "Confirm Free Booking" : `Pay ${formatPrice(estimatedTotal)} with Paymob`}
          </button>
        </aside>
      </div>
    </div>
  );
}
