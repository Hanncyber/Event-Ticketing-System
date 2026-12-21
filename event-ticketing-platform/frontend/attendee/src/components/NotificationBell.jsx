import { useEffect, useRef, useState } from "react";
import { AlertTriangle, Bell, Check, X } from "lucide-react";
import {
  getFlagNotifications,
  markFlagAsRead,
} from "../services/flagService";
import { getErrorMessage } from "../services/api";

const formatFlagType = (type = "") => {
  return type
    .split("_")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
};

const formatDate = (isoDate) => {
  if (!isoDate) return "";
  return new Date(isoDate).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
};

export default function NotificationBell() {
  const [isOpen, setIsOpen] = useState(false);
  const [flags, setFlags] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [markingId, setMarkingId] = useState(null);

  const containerRef = useRef(null);

  const loadNotifications = async () => {
    setLoading(true);
    setError("");

    try {
      const data = await getFlagNotifications();
      setFlags(data.flags || []);
      setUnreadCount(data.unreadCount || 0);
    } catch (err) {
      setError(getErrorMessage(err, "Could not load notifications"));
    } finally {
      setLoading(false);
    }
  };

  // Load unread count when the user is logged in
  useEffect(() => {
    loadNotifications();
  }, []);

  // Close dropdown when clicking outside
  useEffect(() => {
    if (!isOpen) return;

    const handleClickOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [isOpen]);

  const handleToggle = () => {
    const nextOpen = !isOpen;
    setIsOpen(nextOpen);
    if (nextOpen) {
      loadNotifications();
    }
  };

  const handleMarkAsRead = async (flagId) => {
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
      setError(getErrorMessage(err, "Could not mark notification as read"));
    } finally {
      setMarkingId(null);
    }
  };

  return (
    <div ref={containerRef} style={{ position: "relative" }}>
      {/* Bell button with unread count badge */}
      <button
        type="button"
        className="btn btn-secondary"
        onClick={handleToggle}
        aria-label={`Notifications (${unreadCount} unread)`}
        style={{ position: "relative", padding: "0.5rem 0.65rem" }}
      >
        <Bell size={16} />
        {unreadCount > 0 && (
          <span
            className="font-mono"
            style={{
              position: "absolute",
              top: "-7px",
              right: "-7px",
              minWidth: "20px",
              height: "20px",
              padding: "0 5px",
              borderRadius: "999px",
              backgroundColor: "var(--accent)",
              color: "var(--surface)",
              border: "1.5px solid var(--border)",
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

      {/* Dropdown panel */}
      {isOpen && (
        <div
          className="card card-shadow"
          style={{
            position: "absolute",
            right: 0,
            top: "calc(100% + 0.5rem)",
            width: "340px",
            maxWidth: "90vw",
            maxHeight: "420px",
            overflowY: "auto",
            zIndex: 40,
            padding: "1rem",
          }}
        >
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              paddingBottom: "0.65rem",
              marginBottom: "0.75rem",
              borderBottom: "1.5px solid var(--border)",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
              <strong className="font-display" style={{ fontSize: "1rem", textTransform: "uppercase" }}>
                Notifications
              </strong>
              {unreadCount > 0 && (
                <span className="badge badge-accent">{unreadCount} new</span>
              )}
            </div>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setIsOpen(false)}
              aria-label="Close notifications"
              style={{ padding: "0.25rem 0.4rem" }}
            >
              <X size={14} />
            </button>
          </div>

          {error && <div className="alert-error">{error}</div>}

          {loading ? (
            <div className="font-mono text-muted" style={{ fontSize: "0.85rem", textAlign: "center", padding: "1.25rem 0" }}>
              Loading notifications...
            </div>
          ) : flags.length === 0 ? (
            <div className="text-muted" style={{ fontSize: "0.9rem", textAlign: "center", padding: "1.25rem 0" }}>
              No flag notifications yet.
            </div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
              {flags.map((flag) => {
                const isRemoved = flag.actionTaken === "removed_from_event";

                return (
                  <div
                    key={flag._id}
                    style={{
                      padding: "0.75rem",
                      backgroundColor: flag.isRead
                        ? "var(--surface)"
                        : "var(--surface-tint)",
                      border: "1px solid var(--border-soft)",
                      borderLeft: flag.isRead
                        ? "3px solid var(--border-soft)"
                        : "3px solid var(--accent)",
                    }}
                  >
                    <div
                      style={{
                        display: "flex",
                        flexWrap: "wrap",
                        alignItems: "center",
                        gap: "0.4rem",
                        marginBottom: "0.35rem",
                      }}
                    >
                      <span className="badge badge-danger">
                        <AlertTriangle size={11} />
                        {formatFlagType(flag.type)}
                      </span>
                      {isRemoved && (
                        <span className="badge badge-danger">
                          Removed from Event
                        </span>
                      )}
                    </div>

                    <div style={{ fontWeight: 700, fontSize: "0.92rem", marginBottom: "0.25rem" }}>
                      {flag.event?.title || "Event Notice"}
                    </div>

                    <p style={{ margin: "0 0 0.4rem", fontSize: "0.86rem", color: "var(--ink)" }}>
                      {flag.reason}
                    </p>

                    {isRemoved && (
                      <p style={{ margin: "0 0 0.4rem", fontSize: "0.8rem", color: "var(--danger)", fontWeight: 600 }}>
                        The organizer removed you from this event and cancelled your tickets.
                      </p>
                    )}

                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        marginTop: "0.45rem",
                      }}
                    >
                      <span className="font-mono text-muted" style={{ fontSize: "0.72rem" }}>
                        {formatDate(flag.actionTakenAt || flag.createdAt)}
                      </span>

                      {!flag.isRead ? (
                        <button
                          type="button"
                          className="btn btn-secondary"
                          disabled={markingId === flag._id}
                          onClick={() => handleMarkAsRead(flag._id)}
                          style={{ padding: "0.25rem 0.55rem", fontSize: "0.72rem" }}
                        >
                          <Check size={12} />
                          {markingId === flag._id ? "Saving..." : "Mark Read"}
                        </button>
                      ) : (
                        <span className="font-mono text-muted" style={{ fontSize: "0.72rem" }}>
                          Read
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
