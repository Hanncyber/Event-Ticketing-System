import { useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { LogIn } from "lucide-react";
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

export default function Login() {
  const { login, isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  const from = location.state?.from;
  const redirectTo = from?.pathname || "/";
  const justRegistered = Boolean(location.state?.registered);

  // If already logged in, don't show the login form again
  if (isAuthenticated) {
    return <Navigate to={redirectTo} state={from?.state} replace />;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setFieldErrors({});

    const trimmedEmail = email.trim();
    const clientErrors = {};
    if (!trimmedEmail) {
      clientErrors.email = "Email is required";
    } else if (!isValidEmail(trimmedEmail)) {
      clientErrors.email = "Please provide a valid email address (e.g. name@gmail.com)";
    }
    if (!password) {
      clientErrors.password = "Password is required";
    }
    if (Object.keys(clientErrors).length > 0) {
      setFieldErrors(clientErrors);
      return;
    }

    setSubmitting(true);

    try {
      await login({ email: trimmedEmail, password });
      navigate(redirectTo, { replace: true, state: from?.state });
    } catch (err) {
      const fields = getFieldErrors(err);
      setFieldErrors(fields);

      // Show top alert for credential/role errors or when there are no field-specific errors
      if (Object.keys(fields).length === 0) {
        setError(getErrorMessage(err, "Invalid email or password"));
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="container page">
      <div className="page-header">
        <div>
          <div className="page-eyebrow">Welcome Back</div>
          <h1 className="page-title">Login</h1>
        </div>
      </div>

      <div className="card card-shadow" style={{ maxWidth: "460px", margin: "0 auto" }}>
        {justRegistered && (
          <div className="alert-success">
            Account created! Please sign in with your email and password.
          </div>
        )}

        {error && <div className="alert-error">{error}</div>}

        <form onSubmit={handleSubmit} noValidate>
          <div className="form-group">
            <label htmlFor="login-email" className="label">
              Email
            </label>
            <input
              id="login-email"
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
            <label htmlFor="login-password" className="label">
              Password
            </label>
            <input
              id="login-password"
              type="password"
              className="input"
              placeholder="Enter your password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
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
            <LogIn size={16} />
            {submitting ? "Signing In..." : "Sign In"}
          </button>
        </form>

        <hr className="ticket-divider" />

        <p className="text-muted" style={{ margin: 0, textAlign: "center", fontSize: "0.92rem" }}>
          Don&apos;t have an account?{" "}
          <Link to="/register" className="text-accent" style={{ fontWeight: 700 }}>
            Create one
          </Link>
        </p>
      </div>
    </div>
  );
}
