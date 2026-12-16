import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, Search } from "lucide-react";
import { getEvents } from "../services/eventService";
import { getErrorMessage } from "../services/api";
import EventCard from "../components/EventCard";
import "../styles/events.css";

const QUICK_CATEGORIES = ["Tech", "Music", "Arts", "Sports", "Workshops", "Business"];

export default function Home() {
  const navigate = useNavigate();

  const [events, setEvents] = useState([]);
  const [totalEvents, setTotalEvents] = useState(0);
  const [searchText, setSearchText] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const loadFeaturedEvents = async () => {
      try {
        const data = await getEvents({ page: 1, limit: 6 });
        setEvents(data.events);
        setTotalEvents(data.pagination.total);
      } catch (err) {
        setError(getErrorMessage(err, "Could not load upcoming events"));
      } finally {
        setLoading(false);
      }
    };

    loadFeaturedEvents();
  }, []);

  const handleQuickSearch = (e) => {
    e.preventDefault();
    const trimmed = searchText.trim();
    if (trimmed) {
      navigate(`/events?search=${encodeURIComponent(trimmed)}`);
    } else {
      navigate("/events");
    }
  };

  return (
    <div className="container page">
      {/* Hero Banner */}
      <section className="hero">
        <div className="hero-grid">
          <div>
            <span className="badge">
              <span className="text-accent">●</span> LIVE EVENTS · INSTANT QR TICKETS
            </span>
            <h1 className="hero-title">
              Discover live events worth showing up for.
            </h1>
            <p className="hero-subtitle">
              Conferences, concerts, workshops, and meetups — browse upcoming
              events, reserve your seats, and check in straight from your ticket wallet.
            </p>
          </div>

          <div className="hero-stat-box">
            <div className="font-mono text-muted" style={{ fontSize: "0.75rem" }}>
              LIVE NOW
            </div>
            <div className="hero-stat-number">
              {loading ? "..." : `${totalEvents} Active Events`}
            </div>
            <div
              className="font-mono text-success"
              style={{ fontSize: "0.75rem", fontWeight: 700 }}
            >
              ● VERIFIED QR ENTRY PASSES
            </div>
          </div>
        </div>

        {/* Quick Search Bar -> jumps straight to Browse Events */}
        <form onSubmit={handleQuickSearch} className="hero-search">
          <input
            type="text"
            className="input"
            placeholder="Search events by title, venue, or topic..."
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
          />
          <button type="submit" className="btn btn-primary">
            <Search size={15} />
            Search
          </button>
        </form>

        {/* Category Quick Links */}
        <div className="category-strip">
          <span className="font-mono text-muted" style={{ fontSize: "0.75rem" }}>
            EXPLORE:
          </span>
          {QUICK_CATEGORIES.map((category) => (
            <Link
              key={category}
              to={`/events?category=${encodeURIComponent(category)}`}
              className="chip"
            >
              {category}
            </Link>
          ))}
        </div>
      </section>

      {/* Featured Upcoming Events */}
      <section>
        <div className="section-head">
          <div>
            <div className="page-eyebrow">Coming Up Next</div>
            <h2 className="section-title">Upcoming Events</h2>
          </div>
          <Link to="/events" className="btn btn-secondary">
            View All Events
            <ArrowRight size={15} />
          </Link>
        </div>

        {error && <div className="alert-error">{error}</div>}

        {loading ? (
          <div className="loading-state font-mono">Loading upcoming events...</div>
        ) : events.length === 0 ? (
          <div className="empty-state">
            <p>No active events available right now. Check back soon!</p>
          </div>
        ) : (
          <div className="grid-3">
            {events.map((event) => (
              <EventCard key={event._id} event={event} />
            ))}
          </div>
        )}
      </section>

      {/* Simple 3-Step Overview */}
      <section className="steps-strip">
        <div className="grid-3">
          <div className="card">
            <div className="step-num">01 / DISCOVER</div>
            <h3 style={{ marginBottom: "0.4rem" }}>Find Your Event</h3>
            <p className="text-muted" style={{ margin: 0, fontSize: "0.9rem" }}>
              Search by keyword, filter by category, or pick a date range to find
              what fits your schedule.
            </p>
          </div>
          <div className="card">
            <div className="step-num">02 / BOOK</div>
            <h3 style={{ marginBottom: "0.4rem" }}>Get Instant QR Passes</h3>
            <p className="text-muted" style={{ margin: 0, fontSize: "0.9rem" }}>
              Choose your ticket tier and quantity — your unique QR ticket appears
              immediately in My Tickets.
            </p>
          </div>
          <div className="card">
            <div className="step-num">03 / ATTEND &amp; RATE</div>
            <h3 style={{ marginBottom: "0.4rem" }}>Check In &amp; Review</h3>
            <p className="text-muted" style={{ margin: 0, fontSize: "0.9rem" }}>
              Show your QR code at the gate, enjoy the event, and share an honest
              rating afterward.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
