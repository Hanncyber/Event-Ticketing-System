import { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { UserPlus } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { getErrorMessage, getFieldErrors } from "../services/api";

const EMAIL_LOCAL_REGEX = /^[a-zA-Z0-9](?:[a-zA-Z0-9._%+-]*[a-zA-Z0-9])?$/;
const EMAIL_DOMAIN_REGEX = /^(?:[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?\.)+[a-zA-Z]{2,}$/;

const isValidEmail = (value) => {
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > 254 || trimmed.includes("..")) return false;
  const parts = trimmed.split("@");
  if (parts.length !== 2) return false;
  const [local, domain] = parts;
  return Boolean(local && local.length <= 64 && EMAIL_LOCAL_REGEX.test(local) && EMAIL_DOMAIN_REGEX.test(domain));
};

export default function Register() {
  const { register, isAuthenticated } = useAuth();
  const navigate = useNavigate();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  if (isAuthenticated) {
    return <Navigate to="/" replace />;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setFieldErrors({});

    const trimmedName = name.trim();
    const trimmedEmail = email.trim();
    const clientErrors = {};
    if (!trimmedName) {
      clientErrors.name = "Name is required";
    }
    if (!trimmedEmail) {
      clientErrors.email = "Email is required";
    } else if (!isValidEmail(trimmedEmail)) {
      clientErrors.email = "Please provide a valid email address (e.g. name@gmail.com)";
    }
    if (!password) {
      clientErrors.password = "Password is required";
    } else if (password.length < 8) {
      clientErrors.password = "Password must be at least 8 characters long";
    }
    if (Object.keys(clientErrors).length > 0) {
      setFieldErrors(clientErrors);
      return;
    }

    setSubmitting(true);

    try {
      await register({
        name: trimmedName,
        email: trimmedEmail,
        password,
      });

      navigate("/login", { replace: true, state: { registered: true } });
    } catch (err) {
      const fields = getFieldErrors(err);
      setFieldErrors(fields);

      // Show top alert for non-field errors (e.g. 409 email already exists)
      if (Object.keys(fields).length === 0) {
        setError(getErrorMessage(err, "Registration failed. Please try again."));
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="container page">
      <div className="page-header">
        <div>
          <div className="page-eyebrow">Create Account</div>
          <h1 className="page-title">Register</h1>
        </div>
      </div>

      <div className="card card-shadow" style={{ maxWidth: "460px", margin: "0 auto" }}>
        {error && <div className="alert-error">{error}</div>}

        <form onSubmit={handleSubmit} noValidate>
          <div className="form-group">
            <label htmlFor="register-name" className="label">
              Full Name
            </label>
            <input
              id="register-name"
              type="text"
              className="input"
              placeholder="Salma Ahmed"
              value={name}
              onChange={(e) => setName(e.target.value)}
              autoComplete="name"
            />
            {fieldErrors.name && (
              <span className="field-error">{fieldErrors.name}</span>
            )}
          </div>

          <div className="form-group">
            <label htmlFor="register-email" className="label">
              Email
            </label>
            <input
              id="register-email"
              type="email"
              className="input"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
            />
            {fieldErrors.email && (
              <span className="field-error">{fieldErrors.email}</span>
            )}
          </div>

          <div className="form-group">
            <label htmlFor="register-password" className="label">
              Password (min 8 characters)
            </label>
            <input
              id="register-password"
              type="password"
              className="input"
              placeholder="At least 8 characters"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="new-password"
            />
            {fieldErrors.password && (
              <span className="field-error">{fieldErrors.password}</span>
            )}
          </div>

          <button
            type="submit"
            className="btn btn-primary btn-block"
            disabled={submitting}
          >
            <UserPlus size={16} />
            {submitting ? "Creating Account..." : "Create Attendee Account"}
          </button>
        </form>

        <hr className="ticket-divider" />

        <p className="text-muted" style={{ margin: 0, textAlign: "center", fontSize: "0.92rem" }}>
          Already have an account?{" "}
          <Link to="/login" className="text-accent" style={{ fontWeight: 700 }}>
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
