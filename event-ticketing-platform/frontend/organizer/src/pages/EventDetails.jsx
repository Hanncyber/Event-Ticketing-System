import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  CalendarDays,
  Eye,
  Flag,
  MapPin,
  Percent,
  ReceiptText,
  ScanLine,
  Search,
  Star,
  Ticket,
  Users,
  UserX,
  Wallet,
} from "lucide-react";
import CapacityBar from "../components/CapacityBar";
import { formatActivityTime, formatEventDate, formatNumber } from "../data/formatters";
import {
  getEventAttendees,
  getEventBookings,
  removeFlaggedAttendee,
} from "../services/bookingService";
import { getEventAnalytics } from "../services/ticketService";
import { BookingDetailsDialog } from "./Bookings";
import { FlagAttendeeDialog, formatFlagType } from "./FlaggedAttendees";

const bookingStatuses = ["All", "confirmed", "pending", "cancelled"];
const checkInFilters = [
  { value: "All", label: "All" },
  { value: "checked_in", label: "Checked In" },
  { value: "partial", label: "Partial" },
  { value: "not_checked_in", label: "Not Checked In" },
];

function capitalize(text) {
  if (!text) return "";
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function formatCheckInLabel(status) {
  if (status === "checked_in") return "Checked In";
  if (status === "partial") return "Partial";
  return "Not Checked In";
}

function summarizeItems(items) {
  if (!items || items.length === 0) return "No items";
  const parts = [];
  for (let i = 0; i < items.length; i++) {
    parts.push(items[i].quantity + " × " + items[i].ticketType);
  }
  return parts.join(", ");
}

export default function EventDetails({ events }) {
  const { eventId } = useParams();
  const navigate = useNavigate();

  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [activeTab, setActiveTab] = useState("bookings");

  // Event bookings tab state
  const [bookingStatus, setBookingStatus] = useState("All");
  const [bookingSearchInput, setBookingSearchInput] = useState("");
  const [bookingSearch, setBookingSearch] = useState("");
  const [bookingPage, setBookingPage] = useState(1);
  const [eventBookings, setEventBookings] = useState([]);
  const [bookingPagination, setBookingPagination] = useState({ page: 1, total: 0, totalPages: 0 });
  const [bookingsLoading, setBookingsLoading] = useState(true);
  const [bookingsError, setBookingsError] = useState("");

  // Event attendee roster tab state
  const [attendeeBookingStatus, setAttendeeBookingStatus] = useState("All");
  const [checkInFilter, setCheckInFilter] = useState("All");
  const [attendeeSearchInput, setAttendeeSearchInput] = useState("");
  const [attendeeSearch, setAttendeeSearch] = useState("");
  const [attendeePage, setAttendeePage] = useState(1);
  const [attendees, setAttendees] = useState([]);
  const [attendeePagination, setAttendeePagination] = useState({ page: 1, total: 0, totalPages: 0 });
  const [attendeesLoading, setAttendeesLoading] = useState(true);
  const [attendeesError, setAttendeesError] = useState("");

  const [selectedBookingId, setSelectedBookingId] = useState(null);
  const [flagTarget, setFlagTarget] = useState(null);
  const [rosterReloadCount, setRosterReloadCount] = useState(0);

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
      setRosterReloadCount((count) => count + 1);
      await loadAnalytics(eventId);
    } catch (err) {
      setRemoveError(err.message || "Could not remove attendee from event.");
      setConfirmRemoveFlagId(null);
    } finally {
      setRemovingFlagId(null);
    }
  }

  async function loadAnalytics(targetId) {
    setLoading(true);
    setError("");
    try {
      const data = await getEventAnalytics(targetId);
      setAnalytics(data);
    } catch (err) {
      setError(err.message || "Could not load event analytics.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (!eventId) return;
    loadAnalytics(eventId);
  }, [eventId]);

  useEffect(() => {
    if (!eventId) return;

    async function loadBookings() {
      setBookingsLoading(true);
      setBookingsError("");
      try {
        const data = await getEventBookings(eventId, {
          status: bookingStatus,
          search: bookingSearch,
          page: bookingPage,
          limit: 10,
        });
        setEventBookings(data.bookings || []);
        setBookingPagination(data.pagination || { page: 1, total: 0, totalPages: 0 });
      } catch (err) {
        setBookingsError(err.message || "Could not load event bookings.");
      } finally {
        setBookingsLoading(false);
      }
    }

    loadBookings();
  }, [eventId, bookingStatus, bookingSearch, bookingPage]);

  useEffect(() => {
    if (!eventId) return;

    async function loadRoster() {
      setAttendeesLoading(true);
      setAttendeesError("");
      try {
        const data = await getEventAttendees(eventId, {
          bookingStatus: attendeeBookingStatus,
          checkInStatus: checkInFilter,
          search: attendeeSearch,
          page: attendeePage,
          limit: 10,
        });
        setAttendees(data.attendees || []);
        setAttendeePagination(data.pagination || { page: 1, total: 0, totalPages: 0 });
      } catch (err) {
        setAttendeesError(err.message || "Could not load attendees.");
      } finally {
        setAttendeesLoading(false);
      }
    }

    loadRoster();
  }, [eventId, attendeeBookingStatus, checkInFilter, attendeeSearch, attendeePage, rosterReloadCount]);

  function handleEventSwitch(e) {
    const nextId = e.target.value;
    if (!nextId) return;
    setBookingPage(1);
    setAttendeePage(1);
    navigate("/events/" + nextId + "/analytics");
  }

  function handleBookingSearch(e) {
    e.preventDefault();
    setBookingPage(1);
    setBookingSearch(bookingSearchInput.trim());
  }

  function handleAttendeeSearch(e) {
    e.preventDefault();
    setAttendeePage(1);
    setAttendeeSearch(attendeeSearchInput.trim());
  }

  // Keep event revenue consistent with ticket sales (same logic as Dashboard)
  let eventRevenue = 0;
  if (analytics && analytics.event) {
    let tierSalesTotal = 0;
    const tiers = analytics.ticketTypes || [];
    for (let i = 0; i < tiers.length; i++) {
      tierSalesTotal += (tiers[i].price || 0) * (tiers[i].sold || 0);
    }

    const confirmedValue = analytics.bookings ? analytics.bookings.confirmedBookingValue || 0 : 0;
    if (analytics.event.status === "cancelled") {
      eventRevenue = 0;
    } else if (confirmedValue > tierSalesTotal) {
      eventRevenue = confirmedValue;
    } else {
      eventRevenue = tierSalesTotal;
    }
  }

  return (
    <div className="workspace-glow">
      <div className="container workspace-page">
        <header className="page-heading">
          <div>
            <span className="eyebrow">Event Analytics</span>
            <h1>{analytics && analytics.event ? analytics.event.title : "Event Performance"}</h1>
            {analytics && analytics.event && (
              <div className="event-detail-meta">
                <span className="status-badge" data-status={analytics.event.status}>
                  <span aria-hidden="true" />{capitalize(analytics.event.status)}
                </span>
                <span><CalendarDays size={15} aria-hidden="true" /> {formatEventDate(analytics.event.date)}</span>
                <span><MapPin size={15} aria-hidden="true" /> {analytics.event.venue}</span>
              </div>
            )}
          </div>

          <div className="page-heading-actions">
            {events && events.length > 1 && (
              <select
                aria-label="Switch event"
                className="event-filter-select"
                value={eventId || ""}
                onChange={handleEventSwitch}
              >
                {events.map((item) => (
                  <option key={item.id} value={item.id}>{item.title}</option>
                ))}
              </select>
            )}
            {analytics && analytics.event && analytics.event.status === "active" && (
              <Link className="button button--primary" to={"/check-in?eventId=" + eventId}>
                <ScanLine size={16} aria-hidden="true" /> Validate Tickets
              </Link>
            )}
            <Link className="button" to="/analytics">
              <ArrowLeft size={16} aria-hidden="true" /> All Analytics
            </Link>
          </div>
        </header>

        {loading ? (
          <section className="panel empty-state">
            <p role="status">Loading event analytics...</p>
          </section>
        ) : error ? (
          <section className="panel empty-state">
            <h2>Could not load event analytics</h2>
            <p role="alert">{error}</p>
            <button className="button button--primary" onClick={() => loadAnalytics(eventId)}>Try again</button>
          </section>
        ) : analytics ? (
          <>
            <section className="stats-grid" aria-label="Event KPIs">
              <article className="panel stat-card">
                <div>
                  <h2>Event Income</h2>
                  <Wallet size={17} aria-hidden="true" />
                </div>
                <strong>{formatNumber(eventRevenue)} <span>EGP</span></strong>
              </article>
              <article className="panel stat-card">
                <div>
                  <h2>Tickets Sold</h2>
                  <Ticket size={17} aria-hidden="true" />
                </div>
                <strong>
                  {formatNumber(analytics.inventory.totalSold)} <span>/ {formatNumber(analytics.inventory.totalCapacity)}</span>
                </strong>
              </article>
              <article className="panel stat-card">
                <div>
                  <h2>Sell-Through</h2>
                  <Percent size={17} aria-hidden="true" />
                </div>
                <strong>{Math.round(analytics.inventory.sellThroughRate)}%</strong>
              </article>
              <article className="panel stat-card">
                <div>
                  <h2>Check-In Rate</h2>
                  <Users size={17} aria-hidden="true" />
                </div>
                <strong>
                  {analytics.tickets.valid + analytics.tickets.used > 0
                    ? Math.round(analytics.tickets.checkInRate) + "%"
                    : "—"}
                </strong>
              </article>
            </section>

            <section className="analytics-breakdown-grid" aria-label="Bookings and engagement summary">
              <article className="panel analytics-card">
                <header className="card-heading">
                  <div>
                    <h2>Bookings Summary</h2>
                    <p>{formatNumber(analytics.bookings.uniqueActiveAttendees)} unique active attendees</p>
                  </div>
                  <span className="card-icon"><ReceiptText size={18} aria-hidden="true" /></span>
                </header>
                <div className="checkin-stats">
                  <div className="checkin-stat">
                    <span>Total</span>
                    <strong>{formatNumber(analytics.bookings.total)}</strong>
                  </div>
                  <div className="checkin-stat">
                    <span>Confirmed</span>
                    <strong>{formatNumber(analytics.bookings.confirmed)}</strong>
                  </div>
                  <div className="checkin-stat">
                    <span>Pending</span>
                    <strong>{formatNumber(analytics.bookings.pending)}</strong>
                  </div>
                  <div className="checkin-stat">
                    <span>Cancelled</span>
                    <strong>{formatNumber(analytics.bookings.cancelled)}</strong>
                  </div>
                </div>
              </article>

              <article className="panel analytics-card">
                <header className="card-heading">
                  <div>
                    <h2>Tickets, Reviews &amp; Flags</h2>
                    <p>Confirmed booking value: {formatNumber(analytics.bookings.confirmedBookingValue)} EGP</p>
                  </div>
                  <span className="card-icon"><Ticket size={18} aria-hidden="true" /></span>
                </header>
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
                    <span>Remaining Seats</span>
                    <strong>{formatNumber(analytics.inventory.remainingTickets)}</strong>
                  </div>
                </div>
                <div className="mini-metrics-row">
                  <span>
                    <Star size={14} aria-hidden="true" />
                    Rating: <strong>{analytics.reviews.totalReviews > 0 ? analytics.reviews.averageRating + " / 5" : "No reviews"}</strong> ({analytics.reviews.totalReviews})
                  </span>
                  <span>
                    <Flag size={14} aria-hidden="true" />
                    Flags: <strong>{formatNumber(analytics.flags.totalFlags)}</strong>
                  </span>
                </div>
              </article>
            </section>

            <section className="panel analytics-section" aria-label="Ticket type breakdown">
              <header className="section-head">
                <div>
                  <h2>Ticket Type Breakdown</h2>
                  <p>Sales, remaining inventory, revenue, and check-ins for each ticket tier.</p>
                </div>
              </header>

              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Ticket Type</th>
                      <th>Price</th>
                      <th>Sold / Capacity</th>
                      <th>Remaining</th>
                      <th>Sales Value</th>
                      <th>Check-Ins</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(analytics.ticketTypes || []).map((tier) => {
                      const tierValue =
                        tier.confirmedBookingValue > (tier.price || 0) * (tier.sold || 0)
                          ? tier.confirmedBookingValue
                          : (tier.price || 0) * (tier.sold || 0);
                      const tierActiveTickets = tier.tickets.valid + tier.tickets.used;

                      return (
                        <tr key={tier._id}>
                          <td><strong>{tier.name}</strong></td>
                          <td className="mono-cell">{formatNumber(tier.price)} EGP</td>
                          <td className="table-capacity-cell">
                            <CapacityBar sold={tier.sold} capacity={tier.quantity} />
                            <span className="table-sub">{Math.round(tier.sellThroughRate)}% sold</span>
                          </td>
                          <td className="mono-cell">{formatNumber(tier.remaining)}</td>
                          <td className="mono-cell">{formatNumber(tierValue)} EGP</td>
                          <td className="mono-cell">
                            {tier.tickets.used} / {tierActiveTickets}
                            {tierActiveTickets > 0 ? " (" + Math.round(tier.tickets.checkInRate) + "%)" : ""}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>

            <section className="panel analytics-section" aria-label="Event bookings and attendees">
              <div className="checkin-mode-tabs" role="tablist" style={{ marginBottom: "1rem" }}>
                <button
                  type="button"
                  role="tab"
                  className="button filter-button"
                  aria-selected={activeTab === "bookings"}
                  aria-pressed={activeTab === "bookings"}
                  onClick={() => setActiveTab("bookings")}
                >
                  <ReceiptText size={16} aria-hidden="true" /> Event Bookings ({analytics.bookings.total})
                </button>
                <button
                  type="button"
                  role="tab"
                  className="button filter-button"
                  aria-selected={activeTab === "attendees"}
                  aria-pressed={activeTab === "attendees"}
                  onClick={() => setActiveTab("attendees")}
                >
                  <Users size={16} aria-hidden="true" /> Attendee Roster ({analytics.bookings.uniqueActiveAttendees})
                </button>
              </div>

              {activeTab === "bookings" ? (
                <>
                  <div className="bookings-toolbar">
                    <form className="bookings-search-form" onSubmit={handleBookingSearch}>
                      <label className="search-box">
                        <Search size={17} aria-hidden="true" />
                        <span className="sr-only">Search attendee</span>
                        <input
                          type="search"
                          value={bookingSearchInput}
                          placeholder="Search attendee name or email"
                          onChange={(e) => setBookingSearchInput(e.target.value)}
                        />
                      </label>
                      <button type="submit" className="button">Search</button>
                    </form>

                    <div className="status-filters" role="group" aria-label="Filter bookings by status">
                      {bookingStatuses.map((item) => (
                        <button
                          key={item}
                          type="button"
                          className="button filter-button"
                          aria-pressed={bookingStatus === item}
                          onClick={() => {
                            setBookingStatus(item);
                            setBookingPage(1);
                          }}
                        >
                          {capitalize(item)}
                        </button>
                      ))}
                    </div>
                  </div>

                  {bookingsLoading ? (
                    <p className="empty-copy" role="status">Loading event bookings...</p>
                  ) : bookingsError ? (
                    <p className="inline-feedback" role="alert">{bookingsError}</p>
                  ) : eventBookings.length === 0 ? (
                    <p className="empty-copy">No bookings found for this event.</p>
                  ) : (
                    <>
                      <div className="table-wrap">
                        <table className="data-table">
                          <thead>
                            <tr>
                              <th>Attendee</th>
                              <th>Tickets</th>
                              <th>Total</th>
                              <th>Status</th>
                              <th>Booked At</th>
                              <th>Action</th>
                            </tr>
                          </thead>
                          <tbody>
                            {eventBookings.map((booking) => (
                              <tr key={booking._id}>
                                <td>
                                  <strong>{booking.user ? booking.user.name : "Unknown"}</strong>
                                  <span className="table-sub">{booking.user ? booking.user.email : ""}</span>
                                </td>
                                <td>{summarizeItems(booking.items)}</td>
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
                                  <button
                                    type="button"
                                    className="button table-button"
                                    onClick={() => setSelectedBookingId(booking._id)}
                                  >
                                    <Eye size={14} aria-hidden="true" /> Tickets
                                  </button>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>

                      {bookingPagination.totalPages > 1 && (
                        <div className="pagination-row">
                          <button
                            type="button"
                            className="button"
                            disabled={bookingPage <= 1}
                            onClick={() => setBookingPage(bookingPage - 1)}
                          >
                            Previous
                          </button>
                          <span className="pagination-label">
                            Page {bookingPagination.page} of {bookingPagination.totalPages}
                          </span>
                          <button
                            type="button"
                            className="button"
                            disabled={bookingPage >= bookingPagination.totalPages}
                            onClick={() => setBookingPage(bookingPage + 1)}
                          >
                            Next
                          </button>
                        </div>
                      )}
                    </>
                  )}
                </>
              ) : (
                <>
                  <div className="bookings-toolbar">
                    <form className="bookings-search-form" onSubmit={handleAttendeeSearch}>
                      <label className="search-box">
                        <Search size={17} aria-hidden="true" />
                        <span className="sr-only">Search attendee</span>
                        <input
                          type="search"
                          value={attendeeSearchInput}
                          placeholder="Search attendee name or email"
                          onChange={(e) => setAttendeeSearchInput(e.target.value)}
                        />
                      </label>
                      <button type="submit" className="button">Search</button>
                    </form>

                    <div className="bookings-filters-right">
                      <select
                        aria-label="Filter attendees by booking status"
                        className="event-filter-select"
                        value={attendeeBookingStatus}
                        onChange={(e) => {
                          setAttendeeBookingStatus(e.target.value);
                          setAttendeePage(1);
                        }}
                      >
                        <option value="All">All booking statuses</option>
                        <option value="confirmed">Confirmed</option>
                        <option value="pending">Pending</option>
                        <option value="cancelled">Cancelled</option>
                      </select>

                      <div className="status-filters" role="group" aria-label="Filter attendees by check-in">
                        {checkInFilters.map((item) => (
                          <button
                            key={item.value}
                            type="button"
                            className="button filter-button"
                            aria-pressed={checkInFilter === item.value}
                            onClick={() => {
                              setCheckInFilter(item.value);
                              setAttendeePage(1);
                            }}
                          >
                            {item.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  {attendeesLoading ? (
                    <p className="empty-copy" role="status">Loading attendees...</p>
                  ) : attendeesError ? (
                    <p className="inline-feedback" role="alert">{attendeesError}</p>
                  ) : attendees.length === 0 ? (
                    <p className="empty-copy">No attendees match the selected filters.</p>
                  ) : (
                    <>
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
                      <div className="table-wrap">
                        <table className="data-table">
                          <thead>
                            <tr>
                              <th>Attendee</th>
                              <th>Bookings</th>
                              <th>Tickets Booked</th>
                              <th>Confirmed Value</th>
                              <th>Check-In Status</th>
                              <th>Flagged</th>
                            </tr>
                          </thead>
                          <tbody>
                            {attendees.map((row) => {
                              const flagId = row.flag?._id;
                              const isRemoved = row.flag?.actionTaken === "removed_from_event";
                              const isConfirming = flagId && confirmRemoveFlagId === flagId;
                              const isRemoving = flagId && removingFlagId === flagId;

                              return (
                                <tr key={row.attendee._id}>
                                  <td>
                                    <strong>{row.attendee.name}</strong>
                                    <span className="table-sub">{row.attendee.email}</span>
                                  </td>
                                  <td className="mono-cell">{row.bookingSummary.bookingCount}</td>
                                  <td className="mono-cell">
                                    {row.tickets.used} used / {row.bookingSummary.totalTicketsBooked} booked
                                  </td>
                                  <td className="mono-cell">
                                    {formatNumber(row.bookingSummary.confirmedBookingValue)} EGP
                                  </td>
                                  <td>
                                    <span className="booking-badge" data-booking-status={row.checkInStatus}>
                                      {formatCheckInLabel(row.checkInStatus)}
                                    </span>
                                  </td>
                                  <td>
                                    {row.isFlagged && row.flag ? (
                                      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "0.45rem" }}>
                                        <span className="booking-badge flag-badge" title={row.flag.reason}>
                                          <Flag size={12} aria-hidden="true" /> {formatFlagType(row.flag.type)}
                                        </span>

                                        {isRemoved ? (
                                          <span className="booking-badge flag-badge">Removed</span>
                                        ) : isConfirming ? (
                                          <>
                                            <button
                                              type="button"
                                              className="button button--primary table-button"
                                              disabled={isRemoving}
                                              onClick={() => handleRemoveFromEvent(flagId)}
                                            >
                                              {isRemoving ? "Removing..." : "Confirm"}
                                            </button>
                                            <button
                                              type="button"
                                              className="button table-button"
                                              disabled={isRemoving}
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
                                              setConfirmRemoveFlagId(flagId);
                                            }}
                                          >
                                            <UserX size={13} aria-hidden="true" /> Remove
                                          </button>
                                        )}
                                      </div>
                                    ) : (
                                      <button
                                        type="button"
                                        className="button table-button"
                                        onClick={() => setFlagTarget(row.attendee)}
                                      >
                                        <Flag size={14} aria-hidden="true" /> Flag
                                      </button>
                                    )}
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>

                      {attendeePagination.totalPages > 1 && (
                        <div className="pagination-row">
                          <button
                            type="button"
                            className="button"
                            disabled={attendeePage <= 1}
                            onClick={() => setAttendeePage(attendeePage - 1)}
                          >
                            Previous
                          </button>
                          <span className="pagination-label">
                            Page {attendeePagination.page} of {attendeePagination.totalPages}
                          </span>
                          <button
                            type="button"
                            className="button"
                            disabled={attendeePage >= attendeePagination.totalPages}
                            onClick={() => setAttendeePage(attendeePage + 1)}
                          >
                            Next
                          </button>
                        </div>
                      )}
                    </>
                  )}
                </>
              )}
            </section>
          </>
        ) : null}

        {selectedBookingId && (
          <BookingDetailsDialog
            bookingId={selectedBookingId}
            onClose={() => setSelectedBookingId(null)}
          />
        )}

        {flagTarget && analytics && analytics.event && (
          <FlagAttendeeDialog
            presetEvent={analytics.event}
            presetAttendee={flagTarget}
            onFlagged={async () => {
              setFlagTarget(null);
              setRosterReloadCount(rosterReloadCount + 1);
              await loadAnalytics(eventId);
            }}
            onClose={() => setFlagTarget(null)}
          />
        )}
      </div>
    </div>
  );
}
