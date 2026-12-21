import { Link, NavLink, Outlet, useNavigate } from "react-router-dom";
import { LogOut, Ticket } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import AskFomo from "../components/AskFomo";
import NotificationBell from "../components/NotificationBell";

export default function AttendeeLayout() {
  const { user, isAuthenticated, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate("/");
  };

  return (
    <div className="app-shell">
      <header className="navbar">
        <div className="container navbar-inner">
          {/* Brand Logo */}
          <Link to="/" className="brand">
            <span className="brand-name">FOMO</span>
            <span className="brand-tagline">made me do it...</span>
          </Link>

          {/* Main Navigation */}
          <nav className="nav-links" aria-label="Main navigation">
            <NavLink to="/" end className="nav-link">
              Home
            </NavLink>
            <NavLink to="/events" className="nav-link">
              Browse Events
            </NavLink>
            {isAuthenticated && (
              <>
                <NavLink to="/bookings" className="nav-link">
                  My Bookings
                </NavLink>
                <NavLink to="/tickets" className="nav-link">
                  My Tickets
                </NavLink>
              </>
            )}
          </nav>

          {/* Auth Actions */}
          <div className="nav-actions">
            {isAuthenticated ? (
              <>
                <NotificationBell />
                <span className="user-pill">
                  <Ticket size={13} style={{ verticalAlign: "-2px", marginRight: "4px" }} />
                  {user.name}
                </span>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="btn btn-secondary"
                >
                  <LogOut size={14} />
                  Logout
                </button>
              </>
            ) : (
              <>
                <Link to="/login" className="btn btn-secondary">
                  Login
                </Link>
                <Link to="/register" className="btn btn-primary">
                  Sign Up
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Active Page Content */}
      <main className="app-main">
        <Outlet />
      </main>

      <footer className="footer">
        <div className="container footer-inner">
          <span>
            <strong style={{ color: "var(--ink)" }}>FOMO</strong>{" "}
            <span className="brand-tagline" style={{ fontSize: "0.9rem" }}>
              made me do it...
            </span>{" "}
            · ATTENDEE PORTAL
          </span>
          <span>DISCOVER · BOOK · CHECK IN WITH QR</span>
        </div>
      </footer>

      {/* Floating AI event discovery assistant */}
      <AskFomo />
    </div>
  );
}
