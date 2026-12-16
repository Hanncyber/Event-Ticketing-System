import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { RotateCcw, Search } from "lucide-react";
import { getEvents } from "../services/eventService";
import { getErrorMessage } from "../services/api";
import EventCard from "../components/EventCard";
import "../styles/events.css";

const CATEGORIES = [
  "Tech",
  "Music",
  "Arts",
  "Sports",
  "Workshops",
  "Business",
  "Food",
  "Other",
];

const PAGE_LIMIT = 9;

export default function BrowseEvents() {
  const [searchParams, setSearchParams] = useSearchParams();

  // Read active filters directly from the URL query string
  const activeStatus =
    searchParams.get("status") === "completed" ? "completed" : "active";
  const activeSearch = searchParams.get("search") || "";
  const activeCategory = searchParams.get("category") || "";
  const activeDateFrom = searchParams.get("dateFrom") || "";
  const activeDateTo = searchParams.get("dateTo") || "";
  const activePage = Number(searchParams.get("page")) || 1;

  // Local form state so typing doesn't fire a request on every single keystroke
  const [searchInput, setSearchInput] = useState(activeSearch);
  const [categoryInput, setCategoryInput] = useState(activeCategory);
  const [dateFromInput, setDateFromInput] = useState(activeDateFrom);
  const [dateToInput, setDateToInput] = useState(activeDateTo);

  const [events, setEvents] = useState([]);
  const [pagination, setPagination] = useState({
    page: 1,
    limit: PAGE_LIMIT,
    total: 0,
    totalPages: 0,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Keep form inputs in sync if the user navigates via category links or browser Back/Forward
  useEffect(() => {
    setSearchInput(activeSearch);
    setCategoryInput(activeCategory);
    setDateFromInput(activeDateFrom);
    setDateToInput(activeDateTo);
  }, [activeSearch, activeCategory, activeDateFrom, activeDateTo]);

  // Fetch events whenever the URL filters or page number change
  useEffect(() => {
    const loadEvents = async () => {
      setLoading(true);
      setError("");

      try {
        const data = await getEvents({
          status: activeStatus,
          search: activeSearch,
          category: activeCategory,
          dateFrom: activeDateFrom,
          dateTo: activeDateTo,
          page: activePage,
          limit: PAGE_LIMIT,
        });

        setEvents(data.events);
        setPagination(data.pagination);
      } catch (err) {
        setError(getErrorMessage(err, "Failed to load events"));
        setEvents([]);
      } finally {
        setLoading(false);
      }
    };

    loadEvents();
  }, [activeStatus, activeSearch, activeCategory, activeDateFrom, activeDateTo, activePage]);

  // Update URL search params (and reset back to page 1 when filters change)
  const updateUrlParams = (next) => {
    const params = {};
    if (next.status === "completed") params.status = "completed";
    if (next.search?.trim()) params.search = next.search.trim();
    if (next.category) params.category = next.category;
    if (next.dateFrom) params.dateFrom = next.dateFrom;
    if (next.dateTo) params.dateTo = next.dateTo;
    if (next.page && next.page > 1) params.page = String(next.page);

    setSearchParams(params);
  };

  const handleStatusChange = (nextStatus) => {
    updateUrlParams({
      status: nextStatus,
      search: activeSearch,
      category: activeCategory,
      dateFrom: activeDateFrom,
      dateTo: activeDateTo,
      page: 1,
    });
  };

  const handleApplyFilters = (e) => {
    e.preventDefault();
    updateUrlParams({
      status: activeStatus,
      search: searchInput,
      category: categoryInput,
      dateFrom: dateFromInput,
      dateTo: dateToInput,
      page: 1,
    });
  };

  const handleResetFilters = () => {
    setSearchInput("");
    setCategoryInput("");
    setDateFromInput("");
    setDateToInput("");
    setSearchParams(activeStatus === "completed" ? { status: "completed" } : {});
  };

  const handlePageChange = (newPage) => {
    updateUrlParams({
      status: activeStatus,
      search: activeSearch,
      category: activeCategory,
      dateFrom: activeDateFrom,
      dateTo: activeDateTo,
      page: newPage,
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const hasActiveFilters = Boolean(
    activeSearch || activeCategory || activeDateFrom || activeDateTo
  );

  // Build page number buttons [1, 2, 3, ...]
  const pageNumbers = Array.from(
    { length: pagination.totalPages },
    (_, i) => i + 1
  );

  return (
    <div className="container page">
      <div className="page-header">
        <div>
          <div className="page-eyebrow">Events Discovery</div>
          <h1 className="page-title">
            {activeStatus === "completed" ? "Past Events & Reviews" : "Browse Events"}
          </h1>
        </div>
        <span className="font-mono text-muted" style={{ fontSize: "0.8rem" }}>
          {loading
            ? "LOADING..."
            : `${pagination.total} ${activeStatus === "completed" ? "PAST" : "ACTIVE"} EVENTS`}
        </span>
      </div>

      {/* Upcoming vs Past Events Toggle */}
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          gap: "0.5rem",
          marginBottom: "1rem",
        }}
      >
        <button
          type="button"
          className={activeStatus === "active" ? "chip active" : "chip"}
          onClick={() => handleStatusChange("active")}
        >
          Upcoming Events
        </button>
        <button
          type="button"
          className={activeStatus === "completed" ? "chip active" : "chip"}
          onClick={() => handleStatusChange("completed")}
        >
          Past Events &amp; Reviews
        </button>
      </div>

      {/* Search & Filter Form */}
      <form onSubmit={handleApplyFilters} className="filter-bar">
        <div className="filter-field">
          <label htmlFor="search" className="label">
            Search
          </label>
          <input
            id="search"
            type="text"
            className="input"
            placeholder="Title, description, or venue..."
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
          />
        </div>

        <div className="filter-field">
          <label htmlFor="category" className="label">
            Category
          </label>
          <select
            id="category"
            className="select"
            value={categoryInput}
            onChange={(e) => setCategoryInput(e.target.value)}
          >
            <option value="">All Categories</option>
            {CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>

        <div className="filter-field">
          <label htmlFor="dateFrom" className="label">
            From Date
          </label>
          <input
            id="dateFrom"
            type="date"
            className="input font-mono"
            value={dateFromInput}
            onChange={(e) => setDateFromInput(e.target.value)}
          />
        </div>

        <div className="filter-field">
          <label htmlFor="dateTo" className="label">
            To Date
          </label>
          <input
            id="dateTo"
            type="date"
            className="input font-mono"
            value={dateToInput}
            onChange={(e) => setDateToInput(e.target.value)}
          />
        </div>

        <div className="filter-actions">
          <button type="submit" className="btn btn-primary">
            <Search size={15} />
            Filter
          </button>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={handleResetFilters}
              className="btn btn-secondary"
              title="Clear all filters"
            >
              <RotateCcw size={15} />
              Reset
            </button>
          )}
        </div>
      </form>

      {/* Error Message */}
      {error && <div className="alert-error">{error}</div>}

      {/* Results Grid */}
      {loading ? (
        <div className="loading-state font-mono">Loading events...</div>
      ) : events.length === 0 ? (
        <div className="empty-state">
          <p style={{ marginBottom: "1rem" }}>
            No events matched your search criteria.
          </p>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={handleResetFilters}
              className="btn btn-secondary"
            >
              Show All Events
            </button>
          )}
        </div>
      ) : (
        <>
          <div className="grid-3">
            {events.map((event) => (
              <EventCard key={event._id} event={event} />
            ))}
          </div>

          {/* Pagination Controls */}
          {pagination.totalPages > 1 && (
            <div className="pagination-bar">
              <span className="text-muted">
                PAGE {pagination.page} OF {pagination.totalPages} ({pagination.total} EVENTS)
              </span>

              <div className="pagination-buttons">
                <button
                  type="button"
                  className="btn btn-secondary"
                  disabled={pagination.page <= 1}
                  onClick={() => handlePageChange(pagination.page - 1)}
                >
                  ← Prev
                </button>

                {pageNumbers.map((num) => (
                  <button
                    key={num}
                    type="button"
                    className={
                      num === pagination.page
                        ? "btn btn-primary"
                        : "btn btn-secondary"
                    }
                    onClick={() => handlePageChange(num)}
                  >
                    {num}
                  </button>
                ))}

                <button
                  type="button"
                  className="btn btn-secondary"
                  disabled={pagination.page >= pagination.totalPages}
                  onClick={() => handlePageChange(pagination.page + 1)}
                >
                  Next →
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
