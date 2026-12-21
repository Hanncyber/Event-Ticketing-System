import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { QRCodeSVG } from "qrcode.react";
import { Calendar, Eye, MapPin, Ticket, User, X } from "lucide-react";
import { getMyTickets, getTicketById } from "../services/ticketService";
import { getErrorMessage } from "../services/api";

const FILTER_OPTIONS = [
  { value: "", label: "All" },
  { value: "valid", label: "Valid" },
  { value: "used", label: "Used" },
  { value: "expired", label: "Expired" },
  { value: "cancelled", label: "Cancelled" },
];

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
  if (status === "valid") return "badge badge-success";
  if (status === "cancelled") return "badge badge-danger";
  return "badge";
};

export default function MyTickets() {
  const [statusFilter, setStatusFilter] = useState("");
  const [tickets, setTickets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Modal state for GET /api/tickets/:ticketId
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedTicket, setSelectedTicket] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState("");

  useEffect(() => {
    let ignore = false;

    const loadTickets = async () => {
      setLoading(true);
      setError("");

      try {
        const { tickets: fetchedTickets } = await getMyTickets(statusFilter);
        if (!ignore) {
          setTickets(fetchedTickets || []);
        }
      } catch (err) {
        if (!ignore) {
          setError(getErrorMessage(err, "Failed to load your tickets"));
        }
      } finally {
        if (!ignore) {
          setLoading(false);
        }
      }
    };

    loadTickets();

    return () => {
      ignore = true;
    };
  }, [statusFilter]);

  const handleOpenDetails = async (ticketId) => {
    setModalOpen(true);
    setSelectedTicket(null);
    setDetailError("");
    setDetailLoading(true);

    try {
      const { ticket } = await getTicketById(ticketId);
      setSelectedTicket(ticket);
    } catch (err) {
      setDetailError(getErrorMessage(err, "Failed to load ticket details"));
    } finally {
      setDetailLoading(false);
    }
  };

  const handleCloseModal = () => {
    setModalOpen(false);
    setSelectedTicket(null);
    setDetailError("");
  };

  return (
    <div className="container page">
      <div className="page-header">
        <div>
          <div className="page-eyebrow">Attendee Wallet</div>
          <h1 className="page-title">My Tickets &amp; QR Passes</h1>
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
                onClick={() => setStatusFilter(option.value)}
              >
                {option.label}
              </button>
            );
          })}
        </div>
      </div>

      {error && <div className="alert-error">{error}</div>}

      {loading ? (
        <div className="loading-state font-mono">Loading your QR passes...</div>
      ) : tickets.length === 0 ? (
        <div className="empty-state">
          <p style={{ marginTop: 0, marginBottom: "1rem" }}>
            {statusFilter
              ? `You have no ${statusFilter} tickets.`
              : "You don't have any tickets yet."}
          </p>
          <Link to="/events" className="btn btn-primary">
            Browse Events
          </Link>
        </div>
      ) : (
        <div className="grid-2">
          {tickets.map((ticket) => {
            const event = ticket.event || {};
            const isValid = ticket.status === "valid";

            return (
              <article key={ticket._id} className="card card-shadow">
                {/* Badges row */}
                <div
                  style={{
                    display: "flex",
                    flexWrap: "wrap",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: "0.5rem",
                    marginBottom: "0.75rem",
                  }}
                >
                  <div style={{ display: "flex", gap: "0.45rem", flexWrap: "wrap" }}>
                    <span className={getStatusBadgeClass(ticket.status)}>
                      {ticket.status}
                    </span>
                    <span className="badge badge-accent">
                      <Ticket size={12} />
                      {ticket.ticketType}
                    </span>
                  </div>
                  {event.category && (
                    <span className="badge">{event.category}</span>
                  )}
                </div>

                {/* Event info */}
                <h2 style={{ fontSize: "1.25rem", marginBottom: "0.5rem" }}>
                  {event._id ? (
                    <Link to={`/events/${event._id}`}>{event.title}</Link>
                  ) : (
                    event.title || "Event Ticket"
                  )}
                </h2>

                <div
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    gap: "0.3rem",
                    fontSize: "0.88rem",
                  }}
                >
                  {event.date && (
                    <span
                      className="text-muted"
                      style={{ display: "inline-flex", alignItems: "center", gap: "0.4rem" }}
                    >
                      <Calendar size={14} />
                      {formatDate(event.date)}
                    </span>
                  )}
                  {event.venue && (
                    <span
                      className="text-muted"
                      style={{ display: "inline-flex", alignItems: "center", gap: "0.4rem" }}
                    >
                      <MapPin size={14} />
                      {event.venue}
                    </span>
                  )}
                </div>

                <hr className="ticket-divider" />

                {/* Scannable QR Code */}
                <div
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    gap: "0.6rem",
                    padding: "0.5rem 0",
                    opacity: isValid ? 1 : 0.45,
                  }}
                >
                  <div
                    style={{
                      backgroundColor: "#ffffff",
                      border: "1.5px solid var(--border)",
                      padding: "0.75rem",
                    }}
                  >
                    <QRCodeSVG value={ticket.qrCode} size={148} />
                  </div>
                  <span
                    className="font-mono"
                    style={{ fontSize: "0.82rem", fontWeight: 700 }}
                  >
                    {ticket.qrCode}
                  </span>
                  {ticket.status === "expired" && (
                    <span className="font-mono text-muted" style={{ fontSize: "0.75rem" }}>
                      Event has passed — ticket expired
                    </span>
                  )}
                </div>

                <hr className="ticket-divider" />

                <button
                  type="button"
                  className="btn btn-secondary btn-block"
                  onClick={() => handleOpenDetails(ticket._id)}
                >
                  <Eye size={15} />
                  View Full Ticket
                </button>
              </article>
            );
          })}
        </div>
      )}

      {/* Full Ticket Details Modal (GET /api/tickets/:ticketId) */}
      {modalOpen && (
        <div
          onClick={handleCloseModal}
          style={{
            position: "fixed",
            inset: 0,
            backgroundColor: "rgba(22, 20, 18, 0.6)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "1rem",
            zIndex: 50,
          }}
        >
          <div
            className="card card-shadow"
            onClick={(e) => e.stopPropagation()}
            style={{
              width: "100%",
              maxWidth: "480px",
              maxHeight: "90vh",
              overflowY: "auto",
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: "1rem",
              }}
            >
              <h2 style={{ fontSize: "1.25rem", textTransform: "uppercase" }}>
                Ticket Pass Details
              </h2>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={handleCloseModal}
                aria-label="Close modal"
                style={{ padding: "0.35rem 0.55rem" }}
              >
                <X size={16} />
              </button>
            </div>

            {detailLoading ? (
              <div className="loading-state font-mono">Loading ticket...</div>
            ) : detailError ? (
              <div className="alert-error">{detailError}</div>
            ) : selectedTicket ? (
              <div>
                <div
                  style={{
                    display: "flex",
                    gap: "0.5rem",
                    flexWrap: "wrap",
                    marginBottom: "0.75rem",
                  }}
                >
                  <span className={getStatusBadgeClass(selectedTicket.status)}>
                    {selectedTicket.status}
                  </span>
                  <span className="badge badge-accent">
                    {selectedTicket.ticketType}
                  </span>
                </div>

                <h3 style={{ fontSize: "1.35rem", marginBottom: "0.6rem" }}>
                  {selectedTicket.event?.title || "Event"}
                </h3>

                {/* Large scannable QR */}
                <div
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    gap: "0.5rem",
                    padding: "1rem",
                    backgroundColor: "var(--surface-tint)",
                    border: "1.5px solid var(--border-soft)",
                    marginBottom: "1rem",
                  }}
                >
                  <div
                    style={{
                      backgroundColor: "#ffffff",
                      border: "1.5px solid var(--border)",
                      padding: "0.85rem",
                    }}
                  >
                    <QRCodeSVG value={selectedTicket.qrCode} size={190} />
                  </div>
                  <span className="font-mono" style={{ fontWeight: 700 }}>
                    {selectedTicket.qrCode}
                  </span>
                </div>

                {/* Details list */}
                <div
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    gap: "0.55rem",
                    fontSize: "0.9rem",
                  }}
                >
                  {selectedTicket.user?.name && (
                    <div style={{ display: "flex", alignItems: "center", gap: "0.45rem" }}>
                      <User size={15} />
                      <span>
                        <strong>Holder:</strong> {selectedTicket.user.name} (
                        {selectedTicket.user.email})
                      </span>
                    </div>
                  )}
                  {selectedTicket.event?.date && (
                    <div style={{ display: "flex", alignItems: "center", gap: "0.45rem" }}>
                      <Calendar size={15} />
                      <span>{formatDate(selectedTicket.event.date)}</span>
                    </div>
                  )}
                  {selectedTicket.event?.venue && (
                    <div style={{ display: "flex", alignItems: "center", gap: "0.45rem" }}>
                      <MapPin size={15} />
                      <span>{selectedTicket.event.venue}</span>
                    </div>
                  )}
                </div>

                <hr className="ticket-divider" />

                <div
                  className="font-mono text-muted"
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    gap: "0.3rem",
                    fontSize: "0.78rem",
                  }}
                >
                  <span>Ticket ID: {selectedTicket._id}</span>
                  {selectedTicket.booking?._id && (
                    <span>Booking ID: {selectedTicket.booking._id}</span>
                  )}
                  <span>Issued: {formatDate(selectedTicket.createdAt)}</span>
                  {selectedTicket.checkedInAt && (
                    <span className="text-success" style={{ fontWeight: 700 }}>
                      Checked In: {formatDate(selectedTicket.checkedInAt)}
                    </span>
                  )}
                </div>
              </div>
            ) : null}
          </div>
        </div>
      )}
    </div>
  );
}
