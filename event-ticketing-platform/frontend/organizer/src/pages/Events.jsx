import { useState } from "react";
import { Link } from "react-router-dom";
import { BarChart3, CalendarDays, MapPin, Pencil, Plus, ScanLine, Search, XCircle } from "lucide-react";
import CapacityBar from "../components/CapacityBar";
import { formatEventDate, formatNumber } from "../data/formatters";
import { getEventTotals } from "../services/eventService";

const statusOptions = ["All", "active", "cancelled", "completed"];

function formatStatusLabel(status) {
  if (status === "All") return "All";
  if (!status) return "";
  return status.charAt(0).toUpperCase() + status.slice(1);
}

export default function Events({ events, loading, error, onRetry, onCreate, onEdit, onCancel }) {
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("All");
  const search = query.trim().toLowerCase();

  const visibleEvents = events.filter((event) => {
    const matchesStatus = status === "All" || event.status === status;
    const eventText = (event.title + " " + event.venue + " " + event.category).toLowerCase();
    return matchesStatus && eventText.includes(search);
  });

  function clearFilters() {
    setQuery("");
    setStatus("All");
  }

  return (
    <div className="workspace-glow">
      <div className="container workspace-page">
        <header className="page-heading">
          <div>
            <span className="eyebrow">Organizer workspace</span>
            <h1>My Events</h1>
            <p>Manage your events, ticket prices, and capacity.</p>
          </div>
          <button className="button button--primary" onClick={onCreate}>
            <Plus size={16} aria-hidden="true" /> Create Event
          </button>
        </header>
        <section className="event-controls" aria-label="Find events">
          <label className="search-box">
            <Search size={17} aria-hidden="true" />
            <span className="sr-only">Search events</span>
            <input
              type="search"
              value={query}
              placeholder="Search events or venues"
              onChange={(event) => setQuery(event.target.value)}
            />
          </label>
          <div className="status-filters" role="group" aria-label="Event status">
            {statusOptions.map((item) => (
              <button
                type="button"
                className="button filter-button"
                key={item}
                aria-pressed={status === item}
                onClick={() => setStatus(item)}
              >
                {formatStatusLabel(item)}
              </button>
            ))}
          </div>
        </section>

        {loading ? (
          <section className="panel empty-state" style={{ marginTop: "1rem" }}>
            <p role="status">Loading your events...</p>
          </section>
        ) : error ? (
          <section className="panel empty-state" style={{ marginTop: "1rem" }}>
            <h2>Could not load events</h2>
            <p role="alert">{error}</p>
            <button className="button button--primary" onClick={onRetry}>Try again</button>
          </section>
        ) : (
          <>
            <p className="results-count" role="status">
              {visibleEvents.length} {visibleEvents.length === 1 ? "event" : "events"}
            </p>
            {visibleEvents.length > 0 ? (
              <section className="events-grid" aria-label="Event results">
                {visibleEvents.map((event) => (
                  <EventCard key={event.id} event={event} onEdit={onEdit} onCancel={onCancel} />
                ))}
              </section>
            ) : (
              <section className="panel empty-state">
                <h2>{events.length ? "No matching events" : "Create your first event"}</h2>
                {events.length ? (
                  <>
                    <p>Try another search or clear your filters.</p>
                    <button className="button" onClick={clearFilters}>Clear filters</button>
                  </>
                ) : (
                  <button className="button button--primary" onClick={onCreate}>
                    <Plus size={16} aria-hidden="true" /> Create event
                  </button>
                )}
              </section>
            )}
          </>
        )}
      </div>
    </div>
  );
}

function EventCard({ event, onEdit, onCancel }) {
  const { sold, capacity, gross } = getEventTotals(event);
  const isActive = event.status === "active";
  const tiers = event.ticketTypes || [];

  return (
    <article className="panel event-card">
      {event.imageUrl && <EventImage key={event.imageUrl} url={event.imageUrl} />}
      <div className="event-card-top">
        <span className="eyebrow">{event.category}</span>
        <span className="status-badge" data-status={event.status}>
          <span aria-hidden="true" />{formatStatusLabel(event.status)}
        </span>
      </div>
      <h2>{event.title}</h2>
      {event.description && <p className="event-description">{event.description}</p>}
      <div className="event-meta">
        <span>
          <CalendarDays size={15} aria-hidden="true" />
          <time dateTime={event.date}>{formatEventDate(event.date)}</time>
        </span>
        <span><MapPin size={15} aria-hidden="true" />{event.venue}</span>
      </div>
      {tiers.length > 0 && (
        <ul className="event-tiers">
          {tiers.map((tier, index) => (
            <li key={tier._id || tier.name + "-" + index}>
              <span>{tier.name}</span>
              <span>{formatNumber(tier.price)} EGP · {tier.sold || 0}/{tier.quantity}</span>
            </li>
          ))}
        </ul>
      )}
      <CapacityBar sold={sold} capacity={capacity} />
      <div className="event-card-bottom">
        <div className="event-revenue">
          <span>Gross revenue</span>
          <strong>{formatNumber(gross)} <small>EGP</small></strong>
        </div>
        <div className="event-actions">
          <Link
            className="button"
            to={"/events/" + event.id + "/analytics"}
            aria-label={"View analytics for " + event.title}
          >
            <BarChart3 size={14} aria-hidden="true" /> Analytics
          </Link>
          {isActive && (
            <>
              <Link
                className="button"
                to={"/check-in?eventId=" + event.id}
                aria-label={"Validate tickets for " + event.title}
              >
                <ScanLine size={14} aria-hidden="true" /> Validate
              </Link>
              <button className="button" onClick={() => onEdit(event.id)} aria-label={"Edit " + event.title}>
                <Pencil size={14} aria-hidden="true" /> Edit
              </button>
              <button className="button button--quiet delete-button" onClick={() => onCancel(event.id)} aria-label={"Cancel " + event.title}>
                <XCircle size={14} aria-hidden="true" /> Cancel
              </button>
            </>
          )}
        </div>
      </div>
    </article>
  );
}

function EventImage({ url }) {
  const [failed, setFailed] = useState(false);
  if (failed) return null;

  return (
    <img
      className="event-image"
      src={url}
      alt=""
      loading="lazy"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
    />
  );
}
