import { Link } from "react-router-dom";

export default function Home() {
  return (
    <div className="container page">
      <div className="page-header">
        <div>
          <div className="page-eyebrow">Tazkara · Attendee Portal</div>
          <h1 className="page-title">Home Page</h1>
        </div>
        <Link to="/events" className="btn btn-primary">
          Browse Events →
        </Link>
      </div>
      <div className="card">
        <p className="text-muted">
          Starter placeholder for <strong>Home.jsx</strong> (Person 1 — Hana).
        </p>
      </div>
    </div>
  );
}
