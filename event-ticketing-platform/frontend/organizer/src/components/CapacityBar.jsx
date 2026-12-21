import { formatNumber } from "../data/formatters";

export default function CapacityBar({ sold, capacity }) {
  return (
    <div className="capacity">
      <progress className="capacity-bar" aria-label="Tickets sold against capacity" value={sold} max={capacity || 1} />
      <div className="capacity-label">{formatNumber(sold)} / {formatNumber(capacity)} sold</div>
    </div>
  );
}
