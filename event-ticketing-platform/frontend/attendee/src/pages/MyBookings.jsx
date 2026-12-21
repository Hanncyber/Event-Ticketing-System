import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Calendar,
  ChevronDown,
  ChevronUp,
  MapPin,
  Ticket,
  XCircle,
} from "lucide-react";
import {
  cancelBooking,
  getBookingById,
  getMyBookings,
} from "../services/bookingService";
import { getErrorMessage } from "../services/api";

const FILTER_OPTIONS = [
  { value: "", label: "All" },
  { value: "pending", label: "Pending payment" },
  { value: "confirmed", label: "Confirmed" },
  { value: "cancelled", label: "Cancelled" },
];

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

const getStatusBadgeClass = (status) => {
  if (status === "confirmed" || status === "valid") return "badge badge-success";
  if (status === "cancelled") return "badge badge-danger";
  return "badge";
};

export default function MyBookings() {
  const [statusFilter, setStatusFilter] = useState("");
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [actionMessage, setActionMessage] = useState("");
  const [actionError, setActionError] = useState("");

  // Per-booking expanded details state: { [bookingId]: { loading, error, data } }
  const [expandedId, setExpandedId] = useState(null);
  const [detailsById, setDetailsById] = useState({});

  // Inline cancel confirmation state
  const [confirmCancelId, setConfirmCancelId] = useState(null);
  const [cancellingId, setCancellingId] = useState(null);

  useEffect(() => {
    let ignore = false;

    const loadBookings = async () => {
      setLoading(true);
      setError("");

      try {
        const { bookings: fetchedBookings } = await getMyBookings(statusFilter);
        if (!ignore) {
          setBookings(fetchedBookings || []);
        }
      } catch (err) {
        if (!ignore) {
          setError(getErrorMessage(err, "Failed to load your bookings"));
        }
      } finally {
        if (!ignore) {
          setLoading(false);
        }
      }
    };

    loadBookings();

    return () => {
      ignore = true;
    };
  }, [statusFilter]);

  const handleToggleDetails = async (bookingId) => {
    if (expandedId === bookingId) {
      setExpandedId(null);
      return;
    }

    setExpandedId(bookingId);

    // Reuse cached details if already loaded
    if (detailsById[bookingId]?.data) {
      return;
    }

    setDetailsById((prev) => ({
      ...prev,
      [bookingId]: { loading: true, error: "", data: null },
    }));

    try {
      const data = await getBookingById(bookingId);
      setDetailsById((prev) => ({
        ...prev,
        [bookingId]: { loading: false, error: "", data },
      }));
    } catch (err) {
      setDetailsById((prev) => ({
        ...prev,
        [bookingId]: {
          loading: false,
          error: getErrorMessage(err, "Failed to load booking details"),
          data: null,
        },
      }));
    }
  };

  const handleConfirmCancel = async (bookingId) => {
    setCancellingId(bookingId);
    setActionError("");
    setActionMessage("");

    try {
      const { booking: cancelled, refund } = await cancelBooking(bookingId);

      // Update list in place (or remove if viewing only "confirmed" bookings)
      setBookings((prev) => {
        if (statusFilter === "confirmed") {
          return prev.filter((b) => b._id !== bookingId);
        }
        return prev.map((b) =>
          b._id === bookingId ? { ...b, status: cancelled.status } : b
        );
      });

      // Clear cached details so tickets reflect the updated "cancelled" status
      setDetailsById((prev) => {
        if (!prev[bookingId]) return prev;
        const copy = { ...prev };
        delete copy[bookingId];
        return copy;
      });
      if (expandedId === bookingId) {
        setExpandedId(null);
      }

      setConfirmCancelId(null);
      setActionMessage(
        refund?.message
          ? `Booking cancelled. ${refund.message}`
          : "Booking cancelled and tickets have been released."
      );
    } catch (err) {
      setActionError(
        getErrorMessage(err, "Could not cancel this booking.")
      );
      setConfirmCancelId(null);
    } finally {
      setCancellingId(null);
    }
  };

  return (
    <div className="container page">
      <div className="page-header">
        <div>
          <div className="page-eyebrow">Account</div>
          <h1 className="page-title">My Bookings</h1>
        </div>

        {/* Status filter buttons */}
        <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem" }}>
          {FILTER_OPTIONS.map((option) => {
            const active = statusFilter === option.value;
            return (
              <button
                key={option.label}
                type="button"
                className={active ? "btn btn-primary" : "btn btn-secondary"}
                onClick={() => {
                  setActionMessage("");
                  setActionError("");
                  setStatusFilter(option.value);
                }}
              >
                {option.label}
              </button>
            );
          })}
        </div>
      </div>

      {actionMessage && <div className="alert-success">{actionMessage}</div>}
      {actionError && <div className="alert-error">{actionError}</div>}
      {error && <div className="alert-error">{error}</div>}

      {loading ? (
        <div className="loading-state font-mono">Loading your bookings...</div>
      ) : bookings.length === 0 ? (
        <div className="empty-state">
          <p style={{ marginTop: 0, marginBottom: "1rem" }}>
            {statusFilter
              ? `You have no ${statusFilter} bookings.`
              : "You haven't booked any events yet."}
          </p>
          <Link to="/events" className="btn btn-primary">
            Browse Events
          </Link>
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: "1.25rem" }}>
          {bookings.map((booking) => {
            const event = booking.event || {};
            const isPastEvent =
              event.status === "completed" ||
              (event.date && new Date(event.date) < new Date());
            const isExpanded = expandedId === booking._id;
            const detailState = detailsById[booking._id];
            const isConfirmingCancel = confirmCancelId === booking._id;
            const isCancelling = cancellingId === booking._id;

            const totalQty = (booking.items || []).reduce(
              (sum, item) => sum + item.quantity,
              0
            );

            return (
              <article key={booking._id} className="card card-shadow">
                {/* Header row */}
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
                    <div
                      style={{
                        display: "flex",
                        flexWrap: "wrap",
                        alignItems: "center",
                        gap: "0.5rem",
                        marginBottom: "0.35rem",
                      }}
                    >
                      <span className={getStatusBadgeClass(booking.status)}>
                        {booking.status}
                      </span>
                      {isPastEvent && (
                        <span className="badge">Past Event</span>
                      )}
                      {event.category && (
                        <span className="badge">{event.category}</span>
                      )}
                      <span className="font-mono text-muted" style={{ fontSize: "0.78rem" }}>
                        Booked {formatDate(booking.createdAt)}
                      </span>
                    </div>

                    <h2 style={{ fontSize: "1.3rem", marginBottom: "0.35rem" }}>
                      {event._id ? (
                        <Link to={`/events/${event._id}`}>{event.title}</Link>
                      ) : (
                        event.title || "Event"
                      )}
                    </h2>

                    <div style={{ display: "flex", flexWrap: "wrap", gap: "1rem" }}>
                      {event.date && (
                        <span
                          className="text-muted"
                          style={{ display: "inline-flex", alignItems: "center", gap: "0.35rem", fontSize: "0.88rem" }}
                        >
                          <Calendar size={14} />
                          {formatDate(event.date)}
                        </span>
                      )}
                      {event.venue && (
                        <span
                          className="text-muted"
                          style={{ display: "inline-flex", alignItems: "center", gap: "0.35rem", fontSize: "0.88rem" }}
                        >
                          <MapPin size={14} />
                          {event.venue}
                        </span>
                      )}
                    </div>
                  </div>

                  <div style={{ textAlign: "right" }}>
                    <div className="label text-muted">
                      {totalQty} ticket{totalQty === 1 ? "" : "s"}
                    </div>
                    <div className="font-mono" style={{ fontSize: "1.3rem", fontWeight: 700 }}>
                      {formatPrice(booking.totalPrice)}
                    </div>
                  </div>
                </div>

                {/* Compact items summary */}
                <div
                  style={{
                    display: "flex",
                    flexWrap: "wrap",
                    gap: "0.5rem",
                    marginTop: "0.85rem",
                  }}
                >
                  {(booking.items || []).map((item, idx) => (
                    <span
                      key={item.ticketTypeId || `${item.ticketType}-${idx}`}
                      className="badge"
                      style={{ backgroundColor: "var(--surface-tint)" }}
                    >
                      {item.quantity} × {item.ticketType} ({formatPrice(item.price)})
                    </span>
                  ))}
                </div>

                <hr className="ticket-divider" />

                {/* Action buttons */}
                <div
                  style={{
                    display: "flex",
                    flexWrap: "wrap",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: "0.75rem",
                  }}
                >
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => handleToggleDetails(booking._id)}
                  >
                    {isExpanded ? (
                      <>
                        <ChevronUp size={15} />
                        Hide Details
                      </>
                    ) : (
                      <>
                        <ChevronDown size={15} />
                        View Details
                      </>
                    )}
                  </button>

                  {booking.status === "pending" ? (
                    <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "0.6rem" }}>
                      <span className="text-muted" style={{ fontSize: "0.85rem" }}>
                        Payment pending — tickets are not issued until Paymob confirms payment.
                      </span>
                      <Link to={`/payment/result?bookingId=${booking._id}`} className="btn btn-secondary">
                        Check payment status
                      </Link>
                    </div>
                  ) : booking.status === "confirmed" && isPastEvent ? (
                    <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "0.6rem" }}>
                      <span className="text-muted" style={{ fontSize: "0.85rem" }}>
                        Event completed
                      </span>
                      {event._id && (
                        <Link to={`/events/${event._id}`} className="btn btn-primary">
                          Leave a Review →
                        </Link>
                      )}
                    </div>
                  ) : booking.status !== "cancelled" ? (
                    <div>
                      {isConfirmingCancel ? (
                        <div
                          style={{
                            display: "flex",
                            flexWrap: "wrap",
                            alignItems: "center",
                            gap: "0.5rem",
                          }}
                        >
                          <span style={{ fontSize: "0.88rem", fontWeight: 600 }}>
                            Cancel this booking?
                          </span>
                          <button
                            type="button"
                            className="btn btn-danger"
                            disabled={isCancelling}
                            onClick={() => handleConfirmCancel(booking._id)}
                          >
                            {isCancelling ? "Cancelling..." : "Yes, Cancel"}
                          </button>
                          <button
                            type="button"
                            className="btn btn-secondary"
                            disabled={isCancelling}
                            onClick={() => setConfirmCancelId(null)}
                          >
                            Keep
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          className="btn btn-danger"
                          onClick={() => {
                            setActionError("");
                            setActionMessage("");
                            setConfirmCancelId(booking._id);
                          }}
                        >
                          <XCircle size={15} />
                          Cancel Booking
                        </button>
                      )}
                    </div>
                  ) : null}
                </div>

                {/* Expandable Booking Details + Tickets (GET /api/bookings/:bookingId) */}
                {isExpanded && (
                  <div
                    style={{
                      marginTop: "1rem",
                      padding: "1rem",
                      backgroundColor: "var(--surface-tint)",
                      border: "1.5px solid var(--border-soft)",
                    }}
                  >
                    {detailState?.loading ? (
                      <div className="font-mono text-muted" style={{ fontSize: "0.88rem" }}>
                        Loading booking details and tickets...
                      </div>
                    ) : detailState?.error ? (
                      <div className="alert-error" style={{ marginBottom: 0 }}>
                        {detailState.error}
                      </div>
                    ) : detailState?.data ? (
                      <div>
                        <div
                          style={{
                            display: "flex",
                            flexWrap: "wrap",
                            justifyContent: "space-between",
                            alignItems: "center",
                            gap: "0.5rem",
                            marginBottom: "0.85rem",
                          }}
                        >
                          <span className="font-mono text-muted" style={{ fontSize: "0.8rem" }}>
                            Booking ID: {detailState.data.booking._id}
                          </span>
                          <Link to="/tickets" className="btn btn-secondary" style={{ padding: "0.35rem 0.75rem", fontSize: "0.78rem" }}>
                            <Ticket size={13} />
                            Open QR Wallet
                          </Link>
                        </div>

                        <div className="label" style={{ marginBottom: "0.5rem" }}>
                          Tickets ({(detailState.data.tickets || []).length})
                        </div>

                        {(detailState.data.tickets || []).length === 0 ? (
                          <p className="text-muted" style={{ margin: 0, fontSize: "0.88rem" }}>
                            No tickets found for this booking.
                          </p>
                        ) : (
                          <div style={{ display: "flex", flexDirection: "column", gap: "0.45rem" }}>
                            {detailState.data.tickets.map((t) => (
                              <div
                                key={t._id}
                                style={{
                                  display: "flex",
                                  flexWrap: "wrap",
                                  justifyContent: "space-between",
                                  alignItems: "center",
                                  gap: "0.5rem",
                                  padding: "0.5rem 0.7rem",
                                  backgroundColor: "var(--surface)",
                                  border: "1px solid var(--border-soft)",
                                }}
                              >
                                <span style={{ fontWeight: 600 }}>{t.ticketType}</span>
                                <span className="font-mono" style={{ fontSize: "0.84rem" }}>
                                  {t.qrCode}
                                </span>
                                <span className={getStatusBadgeClass(t.status)}>
                                  {t.status}
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    ) : null}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
