import { useEffect, useRef, useState } from "react";
import { AlertTriangle, Bell, Check, X } from "lucide-react";
import { getFlagNotifications, markFlagAsRead } from "../services/bookingService";

function formatFlagType(type = "") {
  return type
    .split("_")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

function formatDate(isoDate) {
  if (!isoDate) return "";
  return new Date(isoDate).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export default function NotificationBell() {
  const [isOpen, setIsOpen] = useState(false);
  const [flags, setFlags] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [markingId, setMarkingId] = useState(null);

  const containerRef = useRef(null);

  async function loadNotifications() {
    setLoading(true);
    setError("");

    try {
      const data = await getFlagNotifications();
      setFlags(data.flags || []);
      setUnreadCount(data.unreadCount || 0);
    } catch (err) {
      setError(err.message || "Could not load notifications.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadNotifications();
  }, []);

  useEffect(() => {
    if (!isOpen) return;

    function handleClickOutside(e) {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    }

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [isOpen]);

  function handleToggle() {
    const nextOpen = !isOpen;
    setIsOpen(nextOpen);
    if (nextOpen) {
      loadNotifications();
    }
  }

  async function handleMarkAsRead(flagId) {
    setMarkingId(flagId);

    try {
      await markFlagAsRead(flagId);
      setFlags((prev) =>
        prev.map((item) =>
          item._id === flagId ? { ...item, isRead: true } : item
        )
      );
      setUnreadCount((prev) => Math.max(0, prev - 1));
    } catch (err) {
      setError(err.message || "Could not mark notification as read.");
    } finally {
      setMarkingId(null);
    }
  }

  return (
    <div ref={containerRef} style={{ position: "relative" }}>
      <button
        type="button"
        className="button icon-button"
        onClick={handleToggle}
        aria-label={`Notifications (${unreadCount} unread)`}
        style={{ position: "relative" }}
      >
        <Bell size={17} aria-hidden="true" />
        {unreadCount > 0 && (
          <span
            style={{
              position: "absolute",
              top: "-6px",
              right: "-6px",
              minWidth: "20px",
              height: "20px",
              padding: "0 5px",
              borderRadius: "999px",
              background: "var(--coral)",
              color: "var(--navy)",
              border: "1.5px solid var(--surface)",
              fontFamily: "var(--font-mono)",
              fontSize: "0.7rem",
              fontWeight: 700,
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </button>

      {isOpen && (
        <div
          className="panel"
          style={{
            position: "absolute",
            right: 0,
            top: "calc(100% + 0.5rem)",
            width: "340px",
            maxWidth: "90vw",
            maxHeight: "420px",
            overflowY: "auto",
            zIndex: 50,
            padding: "1rem",
            boxShadow: "0 14px 32px rgba(20, 33, 61, 0.22)",
          }}
        >
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              paddingBottom: "0.65rem",
              marginBottom: "0.75rem",
              borderBottom: "1px solid var(--line)",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
              <strong style={{ fontFamily: "var(--font-display)", fontSize: "1rem" }}>
                Notifications
              </strong>
              {unreadCount > 0 && (
                <span
                  style={{
                    fontFamily: "var(--font-mono)",
                    fontSize: "0.72rem",
                    fontWeight: 700,
                    padding: "0.15rem 0.5rem",
                    borderRadius: "999px",
                    background: "var(--coral-tint)",
                    color: "var(--text)",
                  }}
                >
                  {unreadCount} new
                </span>
              )}
            </div>
            <button
              type="button"
              className="button icon-button"
              onClick={() => setIsOpen(false)}
              aria-label="Close notifications"
              style={{ padding: "0.25rem" }}
            >
              <X size={15} aria-hidden="true" />
            </button>
          </div>

          {error && (
            <p className="inline-feedback" role="alert" style={{ marginBottom: "0.75rem" }}>
              {error}
            </p>
          )}

          {loading ? (
            <p className="empty-copy" style={{ padding: "1rem 0", textAlign: "center" }}>
              Loading notifications...
            </p>
          ) : flags.length === 0 ? (
            <p className="empty-copy" style={{ padding: "1rem 0", textAlign: "center" }}>
              No flag notifications yet.
            </p>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: "0.7rem" }}>
              {flags.map((flag) => (
                <div
                  key={flag._id}
                  style={{
                    padding: "0.75rem",
                    borderRadius: "10px",
                    background: flag.isRead ? "var(--page)" : "var(--coral-tint)",
                    border: "1px solid var(--line)",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "0.4rem",
                      marginBottom: "0.3rem",
                    }}
                  >
                    <span className="booking-badge flag-badge">
                      <AlertTriangle size={11} aria-hidden="true" />{" "}
                      {formatFlagType(flag.type)}
                    </span>
                  </div>

                  <div style={{ fontWeight: 700, fontSize: "0.92rem", marginBottom: "0.2rem" }}>
                    {flag.event?.title || "Event Report"}
                  </div>

                  <p style={{ margin: "0 0 0.45rem", fontSize: "0.86rem", color: "var(--muted)" }}>
                    {flag.reason}
                  </p>

                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      gap: "0.5rem",
                    }}
                  >
                    <span
                      style={{
                        fontFamily: "var(--font-mono)",
                        fontSize: "0.72rem",
                        color: "var(--muted)",
                      }}
                    >
                      {formatDate(flag.createdAt)}
                    </span>

                    {!flag.isRead ? (
                      <button
                        type="button"
                        className="button"
                        disabled={markingId === flag._id}
                        onClick={() => handleMarkAsRead(flag._id)}
                        style={{ padding: "0.25rem 0.6rem", fontSize: "0.75rem" }}
                      >
                        <Check size={12} aria-hidden="true" />
                        {markingId === flag._id ? "Saving..." : "Mark Read"}
                      </button>
                    ) : (
                      <span
                        style={{
                          fontFamily: "var(--font-mono)",
                          fontSize: "0.72rem",
                          color: "var(--muted)",
                        }}
                      >
                        Read
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
