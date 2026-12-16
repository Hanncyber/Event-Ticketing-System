import { useParams } from "react-router-dom";

export default function TicketSelection() {
  const { eventId } = useParams();

  return (
    <div className="container page">
      <div className="page-header">
        <div>
          <div className="page-eyebrow">Step 1 of 2</div>
          <h1 className="page-title">Select Tickets</h1>
        </div>
      </div>
      <div className="card">
        <p className="text-muted">
          Starter placeholder for <strong>TicketSelection.jsx</strong> (Event {eventId} — Person 2).
        </p>
      </div>
    </div>
  );
}
