import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowLeft, CheckCircle2, Hash, QrCode, ScanLine, XCircle } from "lucide-react";
import { formatEventDate, formatNumber } from "../data/formatters";
import { getEventAnalytics, validateTicketForEvent } from "../services/ticketService";

export default function CheckIn({ events, loading, onCheckedIn }) {
  const [searchParams, setSearchParams] = useSearchParams();
  const eventIdFromUrl = searchParams.get("eventId") || "";

  const [selectedEventId, setSelectedEventId] = useState(eventIdFromUrl);
  const [mode, setMode] = useState("qr");
  const [inputValue, setInputValue] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState(null);
  const [history, setHistory] = useState([]);
  const [analytics, setAnalytics] = useState(null);
  const [loadingStats, setLoadingStats] = useState(false);

  // Pick the URL eventId if provided, or default to the first active event.
  useEffect(() => {
    if (eventIdFromUrl) {
      setSelectedEventId(eventIdFromUrl);
      return;
    }

    if (!selectedEventId && events.length > 0) {
      let firstActive = null;
      for (let i = 0; i < events.length; i++) {
        if (events[i].status === "active") {
          firstActive = events[i];
          break;
        }
      }
      if (firstActive) {
        setSelectedEventId(firstActive.id);
      } else {
        setSelectedEventId(events[0].id);
      }
    }
  }, [eventIdFromUrl, events, selectedEventId]);

  // Load check-in counts for the selected event from the backend.
  async function loadEventStats(targetEventId) {
    if (!targetEventId) {
      setAnalytics(null);
      return;
    }

    setLoadingStats(true);
    try {
      const data = await getEventAnalytics(targetEventId);
      setAnalytics(data);
    } catch {
      setAnalytics(null);
    } finally {
      setLoadingStats(false);
    }
  }

  useEffect(() => {
    loadEventStats(selectedEventId);
  }, [selectedEventId]);

  let selectedEvent = null;
  for (let i = 0; i < events.length; i++) {
    if (events[i].id === selectedEventId) {
      selectedEvent = events[i];
      break;
    }
  }

  function handleEventChange(e) {
    const nextId = e.target.value;
    setSelectedEventId(nextId);
    setResult(null);
    setInputValue("");
    if (nextId) {
      setSearchParams({ eventId: nextId }, { replace: true });
    }
  }

  function handleModeChange(nextMode) {
    setMode(nextMode);
    setInputValue("");
    setResult(null);
  }

  async function handleValidate(e) {
    e.preventDefault();
    if (submitting) return;

    setSubmitting(true);
    setResult(null);

    const submittedValue = inputValue.trim();

    try {
      const data = await validateTicketForEvent(selectedEventId, mode, submittedValue);
      const checkedAt = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

      setResult({
        valid: true,
        message: data.message,
        ticket: data.ticket,
        holder: data.holder,
      });

      setHistory([
        {
          id: data.ticket._id + "-" + Date.now(),
          valid: true,
          code: data.ticket.qrCode,
          ticketId: data.ticket._id,
          ticketType: data.ticket.ticketType,
          eventTitle: selectedEvent ? selectedEvent.title : "",
          message: data.message,
          time: checkedAt,
        },
        ...history,
      ]);

      setInputValue("");
      await loadEventStats(selectedEventId);
      if (onCheckedIn) {
        onCheckedIn();
      }
    } catch (err) {
      const checkedAt = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
      const errorMessage = err.message || "Ticket validation failed.";

      setResult({
        valid: false,
        message: errorMessage,
      });

      setHistory([
        {
          id: "err-" + Date.now(),
          valid: false,
          code: submittedValue,
          ticketId: "",
          ticketType: "",
          eventTitle: selectedEvent ? selectedEvent.title : "",
          message: errorMessage,
          time: checkedAt,
        },
        ...history,
      ]);
    } finally {
      setSubmitting(false);
    }
  }

  const isEventActive = selectedEvent && selectedEvent.status === "active";

  return (
    <div className="workspace-glow">
      <div className="container workspace-page">
        <header className="page-heading">
          <div>
            <span className="eyebrow">Ticket Check-In</span>
            <h1>Validate Tickets</h1>
            <p>Check in attendees by QR code or ticket ID for any event you organize.</p>
          </div>
          <Link className="button" to="/events">
            <ArrowLeft size={16} aria-hidden="true" /> Back to My Events
          </Link>
        </header>

        {loading ? (
          <section className="panel empty-state">
            <p role="status">Loading your events...</p>
          </section>
        ) : events.length === 0 ? (
          <section className="panel empty-state">
            <h2>No events yet</h2>
            <p>Create an event first before validating tickets.</p>
            <Link className="button button--primary" to="/events">Go to My Events</Link>
          </section>
        ) : (
          <div className="checkin-layout">
            <section className="panel checkin-panel">
              <div className="checkin-event-picker">
                <label className="form-field">
                  <span className="mono">Select Event</span>
                  <select value={selectedEventId} onChange={handleEventChange}>
                    {events.map((event) => (
                      <option key={event.id} value={event.id}>
                        {event.title} ({event.status}) · {formatEventDate(event.date, false)}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              {selectedEvent && (
                <div className="checkin-event-summary">
                  <div>
                    <strong>{selectedEvent.title}</strong>
                    <span>{selectedEvent.venue} · {formatEventDate(selectedEvent.date)}</span>
                  </div>
                  <span className="status-badge" data-status={selectedEvent.status}>
                    <span aria-hidden="true" />
                    {selectedEvent.status.charAt(0).toUpperCase() + selectedEvent.status.slice(1)}
                  </span>
                </div>
              )}

              {analytics && analytics.tickets && (
                <div className="checkin-stats">
                  <div className="checkin-stat">
                    <span>Checked In</span>
                    <strong>{formatNumber(analytics.tickets.used)}</strong>
                  </div>
                  <div className="checkin-stat">
                    <span>Valid Left</span>
                    <strong>{formatNumber(analytics.tickets.valid)}</strong>
                  </div>
                  <div className="checkin-stat">
                    <span>Cancelled</span>
                    <strong>{formatNumber(analytics.tickets.cancelled)}</strong>
                  </div>
                  <div className="checkin-stat">
                    <span>Check-in Rate</span>
                    <strong>
                      {analytics.tickets.valid + analytics.tickets.used > 0
                        ? Math.round(analytics.tickets.checkInRate) + "%"
                        : "—"}
                    </strong>
                  </div>
                </div>
              )}
              {loadingStats && !analytics && (
                <p className="form-help">Loading event check-in counts...</p>
              )}

              {selectedEvent && !isEventActive ? (
                <p className="inline-feedback" role="alert">
                  Only active events can validate tickets. This event is {selectedEvent.status}.
                </p>
              ) : (
                <form className="checkin-form" onSubmit={handleValidate}>
                  <div className="checkin-mode-tabs" role="group" aria-label="Validation method">
                    <button
                      type="button"
                      className="button filter-button"
                      aria-pressed={mode === "qr"}
                      onClick={() => handleModeChange("qr")}
                    >
                      <QrCode size={16} aria-hidden="true" /> By QR Code
                    </button>
                    <button
                      type="button"
                      className="button filter-button"
                      aria-pressed={mode === "id"}
                      onClick={() => handleModeChange("id")}
                    >
                      <Hash size={16} aria-hidden="true" /> By Ticket ID
                    </button>
                  </div>

                  <label className="form-field">
                    <span className="mono">
                      {mode === "qr" ? "Ticket QR Code" : "Ticket ID"}
                    </span>
                    <input
                      type="text"
                      value={inputValue}
                      onChange={(e) => setInputValue(e.target.value)}
                      placeholder={
                        mode === "qr"
                          ? "TKT-A9F3C1E2B4D87610"
                          : "65f1a2b3c4d5e6f7a8b9c0d5"
                      }
                      autoComplete="off"
                      required
                    />
                  </label>

                  <button
                    type="submit"
                    className="button button--primary"
                    disabled={submitting || !selectedEventId}
                  >
                    <ScanLine size={17} aria-hidden="true" />
                    {submitting ? "Validating..." : "Validate & Check In"}
                  </button>
                </form>
              )}

              {result && (
                <div
                  className={result.valid ? "checkin-result checkin-result--valid" : "checkin-result checkin-result--invalid"}
                  role={result.valid ? "status" : "alert"}
                >
                  <div className="checkin-result-head">
                    {result.valid ? (
                      <CheckCircle2 size={20} aria-hidden="true" />
                    ) : (
                      <XCircle size={20} aria-hidden="true" />
                    )}
                    <strong>{result.valid ? "Valid Ticket — Checked In" : "Invalid Ticket"}</strong>
                  </div>
                  <p>{result.message}</p>
                  {result.valid && result.ticket && (
                    <div className="checkin-ticket-details">
                      <span><strong>Ticket Type:</strong> {result.ticket.ticketType}</span>
                      <span><strong>QR Code:</strong> {result.ticket.qrCode}</span>
                      <span><strong>Ticket ID:</strong> {result.ticket._id}</span>
                      <span><strong>Status:</strong> {result.ticket.status}</span>
                      {result.holder && result.holder.name && (
                        <span>
                          <strong>Attendee:</strong> {result.holder.name} ({result.holder.email})
                        </span>
                      )}
                    </div>
                  )}
                </div>
              )}
            </section>

            <section className="panel checkin-history-panel">
              <header className="card-heading">
                <div>
                  <h2>Recent Validations</h2>
                  <p>Checks done in this session</p>
                </div>
                <span className="card-icon"><ScanLine size={18} aria-hidden="true" /></span>
              </header>

              {history.length === 0 ? (
                <p className="empty-copy">No tickets checked yet in this session.</p>
              ) : (
                <ul className="activity-list">
                  {history.slice(0, 8).map((item) => (
                    <li key={item.id} className="activity-row">
                      <span className="activity-icon">
                        {item.valid ? (
                          <CheckCircle2 size={15} aria-hidden="true" />
                        ) : (
                          <XCircle size={15} aria-hidden="true" />
                        )}
                      </span>
                      <div>
                        <strong>{item.code || "Ticket"}</strong>
                        <span>
                          {item.valid
                            ? item.ticketType + " · Checked in"
                            : item.message}
                        </span>
                      </div>
                      <time>{item.time}</time>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        )}
      </div>
    </div>
  );
}
