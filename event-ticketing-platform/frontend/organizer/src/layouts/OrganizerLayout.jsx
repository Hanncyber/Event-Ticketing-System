import { LogOut } from "lucide-react";
import { Link, NavLink } from "react-router-dom";
import ThemeSwitch from "../components/ThemeSwitch";
import NotificationBell from "../components/NotificationBell";

export default function OrganizerLayout({ user, onSignOut, children }) {
  return (
    <div className="app-shell">
      <a className="skip-link button button--primary" href="#main-content">Skip to content</a>
      <header className="site-header">
        <div className="container header-inner">
          <div className="header-brand">
            <Link className="brand" to={user ? "/dashboard" : "/"} aria-label="FOMO organizer home">
              <strong>FOMO<span>.</span></strong>
              <small>made me do it...</small>
            </Link>
            <span className="brand-label">Organizer</span>
          </div>
          <nav className="main-nav" aria-label="Main navigation">
            {user ? (
              <>
                <NavLink to="/dashboard">Dashboard</NavLink>
                <NavLink to="/events">My Events</NavLink>
                <NavLink to="/analytics">Analytics</NavLink>
                <NavLink to="/check-in">Validate Tickets</NavLink>
              </>
            ) : (
              <>
                <Link to="/">Overview</Link>
                <a href="/#preview">Workspace preview</a>
              </>
            )}
          </nav>
          <div className="header-actions">
            <ThemeSwitch />
            {user ? (
              <>
                <NotificationBell />
                <span className="user-name">{user.name}</span>
                <button className="button sign-out" onClick={onSignOut}>
                  <LogOut size={15} aria-hidden="true" /> Sign Out
                </button>
              </>
            ) : (
              <>
                <Link className="button button--quiet" to="/login">Sign In</Link>
                <Link className="button button--primary" to="/register">Register</Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main id="main-content" tabIndex={-1}>{children}</main>

      <footer className="site-footer">
        <div className="container footer-inner">
          <span><strong>FOMO.</strong> <span className="handwritten">made me do it...</span></span>
          <span>Organizer Portal</span>
        </div>
      </footer>
    </div>
  );
}
