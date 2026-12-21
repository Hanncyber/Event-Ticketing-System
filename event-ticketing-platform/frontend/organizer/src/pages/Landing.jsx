import { ArrowUpRight, ScanLine, Ticket } from "lucide-react";
import { Link } from "react-router-dom";
import { formatNumber } from "../data/formatters";
import { createMockWorkspace } from "../data/mockOrganizer";
import { DashboardCards, dashboardStats } from "./Dashboard";

const preview = createMockWorkspace();
const stats = dashboardStats(preview.events);

export default function Landing() {
  return (
    <div className="landing-stage">
      <div className="container">
        <section className="hero" aria-labelledby="landing-title">
          <div className="hero-copy">
            <p className="hero-label"><span aria-hidden="true" /> FOMO for event organizers</p>
            <h1 id="landing-title">Your events.<br /><span>Under control.</span></h1>
            <p className="hero-subtitle">Plan your events, track every ticket, and see how the night is going from one workspace.</p>
            <div className="hero-actions">
              <Link className="button button--primary" to="/register">
                Register as Organizer <ArrowUpRight size={17} aria-hidden="true" />
              </Link>
              <Link className="button" to="/login">Sign In</Link>
            </div>
          </div>
          <div className="hero-stat hero-stat--tickets">
            <Ticket size={21} aria-hidden="true" />
            <strong>{formatNumber(stats.sold)}</strong>
            <span>Tickets issued</span>
          </div>
          <div className="hero-stat hero-stat--checkin">
            <ScanLine size={21} aria-hidden="true" />
            <strong>{stats.rate}</strong>
            <span>Check-in rate</span>
          </div>
        </section>

        <section id="preview" className="landing-preview" aria-labelledby="preview-title">
          <header className="preview-heading">
            <h2 id="preview-title">Workspace preview</h2>
            <span className="eyebrow">Sample data</span>
          </header>
          <DashboardCards workspace={preview} revenue={stats.revenue} />
        </section>
      </div>
    </div>
  );
}
