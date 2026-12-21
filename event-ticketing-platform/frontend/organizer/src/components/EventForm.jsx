import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { categories } from "../data/mockOrganizer";
import { formatDateForInput, formatNumber } from "../data/formatters";
import { getEventTotals } from "../services/eventService";

export default function EventDialog({ event, onSave, onClose }) {
  return (
    <Dialog title={event ? "Edit event" : "Create event"} onClose={onClose}>
      <EventForm event={event} onSave={onSave} onClose={onClose} />
    </Dialog>
  );
}

export function CancelEventDialog({ event, onCancel, onClose }) {
  const [cancelling, setCancelling] = useState(false);
  const [error, setError] = useState("");

  async function handleConfirm() {
    setError("");
    setCancelling(true);
    try {
      await onCancel();
    } catch (err) {
      setError(err.message || "Could not cancel the event.");
      setCancelling(false);
    }
  }

  return (
    <Dialog title="Cancel event?" onClose={onClose}>
      <div className="dialog-content">
        <p>
          Are you sure you want to cancel <strong>{event.title}</strong>? This will mark the event
          as cancelled in the database and cancel its bookings and tickets.
        </p>
        {error && <p className="inline-feedback" role="alert">{error}</p>}
        <div className="dialog-actions">
          <button type="button" className="button" onClick={onClose} disabled={cancelling} data-initial-focus>
            Keep event
          </button>
          <button type="button" className="button button--primary" onClick={handleConfirm} disabled={cancelling}>
            {cancelling ? "Cancelling..." : "Cancel event"}
          </button>
        </div>
      </div>
    </Dialog>
  );
}

