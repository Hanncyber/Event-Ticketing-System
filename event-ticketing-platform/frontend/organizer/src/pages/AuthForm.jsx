import { useState } from "react";
import { ArrowRight } from "lucide-react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { registerOrganizer, signIn } from "../services/authService";

export default function AuthForm({ register = false, onSignIn, sessionMessage }) {
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const navigate = useNavigate();
  const { state } = useLocation();
  const message = state?.message || sessionMessage;
  let submitLabel = register ? "Create organizer account" : "Sign In";
  if (pending) submitLabel = register ? "Creating account…" : "Signing in…";

  async function submit(event) {
    event.preventDefault();
    if (pending) return;

    const form = new FormData(event.currentTarget);
    const email = form.get("email").trim();
    const password = form.get("password");
    const name = form.get("name")?.trim();

    if (register && !name) {
      setError("Enter your name.");
      return;
    }
    if (!email || !password.trim()) {
      setError("Enter your email address and password.");
      return;
    }
    if (register && password.length < 8) {
      setError("Use at least 8 characters for your password.");
      return;
    }
    if (register && password !== form.get("confirmPassword")) {
      setError("Your passwords don’t match.");
      return;
    }

    setError("");
    setPending(true);
    try {
      if (register) {
        await registerOrganizer({ name, email, password });
        navigate("/login", {
          replace: true,
          state: { email, message: "Your organizer account is ready. Sign in to continue." },
        });
      } else {
        const session = await signIn({ email, password });
        onSignIn(session);
      }
    } catch (error) {
      setError(error.message);
    } finally {
      setPending(false);
    }
  }

  return (
    <section className="auth-page">
      <div className="panel auth-panel">
        <div className="auth-heading">
          <span className="eyebrow">FOMO for organizers</span>
          <h1>{register ? "Register as Organizer" : "Sign in"}</h1>
          <p>{register ? "Create an account to set up your event workspace." : "Sign in to your organizer workspace."}</p>
        </div>
        {message && <p className="form-message" role="status">{message}</p>}
        <form className="auth-form" onSubmit={submit}>
          {register && (
            <label className="form-field">
              Full name
              <input name="name" autoComplete="name" maxLength={120} required />
            </label>
          )}
          <label className="form-field">
            Email address
            <input name="email" type="email" autoComplete="email" defaultValue={state?.email} required />
          </label>
          <label className="form-field">
            Password
            <input name="password" type="password" autoComplete={register ? "new-password" : "current-password"} required />
          </label>
          {register && (
            <label className="form-field">
              Confirm password
              <input name="confirmPassword" type="password" autoComplete="new-password" required />
            </label>
          )}
          {error && <p className="form-message" role="alert">{error}</p>}
          <button className="button button--primary" type="submit" disabled={pending}>
            {submitLabel}
            <ArrowRight size={17} aria-hidden="true" />
          </button>
        </form>
        <p className="auth-switch">
          {register ? "Already registered? " : "New to FOMO? "}
          <Link to={register ? "/login" : "/register"}>{register ? "Sign in" : "Register as an organizer"}</Link>
        </p>
      </div>
    </section>
  );
}
