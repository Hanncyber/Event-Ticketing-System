import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Flag, Plus, UserX, X } from "lucide-react";
import { formatActivityTime, formatEventDate } from "../data/formatters";
import {
  flagAttendee,
  getEventAttendees,
  getOrganizerFlags,
  removeFlaggedAttendee,
} from "../services/bookingService";

export const FLAG_TYPE_OPTIONS = [
  { value: "no_show", label: "No-show" },
  { value: "cancelled_without_notice", label: "Cancelled without notice" },
  { value: "misrepresented_event", label: "Misrepresented event" },
  { value: "inappropriate_content", label: "Inappropriate content" },
  { value: "fraud", label: "Fraud" },
  { value: "spam", label: "Spam" },
  { value: "other", label: "Other" },
];

export function formatFlagType(type) {
  for (let i = 0; i < FLAG_TYPE_OPTIONS.length; i++) {
    if (FLAG_TYPE_OPTIONS[i].value === type) {
      return FLAG_TYPE_OPTIONS[i].label;
    }
  }
  return type || "";
}

export default function FlaggedAttendees({ events, onFlagCreated }) {
  const [selectedEventId, setSelectedEventId] = useState("");
  const [selectedType, setSelectedType] = useState("All");
  const [page, setPage] = useState(1);

  const [flags, setFlags] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 12, total: 0, totalPages: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showFlagModal, setShowFlagModal] = useState(false);

  const [confirmRemoveId, setConfirmRemoveId] = useState(null);
  const [removingId, setRemovingId] = useState(null);
  const [actionMessage, setActionMessage] = useState("");
  const [actionError, setActionError] = useState("");

  async function loadFlags(nextEventId, nextType, nextPage) {
    setLoading(true);
    setError("");

    try {
      const data = await getOrganizerFlags({
        eventId: nextEventId,
        type: nextType,
        page: nextPage,
        limit: 12,
      });
      setFlags(data.flags || []);
      setPagination(data.pagination || { page: nextPage, limit: 12, total: 0, totalPages: 0 });
    } catch (err) {
      setError(err.message || "Could not load flagged attendees.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadFlags(selectedEventId, selectedType, page);
  }, [selectedEventId, selectedType, page]);

  function handleClearFilters() {
    setSelectedEventId("");
    setSelectedType("All");
    setPage(1);
  }

  async function handleFlagSuccess() {
    setShowFlagModal(false);
    setPage(1);
    await loadFlags(selectedEventId, selectedType, 1);
    if (onFlagCreated) {
      onFlagCreated();
    }
  }

  async function handleRemoveAttendee(flagId) {
    setRemovingId(flagId);
    setActionError("");
    setActionMessage("");

    try {
      const result = await removeFlaggedAttendee(flagId);

      setFlags((prev) =>
        prev.map((item) =>
          item._id === flagId
            ? {
                ...item,
                actionTaken: result.flag.actionTaken,
                actionTakenAt: result.flag.actionTakenAt,
              }
            : item
        )
      );

      setConfirmRemoveId(null);
      setActionMessage(
        `Attendee removed from event (${result.cancelledBookingsCount} booking(s) and ${result.cancelledTicketsCount} ticket(s) cancelled, seats restored).`
      );

      if (onFlagCreated) {
        onFlagCreated();
      }
    } catch (err) {
      setActionError(err.message || "Could not remove attendee from event.");
      setConfirmRemoveId(null);
    } finally {
      setRemovingId(null);
    }
  }

  return (
    <div className="workspace-glow">
      <div className="container workspace-page">
        <header className="page-heading">
          <div>
            <span className="eyebrow">Attendee Moderation</span>
            <h1>Flagged Attendees</h1>
            <p>Track no-shows and flagged attendees across the events you organize.</p>
          </div>
          <div className="page-heading-actions">
            <Link className="button" to="/analytics">
              <ArrowLeft size={16} aria-hidden="true" /> Back to Analytics
            </Link>
            {events.length > 0 && (
              <button
                type="button"
                className="button button--primary"
                onClick={() => setShowFlagModal(true)}
              >
                <Plus size={16} aria-hidden="true" /> Flag Attendee
              </button>
            )}
          </div>
        </header>

        <section className="panel analytics-section" aria-label="Flagged attendees list">
          <div className="bookings-toolbar">
            <div className="bookings-filters-right">
              <select
                aria-label="Filter flags by event"
                className="event-filter-select"
                value={selectedEventId}
                onChange={(e) => {
                  setSelectedEventId(e.target.value);
                  setPage(1);
                }}
              >
                <option value="">All events</option>
                {events.map((event) => (
                  <option key={event.id} value={event.id}>{event.title}</option>
                ))}
              </select>

              <select
                aria-label="Filter flags by type"
                className="event-filter-select"
                value={selectedType}
                onChange={(e) => {
                  setSelectedType(e.target.value);
                  setPage(1);
                }}
              >
                <option value="All">All flag types</option>
                {FLAG_TYPE_OPTIONS.map((item) => (
                  <option key={item.value} value={item.value}>{item.label}</option>
                ))}
              </select>

              {(selectedEventId || selectedType !== "All") && (
                <button type="button" className="button" onClick={handleClearFilters}>
                  Clear filters
                </button>
              )}
            </div>
          </div>

          {actionMessage && (
            <p className="results-count" role="status" style={{ fontWeight: 600 }}>
              {actionMessage}
            </p>
          )}
          {actionError && (
            <p className="inline-feedback" role="alert" style={{ marginBottom: "0.75rem" }}>
              {actionError}
            </p>
          )}

          {loading ? (
            <p className="empty-copy" role="status">Loading flagged attendees...</p>
          ) : error ? (
            <div className="empty-bookings">
              <p className="inline-feedback" role="alert">{error}</p>
              <button
                type="button"
                className="button button--primary"
                onClick={() => loadFlags(selectedEventId, selectedType, page)}
              >
                Try again
              </button>
            </div>
          ) : flags.length === 0 ? (
            <div className="empty-bookings">
              <p className="empty-copy">
                {selectedEventId || selectedType !== "All"
                  ? "No flags match the selected filters."
                  : "No attendees have been flagged yet."}
              </p>
            </div>
          ) : (
            <>
              <p className="results-count" role="status">
                Showing {flags.length} of {pagination.total} {pagination.total === 1 ? "flag" : "flags"}
              </p>
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Attendee</th>
                      <th>Event</th>
                      <th>Type</th>
                      <th>Reason</th>
                      <th>Flagged At</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {flags.map((flag) => {
                      const isAttendeeFlag = flag.flaggedUser?.role === "attendee";
                      const isRemoved = flag.actionTaken === "removed_from_event";
                      const isConfirming = confirmRemoveId === flag._id;
                      const isRemoving = removingId === flag._id;

                      return (
                        <tr key={flag._id}>
                          <td>
                            <strong>{flag.flaggedUser ? flag.flaggedUser.name : "Unknown"}</strong>
                            <span className="table-sub">
                              {flag.flaggedUser ? flag.flaggedUser.email : ""}
                            </span>
                          </td>
                          <td>
                            {flag.event ? (
                              <>
                                <Link to={"/events/" + flag.event._id + "/analytics"}>
                                  <strong>{flag.event.title}</strong>
                                </Link>
                                {flag.event.date && (
                                  <span className="table-sub">{formatEventDate(flag.event.date, false)}</span>
                                )}
                              </>
                            ) : (
                              <strong>Event</strong>
                            )}
                          </td>
                          <td>
                            <span className="booking-badge flag-badge">
                              <Flag size={12} aria-hidden="true" /> {formatFlagType(flag.type)}
                            </span>
                          </td>
                          <td className="flag-reason-cell">{flag.reason}</td>
                          <td className="mono-cell">
                            {flag.createdAt ? formatActivityTime(flag.createdAt) : "—"}
                          </td>
                          <td>
                            {!isAttendeeFlag ? (
                              <span className="table-sub">—</span>
                            ) : isRemoved ? (
                              <span className="booking-badge flag-badge">Removed</span>
                            ) : isConfirming ? (
                              <div style={{ display: "flex", gap: "0.4rem", flexWrap: "wrap" }}>
                                <button
                                  type="button"
                                  className="button button--primary"
                                  disabled={isRemoving}
                                  onClick={() => handleRemoveAttendee(flag._id)}
                                  style={{ padding: "0.3rem 0.65rem", fontSize: "0.78rem" }}
                                >
                                  {isRemoving ? "Removing..." : "Confirm"}
                                </button>
                                <button
                                  type="button"
                                  className="button"
                                  disabled={isRemoving}
                                  onClick={() => setConfirmRemoveId(null)}
                                  style={{ padding: "0.3rem 0.65rem", fontSize: "0.78rem" }}
                                >
                                  Cancel
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                className="button"
                                onClick={() => {
                                  setActionError("");
                                  setActionMessage("");
                                  setConfirmRemoveId(flag._id);
                                }}
                                style={{ padding: "0.35rem 0.7rem", fontSize: "0.8rem" }}
                              >
                                <UserX size={14} aria-hidden="true" /> Remove from Event
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {pagination.totalPages > 1 && (
                <div className="pagination-row">
                  <button
                    type="button"
                    className="button"
                    disabled={page <= 1}
                    onClick={() => setPage(page - 1)}
                  >
                    Previous
                  </button>
                  <span className="pagination-label">
                    Page {pagination.page} of {pagination.totalPages}
                  </span>
                  <button
                    type="button"
                    className="button"
                    disabled={page >= pagination.totalPages}
                    onClick={() => setPage(page + 1)}
                  >
                    Next
                  </button>
                </div>
              )}
            </>
          )}
        </section>

        {showFlagModal && (
          <FlagAttendeeDialog
            events={events}
            onFlagged={handleFlagSuccess}
            onClose={() => setShowFlagModal(false)}
          />
        )}
      </div>
    </div>
  );
}

export function FlagAttendeeDialog({ events, presetEvent, presetAttendee, onFlagged, onClose }) {
  const dialogRef = useRef(null);

  const initialEventId = presetEvent
    ? presetEvent._id || presetEvent.id
    : events && events.length > 0
      ? events[0].id
      : "";

  const [eventId, setEventId] = useState(initialEventId);
  const [attendeeId, setAttendeeId] = useState(presetAttendee ? presetAttendee._id : "");
  const [attendeesList, setAttendeesList] = useState([]);
  const [loadingAttendees, setLoadingAttendees] = useState(false);

  const [type, setType] = useState("no_show");
  const [reason, setReason] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) {
      dialog.showModal();
    }
    return () => {
      if (dialog && dialog.open) {
        dialog.close();
      }
    };
  }, []);

  // When opened without a preset attendee, load attendees who booked the selected event.
  useEffect(() => {
    if (presetAttendee || !eventId) return;

    async function loadEventRoster() {
      setLoadingAttendees(true);
      setError("");
      try {
        const data = await getEventAttendees(eventId, { page: 1, limit: 100 });
        const list = data.attendees || [];
        setAttendeesList(list);

        let firstUnflagged = "";
        for (let i = 0; i < list.length; i++) {
          if (!list[i].isFlagged) {
            firstUnflagged = list[i].attendee._id;
            break;
          }
        }
        setAttendeeId(firstUnflagged);
      } catch (err) {
        setAttendeesList([]);
        setAttendeeId("");
        setError(err.message || "Could not load attendees for this event.");
      } finally {
        setLoadingAttendees(false);
      }
    }

    loadEventRoster();
  }, [eventId, presetAttendee]);

  function handleCancel(event) {
    event.preventDefault();
    onClose();
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (submitting) return;

    const cleanReason = reason.trim();
    if (!eventId) {
      setError("Please select an event.");
      return;
    }
    if (!attendeeId) {
      setError("Please select an attendee who booked this event.");
      return;
    }
    if (!cleanReason) {
      setError("Please enter a reason for flagging this attendee.");
      return;
    }

    setError("");
    setSubmitting(true);

    try {
      await flagAttendee({
        eventId: eventId,
        flaggedUserId: attendeeId,
        type: type,
        reason: cleanReason,
      });
      await onFlagged();
    } catch (err) {
      setError(err.message || "Could not flag this attendee.");
      setSubmitting(false);
    }
  }

  return (
    <dialog className="workspace-dialog" ref={dialogRef} aria-labelledby="flag-dialog-title" onCancel={handleCancel}>
      <header className="panel-heading">
        <h2 id="flag-dialog-title">Flag Attendee</h2>
        <button type="button" className="button icon-button" aria-label="Close dialog" onClick={onClose}>
          <X size={19} aria-hidden="true" />
        </button>
      </header>

      <form className="dialog-content" onSubmit={handleSubmit}>
        <div className="form-grid">
          {presetEvent && presetAttendee ? (
            <div className="form-field form-field--wide booking-modal-summary" style={{ marginBottom: 0 }}>
              <div>
                <span className="eyebrow">Attendee</span>
                <strong>{presetAttendee.name}</strong>
                <p>{presetAttendee.email}</p>
              </div>
              <div>
                <span className="eyebrow">Event</span>
                <strong>{presetEvent.title}</strong>
              </div>
            </div>
          ) : (
            <>
              <label className="form-field form-field--wide">
                <span className="mono">Event</span>
                <select value={eventId} onChange={(e) => setEventId(e.target.value)} disabled={submitting}>
                  {(events || []).map((item) => (
                    <option key={item.id} value={item.id}>{item.title}</option>
                  ))}
                </select>
              </label>

              <label className="form-field form-field--wide">
                <span className="mono">Attendee</span>
                {loadingAttendees ? (
                  <p className="form-help">Loading attendees who booked this event...</p>
                ) : attendeesList.length === 0 ? (
                  <p className="form-help">No attendees have booked this event yet.</p>
                ) : (
                  <select
                    value={attendeeId}
                    onChange={(e) => setAttendeeId(e.target.value)}
                    disabled={submitting}
                    required
                  >
                    <option value="">Select an attendee</option>
                    {attendeesList.map((row) => (
                      <option
                        key={row.attendee._id}
                        value={row.attendee._id}
                        disabled={row.isFlagged}
                      >
                        {row.attendee.name} ({row.attendee.email})
                        {row.isFlagged ? " — Already flagged" : ""}
                      </option>
                    ))}
                  </select>
                )}
              </label>
            </>
          )}

          <label className="form-field form-field--wide">
            <span className="mono">Flag type</span>
            <select value={type} onChange={(e) => setType(e.target.value)} disabled={submitting}>
              {FLAG_TYPE_OPTIONS.map((item) => (
                <option key={item.value} value={item.value}>{item.label}</option>
              ))}
            </select>
          </label>

          <label className="form-field form-field--wide">
            <span className="mono">Reason</span>
            <textarea
              rows={3}
              maxLength={500}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Explain why you are flagging this attendee (e.g., booked 2 tickets and did not show up)."
              disabled={submitting}
              required
            />
          </label>
        </div>

        {error && <p className="inline-feedback" role="alert">{error}</p>}

        <div className="dialog-actions">
          <button type="button" className="button" onClick={onClose} disabled={submitting}>
            Cancel
          </button>
          <button
            type="submit"
            className="button button--primary"
            disabled={submitting || !attendeeId}
          >
            <Flag size={15} aria-hidden="true" />
            {submitting ? "Submitting..." : "Submit Flag"}
          </button>
        </div>
      </form>
    </dialog>
  );
}
