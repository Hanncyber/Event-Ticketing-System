import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, Calendar, MapPin, Star, Ticket, User } from "lucide-react";
import {
  createReview,
  getEventById,
  getEventReviews,
} from "../services/eventService";
import { getErrorMessage } from "../services/api";
import { useAuth } from "../context/AuthContext";
import { formatEventDate } from "../components/EventCard";
import ReportFlagModal from "../components/ReportFlagModal";
import "../styles/events.css";

const RATING_OPTIONS = [1, 2, 3, 4, 5];

export default function EventDetails() {
  const { eventId } = useParams();
  const { isAuthenticated, user } = useAuth();

  const [event, setEvent] = useState(null);
  const [summary, setSummary] = useState({ averageRating: 0, totalReviews: 0 });
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [imageError, setImageError] = useState(false);

  // Review form state
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [reviewError, setReviewError] = useState("");
  const [reviewSuccess, setReviewSuccess] = useState("");

  useEffect(() => {
    const loadPageData = async () => {
      setLoading(true);
      setError("");
      setImageError(false);

      try {
        const [eventData, reviewData] = await Promise.all([
          getEventById(eventId),
          getEventReviews(eventId),
        ]);

        setEvent(eventData);
        setSummary(reviewData.summary);
        setReviews(reviewData.reviews);
      } catch (err) {
        setError(getErrorMessage(err, "Could not load event details"));
      } finally {
        setLoading(false);
      }
    };

    loadPageData();
  }, [eventId]);

  const handleSubmitReview = async (e) => {
    e.preventDefault();
    setReviewError("");
    setReviewSuccess("");
    setSubmitting(true);

    try {
      await createReview(eventId, { rating, comment });
      setComment("");
      setRating(5);
      setReviewSuccess("Thank you! Your review has been published.");

      // Refresh reviews and average rating
      const updated = await getEventReviews(eventId);
      setSummary(updated.summary);
      setReviews(updated.reviews);
    } catch (err) {
      setReviewError(getErrorMessage(err, "Could not submit your review"));
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="container page">
        <div className="loading-state font-mono">Loading event details...</div>
      </div>
    );
  }

  if (error || !event) {
    return (
      <div className="container page">
        <div className="alert-error">{error || "Event not found"}</div>
        <Link to="/events" className="btn btn-secondary">
          <ArrowLeft size={15} />
          Back to Browse Events
        </Link>
      </div>
    );
  }

  const showImage = Boolean(event.imageUrl) && !imageError;
  const tiers = event.ticketTypes || [];
  const totalRemaining = tiers.reduce((sum, tier) => {
    const rem =
      typeof tier.remaining === "number"
        ? tier.remaining
        : tier.quantity - tier.sold;
    return sum + Math.max(0, rem);
  }, 0);

  const canBook = event.status === "active" && totalRemaining > 0;
  const hasEventPassed = new Date() >= new Date(event.date);
  const alreadyReviewed = Boolean(
    user && reviews.some((rev) => rev.user?._id === user.id)
  );

  return (
    <div className="container page">
      <div style={{ marginBottom: "1.25rem" }}>
        <Link to="/events" className="btn btn-secondary">
          <ArrowLeft size={15} />
          Back to Events
        </Link>
      </div>

      <div className="details-grid">
        {/* Left Column: Event Info + Reviews */}
        <div style={{ display: "flex", flexDirection: "column", gap: "1.5rem" }}>
          <article className="card" style={{ padding: 0, overflow: "hidden" }}>
            <div className="details-banner">
              {showImage ? (
                <img
                  src={event.imageUrl}
                  alt={event.title}
                  onError={() => setImageError(true)}
                />
              ) : (
                <div className="event-poster-fallback">
                  <span className="font-mono" style={{ fontSize: "0.8rem" }}>
                    {event.category?.toUpperCase()}
                  </span>
                  <span
                    className="event-poster-fallback-title"
                    style={{ fontSize: "2rem" }}
                  >
                    {event.title}
                  </span>
                </div>
              )}
            </div>

            <div style={{ padding: "1.5rem" }}>
              <div
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  gap: "0.5rem",
                  marginBottom: "0.85rem",
                }}
              >
                <span className="badge">{event.category}</span>
                <span
                  className={
                    event.status === "active"
                      ? "badge badge-success"
                      : event.status === "cancelled"
                      ? "badge badge-danger"
                      : "badge"
                  }
                >
                  {event.status}
                </span>
              </div>

              <h1 className="page-title" style={{ marginBottom: "0.85rem" }}>
                {event.title}
              </h1>

              {event.description && (
                <p style={{ margin: 0, color: "var(--muted)" }}>
                  {event.description}
                </p>
              )}

              <div className="details-meta-grid">
                <div className="event-meta-row">
                  <Calendar size={16} />
                  <span className="font-mono">{formatEventDate(event.date)}</span>
                </div>
                <div className="event-meta-row">
                  <MapPin size={16} />
                  <span>{event.venue}</span>
                </div>
                {event.organizer?.name && (
                  <div className="event-meta-row">
                    <User size={16} />
                    <span>Hosted by {event.organizer.name}</span>
                  </div>
                )}
              </div>
            </div>
          </article>

          {/* Reviews & Ratings Section */}
          <section className="card">
            <div className="reviews-header">
              <div>
                <h2 className="section-title">Attendee Reviews</h2>
                <p
                  className="font-mono text-muted"
                  style={{ margin: "0.25rem 0 0", fontSize: "0.75rem" }}
                >
                  VERIFIED ATTENDEES CAN REVIEW AFTER THE EVENT DATE
                </p>
              </div>

              <div style={{ textAlign: "right" }}>
                <div className="rating-big">
                  {summary.totalReviews > 0 ? `${summary.averageRating} ★` : "—"}
                </div>
                <div className="font-mono text-muted" style={{ fontSize: "0.75rem" }}>
                  {summary.totalReviews}{" "}
                  {summary.totalReviews === 1 ? "REVIEW" : "REVIEWS"}
                </div>
              </div>
            </div>

            {/* Review Form */}
            {!isAuthenticated ? (
              <div
                style={{
                  padding: "1rem",
                  backgroundColor: "var(--bg)",
                  border: "1px solid var(--border-soft)",
                  display: "flex",
                  flexWrap: "wrap",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: "0.75rem",
                }}
              >
                <span className="text-muted" style={{ fontSize: "0.9rem" }}>
                  Attended this event? Sign in to leave a rating and comment.
                </span>
                <Link to="/login" className="btn btn-secondary">
                  Login to Review
                </Link>
              </div>
            ) : alreadyReviewed ? (
              <div className="alert-success" style={{ marginBottom: 0 }}>
                You have already reviewed this event.
              </div>
            ) : event.status === "cancelled" ? (
              <p className="text-muted" style={{ fontSize: "0.9rem", margin: 0 }}>
                Reviews are disabled for cancelled events.
              </p>
            ) : !hasEventPassed ? (
              <p className="text-muted" style={{ fontSize: "0.9rem", margin: 0 }}>
                Reviews will open once this event has taken place.
              </p>
            ) : (
              <form onSubmit={handleSubmitReview}>
                {reviewError && <div className="alert-error">{reviewError}</div>}
                {reviewSuccess && (
                  <div className="alert-success">{reviewSuccess}</div>
                )}

                <div className="form-group">
                  <span className="label">Your Rating</span>
                  <div className="star-picker">
                    {RATING_OPTIONS.map((num) => (
                      <button
                        key={num}
                        type="button"
                        onClick={() => setRating(num)}
                        className={
                          rating === num ? "star-btn selected" : "star-btn"
                        }
                      >
                        <Star size={13} />
                        {num}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="form-group">
                  <label htmlFor="review-comment" className="label">
                    Comment (Optional)
                  </label>
                  <textarea
                    id="review-comment"
                    rows={3}
                    maxLength={1000}
                    className="textarea"
                    placeholder="Share your experience with other attendees..."
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                  />
                </div>

                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={submitting}
                >
                  {submitting ? "Publishing..." : "Publish Review"}
                </button>
              </form>
            )}

            {/* Reviews List */}
            {reviews.length === 0 ? (
              <div className="empty-state" style={{ marginTop: "1.25rem" }}>
                No reviews yet for this event.
              </div>
            ) : (
              <div className="review-list">
                {reviews.map((rev) => (
                  <div key={rev._id} className="review-item">
                    <div className="review-item-top">
                      <strong>{rev.user?.name || "Attendee"}</strong>
                      <span className="text-accent" style={{ fontWeight: 700 }}>
                        {"★".repeat(rev.rating)}
                        {"☆".repeat(5 - rev.rating)} ({rev.rating}/5)
                      </span>
                    </div>
                    {rev.comment && (
                      <p style={{ margin: "0 0 0.4rem", fontSize: "0.95rem" }}>
                        {rev.comment}
                      </p>
                    )}
                    <div
                      className="font-mono text-muted"
                      style={{ fontSize: "0.72rem" }}
                    >
                      {formatEventDate(rev.createdAt)}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Right Column: Ticket Tiers & Booking CTA */}
        <aside className="card card-shadow">
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              paddingBottom: "0.85rem",
              borderBottom: "1.5px solid var(--border)",
            }}
          >
            <h2 className="section-title" style={{ fontSize: "1.25rem" }}>
              Ticket Tiers
            </h2>
            <span
              className="font-mono text-success"
              style={{ fontSize: "0.75rem", fontWeight: 700 }}
            >
              INSTANT QR
            </span>
          </div>

          <div className="tier-list">
            {tiers.map((tier) => {
              const remaining =
                typeof tier.remaining === "number"
                  ? tier.remaining
                  : tier.quantity - tier.sold;
              const isSoldOut = remaining <= 0;

              return (
                <div
                  key={tier._id || tier.name}
                  className={isSoldOut ? "tier-row sold-out" : "tier-row"}
                >
                  <div>
                    <div
                      className="font-display"
                      style={{ fontWeight: 700, textTransform: "uppercase" }}
                    >
                      {tier.name}
                    </div>
                    <div
                      className="font-mono"
                      style={{
                        fontSize: "0.74rem",
                        color: isSoldOut ? "var(--danger)" : "var(--success)",
                        fontWeight: 700,
                      }}
                    >
                      {isSoldOut ? "SOLD OUT" : `${remaining} REMAINING`}
                    </div>
                  </div>
                  <div className="font-mono" style={{ fontWeight: 700 }}>
                    {tier.price === 0 ? "FREE" : `${tier.price} EGP`}
                  </div>
                </div>
              );
            })}
          </div>

          {canBook ? (
            <Link
              to={`/events/${event._id}/tickets`}
              className="btn btn-primary btn-block"
            >
              <Ticket size={16} />
              Book Tickets →
            </Link>
          ) : (
            <button
              type="button"
              className="btn btn-secondary btn-block"
              disabled
            >
              {event.status !== "active"
                ? `Event ${event.status}`
                : "All Tickets Sold Out"}
            </button>
          )}

          <ReportFlagModal
            eventId={event._id}
            flaggedUserId={event.organizer?._id}
          />
        </aside>
      </div>
    </div>
  );
}
