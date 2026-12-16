import { useParams } from "react-router-dom";

export default function EventDetails() {
  const { eventId } = useParams();

  return (
    <div className="container page">
      <div className="page-header">
        <div>
          <div className="page-eyebrow">Event Details</div>
          <h1 className="page-title">Event #{eventId}</h1>
        </div>
      </div>
      <div className="card">
        <p className="text-muted">
          Starter placeholder for <strong>EventDetails.jsx</strong> + Reviews (Person 1 — Hana).
        </p>
      </div>
    </div>
  );
}