function EventForm({ event, onSave, onClose }) {
  const firstTier = event && event.ticketTypes && event.ticketTypes.length > 0 ? event.ticketTypes[0] : null;
  const totalCapacity = event ? getEventTotals(event).capacity : "";
  const hasMoreTiers = event && event.ticketTypes && event.ticketTypes.length > 1;

  let otherTiersCapacity = 0;
  if (event && event.ticketTypes) {
    for (let i = 1; i < event.ticketTypes.length; i++) {
      otherTiersCapacity += event.ticketTypes[i].quantity || 0;
    }
  }

  const firstTierSold = firstTier && firstTier.sold ? firstTier.sold : 0;
  const minimumCapacity = firstTier ? Math.max(1, otherTiersCapacity + firstTierSold) : 1;

  const [title, setTitle] = useState(event ? event.title || "" : "");
  const [description, setDescription] = useState(event ? event.description || "" : "");
  const [category, setCategory] = useState(event ? event.category || categories[0] : categories[0]);
  const [date, setDate] = useState(event ? formatDateForInput(event.date) : "");
  const [venue, setVenue] = useState(event ? event.venue || "" : "");
  const [imageUrl, setImageUrl] = useState(event ? event.imageUrl || "" : "");
  const [price, setPrice] = useState(firstTier ? String(firstTier.price) : "");
  const [capacity, setCapacity] = useState(totalCapacity !== "" ? String(totalCapacity) : "");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function handleSubmit(formEvent) {
    formEvent.preventDefault();
    if (saving) return;

    const cleanTitle = title.trim();
    const cleanDescription = description.trim();
    const cleanVenue = venue.trim();
    const cleanImageUrl = imageUrl.trim();
    const priceNumber = Number(price);
    const capacityNumber = Number(capacity);

    if (!cleanTitle || !cleanVenue) {
      setError("Enter an event title and venue.");
      return;
    }

    const parsedDate = new Date(date);
    if (!date || isNaN(parsedDate.getTime())) {
      setError("Enter a valid event date and time.");
      return;
    }

    if (price === "" || isNaN(priceNumber) || priceNumber < 0) {
      setError("Enter a valid ticket price.");
      return;
    }

    if (capacity === "" || !Number.isInteger(capacityNumber) || capacityNumber < minimumCapacity) {
      setError("Enter a capacity of at least " + formatNumber(minimumCapacity) + ".");
      return;
    }

    if (cleanImageUrl) {
      try {
        const parsedUrl = new URL(cleanImageUrl);
        if (parsedUrl.protocol !== "https:" && parsedUrl.protocol !== "http:") {
          setError("Enter an image URL starting with https:// or http://.");
          return;
        }
      } catch {
        setError("Enter an image URL starting with https:// or http://.");
        return;
      }
    }

    setError("");
    setSaving(true);

    try {
      await onSave({
        title: cleanTitle,
        description: cleanDescription,
        category: category,
        date: parsedDate.toISOString(),
        venue: cleanVenue,
        imageUrl: cleanImageUrl,
        price: priceNumber,
        capacity: capacityNumber,
      });
    } catch (err) {
      setError(err.message || "Could not save the event.");
      setSaving(false);
    }
  }

  let buttonText = event ? "Save changes" : "Create event";
  if (saving) {
    buttonText = event ? "Saving..." : "Creating...";
  }

  return (
    <form className="dialog-content" onSubmit={handleSubmit}>
      <div className="form-grid">
        <label className="form-field form-field--wide">
          <span className="mono">Event title</span>
          <input
            name="title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={120}
            required
            data-initial-focus
          />
        </label>
        <label className="form-field form-field--wide">
          <span className="mono">Description (optional)</span>
          <input
            name="description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            maxLength={300}
            placeholder="Short summary of your event"
          />
        </label>
        <label className="form-field form-field--wide">
          <span className="mono">Category</span>
          <select name="category" value={category} onChange={(e) => setCategory(e.target.value)}>
            {categories.map((item) => <option key={item} value={item}>{item}</option>)}
          </select>
        </label>
        <label className="form-field form-field--wide">
          <span className="mono">Date &amp; time</span>
          <input
            name="date"
            type="datetime-local"
            min="1900-01-01T00:00"
            max="9999-12-31T23:59"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            required
          />
        </label>
        <label className="form-field form-field--wide">
          <span className="mono">Venue</span>
          <input
            name="venue"
            value={venue}
            onChange={(e) => setVenue(e.target.value)}
            maxLength={160}
            required
          />
        </label>
        <label className="form-field form-field--wide">
          <span className="mono">Image URL (optional)</span>
          <input
            name="imageUrl"
            type="url"
            value={imageUrl}
            onChange={(e) => setImageUrl(e.target.value)}
            placeholder="https://example.com/event.jpg"
          />
        </label>
        <label className="form-field">
          <span className="mono">{hasMoreTiers ? firstTier.name + " price (EGP)" : "Ticket price (EGP)"}</span>
          <input
            name="price"
            type="number"
            min="0"
            step="0.01"
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            required
          />
        </label>
        <label className="form-field">
          <span className="mono">Total capacity</span>
          <input
            name="capacity"
            type="number"
            min={minimumCapacity}
            step="1"
            value={capacity}
            onChange={(e) => setCapacity(e.target.value)}
            required
          />
        </label>
      </div>
      {hasMoreTiers && (
        <p className="form-help">
          Capacity includes all ticket tiers. Minimum {formatNumber(minimumCapacity)} based on existing ticket inventory.
        </p>
      )}
      {error && <p className="inline-feedback" role="alert">{error}</p>}
      <div className="dialog-actions">
        <button type="button" className="button" onClick={onClose} disabled={saving}>Cancel</button>
        <button type="submit" className="button button--primary" disabled={saving}>{buttonText}</button>
      </div>
    </form>
  );
}

function Dialog({ title, onClose, children }) {
  const dialogRef = useRef(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) {
      dialog.showModal();
      const firstInput = dialog.querySelector("[data-initial-focus]");
      if (firstInput) {
        firstInput.focus();
      }
    }
    return () => {
      if (dialog && dialog.open) {
        dialog.close();
      }
    };
  }, []);

  function closeOnEscape(event) {
    event.preventDefault();
    onClose();
  }

  return (
    <dialog className="workspace-dialog" ref={dialogRef} aria-labelledby="workspace-dialog-title" onCancel={closeOnEscape}>
      <header className="panel-heading">
        <h2 id="workspace-dialog-title">{title}</h2>
        <button type="button" className="button icon-button" aria-label="Close dialog" onClick={onClose}>
          <X size={19} aria-hidden="true" />
        </button>
      </header>
      {children}
    </dialog>
  );
}
