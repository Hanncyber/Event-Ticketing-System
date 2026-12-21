import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  BarChart3,
  Flag,
  Percent,
  ReceiptText,
  Search,
  Star,
  Ticket,
  UserX,
  Wallet,
  X,
} from "lucide-react";
import CapacityBar from "../components/CapacityBar";
import { formatActivityTime, formatEventDate, formatNumber } from "../data/formatters";
import {
  getBookingDetails,
  getOrganizerBookings,
  getOrganizerFlags,
  removeFlaggedAttendee,
} from "../services/bookingService";
import { getEventTotals } from "../services/eventService";
import { FlagAttendeeDialog, formatFlagType } from "./FlaggedAttendees";

const bookingStatuses = ["All", "confirmed", "pending", "cancelled"];

function capitalize(text) {
  if (!text) return "";
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function summarizeBookingItems(items) {
  if (!items || items.length === 0) return "No items";
  const parts = [];
  for (let i = 0; i < items.length; i++) {
    parts.push(items[i].quantity + " × " + items[i].ticketType);
  }
  return parts.join(", ");
}

export default function Bookings({ events, dashboard, loading, error, onRetry, onFlagCreated }) {
  const [selectedEventId, setSelectedEventId] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [searchInput, setSearchInput] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [page, setPage] = useState(1);

  const [bookings, setBookings] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 0 });
  const [bookingsLoading, setBookingsLoading] = useState(true);
  const [bookingsError, setBookingsError] = useState("");
  const [flagsList, setFlagsList] = useState([]);
  const [flagTarget, setFlagTarget] = useState(null);
  const [confirmRemoveFlagId, setConfirmRemoveFlagId] = useState(null);
  const [removingFlagId, setRemovingFlagId] = useState(null);
  const [removeMessage, setRemoveMessage] = useState("");
  const [removeError, setRemoveError] = useState("");

  async function handleRemoveFromEvent(flagId) {
    setRemovingFlagId(flagId);
    setRemoveError("");
    setRemoveMessage("");

    try {
      const result = await removeFlaggedAttendee(flagId);
      setConfirmRemoveFlagId(null);
      setRemoveMessage(
        `Attendee removed from event (${result.cancelledBookingsCount} booking(s) and ${result.cancelledTicketsCount} ticket(s) cancelled, seats restored).`
      );
      await loadFlags();
      await loadBookings(selectedEventId, statusFilter, searchTerm, page);
      if (onFlagCreated) {
        onFlagCreated();
      }
    } catch (err) {
      setRemoveError(err.message || "Could not remove attendee from event.");
      setConfirmRemoveFlagId(null);
    } finally {
      setRemovingFlagId(null);
    }
  }

  async function loadFlags() {
    try {
      const data = await getOrganizerFlags({ page: 1, limit: 100 });
      setFlagsList(data.flags || []);
    } catch {
      // Flags list is optional for showing already-flagged badges.
    }
  }

  useEffect(() => {
    loadFlags();
  }, []);

  function findExistingFlag(eventId, userId) {
    for (let i = 0; i < flagsList.length; i++) {
      const flag = flagsList[i];
      const flagEventId = flag.event ? flag.event._id : "";
      const flagUserId = flag.flaggedUser ? flag.flaggedUser._id : "";
      if (flagEventId === eventId && flagUserId === userId) {
        return flag;
      }
    }
    return null;
  }

  async function loadBookings(nextEventId, nextStatus, nextSearch, nextPage) {
    setBookingsLoading(true);
    setBookingsError("");

    try {
      const data = await getOrganizerBookings({
        eventId: nextEventId,
        status: nextStatus,
        search: nextSearch,
        page: nextPage,
        limit: 10,
      });
      setBookings(data.bookings || []);
      setPagination(data.pagination || { page: nextPage, limit: 10, total: 0, totalPages: 0 });
    } catch (err) {
      setBookingsError(err.message || "Could not load bookings.");
    } finally {
      setBookingsLoading(false);
    }
  }

  useEffect(() => {
    loadBookings(selectedEventId, statusFilter, searchTerm, page);
  }, [selectedEventId, statusFilter, searchTerm, page]);

  function handleSearchSubmit(e) {
    e.preventDefault();
    setPage(1);
    setSearchTerm(searchInput.trim());
  }

  function handleEventFilterChange(e) {
    setSelectedEventId(e.target.value);
    setPage(1);
  }

  function handleStatusChange(nextStatus) {
    setStatusFilter(nextStatus);
    setPage(1);
  }

  function clearBookingFilters() {
    setSelectedEventId("");
    setStatusFilter("All");
    setSearchInput("");
    setSearchTerm("");
    setPage(1);
  }

  // Organizer-wide metrics from backend dashboard summary + real events
  let eventsGross = 0;
  let totalSoldFromEvents = 0;
  let totalCapacityFromEvents = 0;
  for (let i = 0; i < events.length; i++) {
    const totals = getEventTotals(events[i]);
    if (events[i].status !== "cancelled") {
      eventsGross += totals.gross;
      totalSoldFromEvents += totals.sold;
      totalCapacityFromEvents += totals.capacity;
    }
  }

  const summary = dashboard && dashboard.summary ? dashboard.summary : null;
  const bookingSummary = summary ? summary.bookings : { total: 0, confirmed: 0, pending: 0, cancelled: 0, confirmedBookingValue: 0 };
  const ticketSummary = summary ? summary.tickets : { total: 0, valid: 0, used: 0, cancelled: 0, checkInRate: 0 };
  const reviewSummary = summary ? summary.reviews : { totalReviews: 0, averageRating: 0 };
  const flagSummary = summary ? summary.flags : { totalFlags: 0 };

  const revenue =
    bookingSummary.confirmedBookingValue > eventsGross
      ? bookingSummary.confirmedBookingValue
      : eventsGross;

  const sellThroughRate =
    totalCapacityFromEvents > 0
      ? Math.round((totalSoldFromEvents / totalCapacityFromEvents) * 100)
      : 0;

  const activeTicketTotal = ticketSummary.valid + ticketSummary.used;
  const checkInRateText =
    activeTicketTotal > 0 ? Math.round(ticketSummary.checkInRate) + "%" : "—";

  const confirmedPct = bookingSummary.total > 0 ? Math.round((bookingSummary.confirmed / bookingSummary.total) * 100) : 0;
  const pendingPct = bookingSummary.total > 0 ? Math.round((bookingSummary.pending / bookingSummary.total) * 100) : 0;
  const cancelledBookingPct = bookingSummary.total > 0 ? Math.round((bookingSummary.cancelled / bookingSummary.total) * 100) : 0;

  const usedTicketPct = ticketSummary.total > 0 ? Math.round((ticketSummary.used / ticketSummary.total) * 100) : 0;
  const validTicketPct = ticketSummary.total > 0 ? Math.round((ticketSummary.valid / ticketSummary.total) * 100) : 0;
  const cancelledTicketPct = ticketSummary.total > 0 ? Math.round((ticketSummary.cancelled / ticketSummary.total) * 100) : 0;

  return (
    <div className="workspace-glow">
      <div className="container workspace-page">
        <header className="page-heading">
          <div>
            <span className="eyebrow">Performance &amp; Orders</span>
            <h1>Events &amp; Bookings Analytics</h1>
            <p>Review sales, booking statuses, ticket check-ins, and event performance.</p>
          </div>
          <Link className="button" to="/flags">
            <Flag size={16} aria-hidden="true" /> Flagged Attendees ({formatNumber(flagSummary.totalFlags)})
          </Link>
        </header>

        {loading ? (
          <section className="panel empty-state">
            <p role="status">Loading analytics...</p>
          </section>
        ) : error ? (
          <section className="panel empty-state">
            <h2>Could not load analytics</h2>
            <p role="alert">{error}</p>
            <button className="button button--primary" onClick={onRetry}>Try again</button>
          </section>
        ) : (
          <>
            <section className="stats-grid" aria-label="Analytics overview">
              <article className="panel stat-card">
                <div>
                  <h2>Total Income</h2>
                  <Wallet size={17} aria-hidden="true" />
                </div>
                <strong>{formatNumber(revenue)} <span>EGP</span></strong>
              </article>
              <article className="panel stat-card">
                <div>
                  <h2>Total Bookings</h2>
                  <ReceiptText size={17} aria-hidden="true" />
                </div>
                <strong>{formatNumber(bookingSummary.total)}</strong>
              </article>
              <article className="panel stat-card">
                <div>
                  <h2>Sell-Through Rate</h2>
                  <Percent size={17} aria-hidden="true" />
                </div>
                <strong>{sellThroughRate}%</strong>
              </article>
              <article className="panel stat-card">
                <div>
                  <h2>Check-In Rate</h2>
                  <Ticket size={17} aria-hidden="true" />
                </div>
                <strong>{checkInRateText}</strong>
              </article>
            </section>

            <section className="analytics-breakdown-grid" aria-label="Status breakdowns">
              <article className="panel analytics-card">
                <header className="card-heading">
                  <div>
                    <h2>Booking Status Breakdown</h2>
                    <p>Confirmed booking value: {formatNumber(bookingSummary.confirmedBookingValue)} EGP</p>
                  </div>
                  <span className="card-icon"><ReceiptText size={18} aria-hidden="true" /></span>
                </header>
                <div className="breakdown-list">
                  <BreakdownRow label="Confirmed" count={bookingSummary.confirmed} percent={confirmedPct} tone="good" />
                  <BreakdownRow label="Pending" count={bookingSummary.pending} percent={pendingPct} tone="mid" />
                  <BreakdownRow label="Cancelled" count={bookingSummary.cancelled} percent={cancelledBookingPct} tone="muted" />
                </div>
              </article>

              <article className="panel analytics-card">
                <header className="card-heading">
                  <div>
                    <h2>Ticket &amp; Feedback Summary</h2>
                    <p>{formatNumber(ticketSummary.total)} tickets issued across your events</p>
                  </div>
                  <span className="card-icon"><BarChart3 size={18} aria-hidden="true" /></span>
                </header>
                <div className="breakdown-list">
                  <BreakdownRow label="Checked In (Used)" count={ticketSummary.used} percent={usedTicketPct} tone="good" />
                  <BreakdownRow label="Valid (Not Checked In)" count={ticketSummary.valid} percent={validTicketPct} tone="mid" />
                  <BreakdownRow label="Cancelled" count={ticketSummary.cancelled} percent={cancelledTicketPct} tone="muted" />
                </div>
                <div className="mini-metrics-row">
                  <span>
                    <Star size={14} aria-hidden="true" />
                    Rating: <strong>{reviewSummary.totalReviews > 0 ? reviewSummary.averageRating + " / 5" : "No reviews"}</strong> ({reviewSummary.totalReviews})
                  </span>
                  <span>
                    <Flag size={14} aria-hidden="true" />
                    Flags: <strong>{formatNumber(flagSummary.totalFlags)}</strong>
                  </span>
                </div>
              </article>
            </section>

            <section className="panel analytics-section" aria-label="Event performance">
              <header className="section-head">
                <div>
                  <h2>Event Performance</h2>
                  <p>Select any event to open its detailed ticket-tier, booking, and attendee analytics.</p>
                </div>
              </header>

              {events.length === 0 ? (
                <p className="empty-copy">No events created yet.</p>
              ) : (
                <div className="table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Event</th>
                        <th>Status</th>
                        <th>Date</th>
                        <th>Ticket Sales</th>
                        <th>Income</th>
                        <th>Details</th>
                      </tr>
                    </thead>
                    <tbody>
                      {events.map((event) => {
                        const totals = getEventTotals(event);
                        const eventRate =
                          totals.capacity > 0
                            ? Math.round((totals.sold / totals.capacity) * 100)
                            : 0;

                        return (
                          <tr key={event.id}>
                            <td>
                              <strong>{event.title}</strong>
                              <span className="table-sub">{event.category} · {event.venue}</span>
                            </td>
                            <td>
                              <span className="status-badge" data-status={event.status}>
                                <span aria-hidden="true" />{capitalize(event.status)}
                              </span>
                            </td>
                            <td>{formatEventDate(event.date, false)}</td>
                            <td className="table-capacity-cell">
                              <CapacityBar sold={totals.sold} capacity={totals.capacity} />
                              <span className="table-sub">{eventRate}% sold</span>
                            </td>
                            <td className="mono-cell">{formatNumber(totals.gross)} EGP</td>
                            <td>
                              <Link className="button table-button" to={"/events/" + event.id + "/analytics"}>
                                <BarChart3 size={14} aria-hidden="true" /> Analytics
                              </Link>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            <section className="panel analytics-section" aria-label="All bookings">
              <header className="section-head">
                <div>
                  <h2>All Bookings</h2>
                  <p>Filter bookings across all your events and flag attendees if needed.</p>
                </div>
              </header>

              <div className="bookings-toolbar">
                <form className="bookings-search-form" onSubmit={handleSearchSubmit}>
                  <label className="search-box">
                    <Search size={17} aria-hidden="true" />
                    <span className="sr-only">Search attendee name or email</span>
                    <input
                      type="search"
                      value={searchInput}
                      placeholder="Search attendee name or email"
                      onChange={(e) => setSearchInput(e.target.value)}
                    />
                  </label>
                  <button type="submit" className="button">Search</button>
                </form>

                <div className="bookings-filters-right">
                  <select
                    aria-label="Filter by event"
                    className="event-filter-select"
                    value={selectedEventId}
                    onChange={handleEventFilterChange}
                  >
                    <option value="">All events</option>
                    {events.map((event) => (
                      <option key={event.id} value={event.id}>{event.title}</option>
                    ))}
                  </select>

                  <div className="status-filters" role="group" aria-label="Booking status">
                    {bookingStatuses.map((item) => (
                      <button
                        key={item}
                        type="button"
                        className="button filter-button"
                        aria-pressed={statusFilter === item}
                        onClick={() => handleStatusChange(item)}
                      >
                        {capitalize(item)}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {removeMessage && (
                <p className="results-count" role="status" style={{ fontWeight: 600 }}>
                  {removeMessage}
                </p>
              )}
              {removeError && (
                <p className="inline-feedback" role="alert" style={{ marginBottom: "0.75rem" }}>
                  {removeError}
                </p>
              )}

              {bookingsLoading ? (
                <p className="empty-copy" role="status">Loading bookings...</p>
              ) : bookingsError ? (
                <div className="inline-feedback" role="alert">
                  <p>{bookingsError}</p>
                </div>
              ) : bookings.length === 0 ? (
                <div className="empty-bookings">
                  <p className="empty-copy">No bookings found for the current filters.</p>
                  {(selectedEventId || statusFilter !== "All" || searchTerm) && (
                    <button type="button" className="button" onClick={clearBookingFilters}>
                      Clear filters
                    </button>
                  )}
                </div>
              ) : (
                <>
                  <p className="results-count" role="status">
                    Showing {bookings.length} of {pagination.total} {pagination.total === 1 ? "booking" : "bookings"}
                  </p>
                  <div className="table-wrap">
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>Attendee</th>
                          <th>Event</th>
                          <th>Tickets</th>
                          <th>Total</th>
                          <th>Status</th>
                          <th>Booked At</th>
                          <th>Action</th>
                        </tr>
                      </thead>
                      <tbody>
                        {bookings.map((booking) => {
                          const bookingEventId = booking.event ? booking.event._id : "";
                          const bookingUserId = booking.user ? booking.user._id : "";
                          const existingFlag = findExistingFlag(bookingEventId, bookingUserId);

                          return (
                            <tr key={booking._id}>
                              <td>
                                <strong>{booking.user ? booking.user.name : "Unknown"}</strong>
                                <span className="table-sub">{booking.user ? booking.user.email : ""}</span>
                              </td>
                              <td>
                                <strong>{booking.event ? booking.event.title : "Event"}</strong>
                                {booking.event && booking.event.date && (
                                  <span className="table-sub">{formatEventDate(booking.event.date, false)}</span>
                                )}
                              </td>
                              <td>{summarizeBookingItems(booking.items)}</td>
                              <td className="mono-cell">{formatNumber(booking.totalPrice || 0)} EGP</td>
                              <td>
                                <span className="booking-badge" data-booking-status={booking.status}>
                                  {capitalize(booking.status)}
                                </span>
                              </td>
                              <td className="mono-cell">
                                {booking.createdAt ? formatActivityTime(booking.createdAt) : "—"}
                              </td>
                              <td>
                                {existingFlag ? (
                                  <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "0.45rem" }}>
                                    <span className="booking-badge flag-badge" title={existingFlag.reason}>
                                      <Flag size={12} aria-hidden="true" /> {formatFlagType(existingFlag.type)}
                                    </span>
                                    {existingFlag.actionTaken === "removed_from_event" ? (
                                      <span className="booking-badge flag-badge">Removed</span>
                                    ) : confirmRemoveFlagId === existingFlag._id ? (
                                      <>
                                        <button
                                          type="button"
                                          className="button button--primary table-button"
                                          disabled={removingFlagId === existingFlag._id}
                                          onClick={() => handleRemoveFromEvent(existingFlag._id)}
                                        >
                                          {removingFlagId === existingFlag._id ? "Removing..." : "Confirm"}
                                        </button>
                                        <button
                                          type="button"
                                          className="button table-button"
                                          disabled={removingFlagId === existingFlag._id}
                                          onClick={() => setConfirmRemoveFlagId(null)}
                                        >
                                          Cancel
                                        </button>
                                      </>
                                    ) : (
                                      <button
                                        type="button"
                                        className="button table-button"
                                        onClick={() => {
                                          setRemoveError("");
                                          setRemoveMessage("");
                                          setConfirmRemoveFlagId(existingFlag._id);
                                        }}
                                      >
                                        <UserX size={13} aria-hidden="true" /> Remove
                                      </button>
                                    )}
                                  </div>
                                ) : booking.user && booking.event ? (
                                  <button
                                    type="button"
                                    className="button table-button"
                                    onClick={() =>
                                      setFlagTarget({
                                        event: booking.event,
                                        attendee: booking.user,
                                      })
                                    }
                                  >
                                    <Flag size={14} aria-hidden="true" /> Flag Attendee
                                  </button>
                                ) : (
                                  "—"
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
          </>
        )}

        {flagTarget && (
          <FlagAttendeeDialog
            presetEvent={flagTarget.event}
            presetAttendee={flagTarget.attendee}
            onFlagged={async () => {
              setFlagTarget(null);
              await loadFlags();
              if (onFlagCreated) {
                onFlagCreated();
              }
            }}
            onClose={() => setFlagTarget(null)}
          />
        )}
      </div>
    </div>
  );
}

function BreakdownRow({ label, count, percent, tone }) {
  return (
    <div className="breakdown-row">
      <div className="breakdown-row-top">
        <span>{label}</span>
        <strong>{formatNumber(count)} <small>({percent}%)</small></strong>
      </div>
      <div className="breakdown-track">
        <div
          className={"breakdown-fill breakdown-fill--" + tone}
          style={{ width: percent + "%" }}
        />
      </div>
    </div>
  );
}

export function BookingDetailsDialog({ bookingId, onClose }) {
  const dialogRef = useRef(null);
  const [details, setDetails] = useState(null);
  const [loading, setLoading] = useState(true);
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

  useEffect(() => {
    async function loadDetails() {
      setLoading(true);
      setError("");
      try {
        const data = await getBookingDetails(bookingId);
        setDetails(data);
      } catch (err) {
        setError(err.message || "Could not load booking details.");
      } finally {
        setLoading(false);
      }
    }

    loadDetails();
  }, [bookingId]);

  function handleCancel(event) {
    event.preventDefault();
    onClose();
  }

  return (
    <dialog className="workspace-dialog" ref={dialogRef} aria-labelledby="booking-details-title" onCancel={handleCancel}>
      <header className="panel-heading">
        <h2 id="booking-details-title">Booking &amp; Tickets</h2>
        <button type="button" className="button icon-button" aria-label="Close dialog" onClick={onClose}>
          <X size={19} aria-hidden="true" />
        </button>
      </header>

      <div className="dialog-content">
        {loading ? (
          <p role="status">Loading booking details...</p>
        ) : error ? (
          <p className="inline-feedback" role="alert">{error}</p>
        ) : details && details.booking ? (
          <>
            <div className="booking-modal-summary">
              <div>
                <span className="eyebrow">Attendee</span>
                <strong>{details.booking.user ? details.booking.user.name : "Unknown"}</strong>
                <p>{details.booking.user ? details.booking.user.email : ""}</p>
              </div>
              <div>
                <span className="eyebrow">Event</span>
                <strong>{details.booking.event ? details.booking.event.title : "Event"}</strong>
                <p>
                  {formatNumber(details.booking.totalPrice || 0)} EGP ·{" "}
                  <span className="booking-badge" data-booking-status={details.booking.status}>
                    {capitalize(details.booking.status)}
                  </span>
                </p>
              </div>
            </div>

            <div className="booking-tickets-section">
              <span className="eyebrow">
                Issued Tickets ({details.tickets ? details.tickets.length : 0})
              </span>
              {!details.tickets || details.tickets.length === 0 ? (
                <p className="empty-copy">No tickets generated for this booking.</p>
              ) : (
                <ul className="booking-ticket-list">
                  {details.tickets.map((ticket) => (
                    <li key={ticket._id} className="booking-ticket-item">
                      <div className="booking-ticket-top">
                        <strong>{ticket.ticketType}</strong>
                        <span className="booking-badge" data-booking-status={ticket.status}>
                          {capitalize(ticket.status)}
                        </span>
                      </div>
                      <span className="mono-line">QR: {ticket.qrCode}</span>
                      <span className="mono-line">ID: {ticket._id}</span>
                      {ticket.checkedInAt && (
                        <span className="mono-line">
                          Checked in: {formatActivityTime(ticket.checkedInAt)}
                        </span>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </>
        ) : null}

        <div className="dialog-actions">
          <button type="button" className="button button--primary" onClick={onClose}>Close</button>
        </div>
      </div>
    </dialog>
  );
}
