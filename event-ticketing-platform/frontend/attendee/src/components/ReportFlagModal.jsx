import { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Flag, X } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { createFlag } from "../services/flagService";
import { getErrorMessage, getFieldErrors } from "../services/api";

// Attendee-allowed flag types (backend blocks "no_show" for attendees)
const FLAG_TYPES = [
  { value: "misrepresented_event", label: "Misrepresented Event" },
  { value: "cancelled_without_notice", label: "Cancelled Without Notice" },
  { value: "inappropriate_content", label: "Inappropriate Content" },
  { value: "fraud", label: "Fraud / Scam" },
  { value: "spam", label: "Spam" },
  { value: "other", label: "Other" },
];

export default function ReportFlagModal({ eventId, flaggedUserId }) {
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [isOpen, setIsOpen] = useState(false);
  const [type, setType] = useState("misrepresented_event");
  const [reason, setReason] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const [success, setSuccess] = useState("");

  // Don't render if required IDs aren't available
  if (!eventId || !flaggedUserId) {
    return null;
  }

  const handleOpen = () => {
    // Redirect guests to login so they return right back to this event page
    if (!isAuthenticated) {
      navigate("/login", { state: { from: location } });
      return;
    }

    setError("");
    setFieldErrors({});
    setSuccess("");
    setIsOpen(true);
  };

  const handleClose = () => {
    if (submitting) return;
    setIsOpen(false);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setFieldErrors({});
    setSuccess("");
    setSubmitting(true);

    try {
      await createFlag({
        eventId,
        flaggedUserId,
        type,
        reason,
      });

      setSuccess("Report submitted. Thank you for helping keep Tazkara safe.");
      setReason("");
    } catch (err) {
      const fields = getFieldErrors(err);
      setFieldErrors(fields);

      if (Object.keys(fields).length === 0) {
        setError(getErrorMessage(err, "Could not submit your report."));
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <button
        type="button"
        className="btn btn-secondary btn-block"
        onClick={handleOpen}
        style={{ marginTop: "0.75rem" }}
      >
        <Flag size={15} />
        Report Event / Organizer
      </button>

      {isOpen && (
        <div
          onClick={handleClose}
          style={{
            position: "fixed",
            inset: 0,
            backgroundColor: "rgba(22, 20, 18, 0.6)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "1rem",
            zIndex: 50,
          }}
        >
          <div
            className="card card-shadow"
            onClick={(e) => e.stopPropagation()}
            style={{ width: "100%", maxWidth: "460px" }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: "1rem",
              }}
            >
              <h2 style={{ fontSize: "1.2rem", textTransform: "uppercase" }}>
                Report Event / Organizer
              </h2>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={handleClose}
                aria-label="Close report modal"
                style={{ padding: "0.35rem 0.55rem" }}
              >
                <X size={16} />
              </button>
            </div>

            {success ? (
              <div>
                <div className="alert-success">{success}</div>
                <button
                  type="button"
                  className="btn btn-primary btn-block"
                  onClick={handleClose}
                >
                  Done
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} noValidate>
                {error && <div className="alert-error">{error}</div>}

                <div className="form-group">
                  <label htmlFor="flag-type" className="label">
                    Reason Category
                  </label>
                  <select
                    id="flag-type"
                    className="select"
                    value={type}
                    onChange={(e) => setType(e.target.value)}
                  >
                    {FLAG_TYPES.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                  {fieldErrors.type && (
                    <span className="field-error">{fieldErrors.type}</span>
                  )}
                </div>

                <div className="form-group">
                  <label htmlFor="flag-reason" className="label">
                    Details ({reason.length}/1000)
                  </label>
                  <textarea
                    id="flag-reason"
                    rows={4}
                    maxLength={1000}
                    className="textarea"
                    placeholder="Describe the issue with this event or organizer..."
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                  />
                  {fieldErrors.reason && (
                    <span className="field-error">{fieldErrors.reason}</span>
                  )}
                </div>

                <div style={{ display: "flex", gap: "0.6rem" }}>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={handleClose}
                    disabled={submitting}
                    style={{ flex: 1 }}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="btn btn-danger"
                    disabled={submitting}
                    style={{ flex: 1 }}
                  >
                    <Flag size={14} />
                    {submitting ? "Submitting..." : "Submit Report"}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </>
  );
}
