import { useEffect, useRef, useState } from "react";
import { Plus, Trash2, X } from "lucide-react";
import { categories } from "../data/mockOrganizer";
import { formatDateForInput } from "../data/formatters";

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
  const startingTickets = [];
  if (event && event.ticketTypes && event.ticketTypes.length > 0) {
    for (let i = 0; i < event.ticketTypes.length; i++) {
      const tier = event.ticketTypes[i];
      startingTickets.push({
        _id: tier._id || "",
        name: tier.name || "",
        price: String(tier.price),
        quantity: String(tier.quantity),
        sold: tier.sold || 0,
      });
    }
  } else {
    startingTickets.push({
      _id: "",
      name: "General Admission",
      price: "",
      quantity: "",
      sold: 0,
    });
  }

  const [title, setTitle] = useState(event ? event.title || "" : "");
  const [description, setDescription] = useState(event ? event.description || "" : "");
  const [category, setCategory] = useState(event ? event.category || categories[0] : categories[0]);
  const [date, setDate] = useState(event ? formatDateForInput(event.date) : "");
  const [venue, setVenue] = useState(event ? event.venue || "" : "");
  const [imageUrl, setImageUrl] = useState(event ? event.imageUrl || "" : "");
  const [ticketTypes, setTicketTypes] = useState(startingTickets);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  function handleTicketChange(index, field, value) {
    const updatedList = [];
    for (let i = 0; i < ticketTypes.length; i++) {
      if (i === index) {
        updatedList.push({ ...ticketTypes[i], [field]: value });
      } else {
        updatedList.push(ticketTypes[i]);
      }
    }
    setTicketTypes(updatedList);
  }

  function handleAddTicketType() {
    setTicketTypes([
      ...ticketTypes,
      {
        _id: "",
        name: "",
        price: "",
        quantity: "",
        sold: 0,
      },
    ]);
  }

  function handleRemoveTicketType(index) {
    if (ticketTypes.length <= 1) return;
    const updatedList = [];
    for (let i = 0; i < ticketTypes.length; i++) {
      if (i !== index) {
        updatedList.push(ticketTypes[i]);
      }
    }
    setTicketTypes(updatedList);
  }

  async function handleSubmit(formEvent) {
    formEvent.preventDefault();
    if (saving) return;

    const cleanTitle = title.trim();
    const cleanDescription = description.trim();
    const cleanVenue = venue.trim();
    const cleanImageUrl = imageUrl.trim();

    if (!cleanTitle || !cleanVenue) {
      setError("Enter an event title and venue.");
      return;
    }

    const parsedDate = new Date(date);
    if (!date || isNaN(parsedDate.getTime())) {
      setError("Enter a valid event date and time.");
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

    if (ticketTypes.length === 0) {
      setError("Add at least one ticket type.");
      return;
    }

    const readyTickets = [];
    const usedNames = [];

    for (let i = 0; i < ticketTypes.length; i++) {
      const tier = ticketTypes[i];
      const cleanName = tier.name.trim();
      const priceNumber = Number(tier.price);
      const quantityNumber = Number(tier.quantity);
      const minQuantity = tier._id ? Math.max(1, tier.sold || 0) : 1;

      if (!cleanName) {
        setError("Enter a name for ticket type #" + (i + 1) + ".");
        return;
      }

      const lowerName = cleanName.toLowerCase();
      if (usedNames.includes(lowerName)) {
        setError("Ticket type names must be unique (" + cleanName + " is repeated).");
        return;
      }
      usedNames.push(lowerName);

      if (tier.price === "" || isNaN(priceNumber) || priceNumber < 0) {
        setError("Enter a valid price for " + cleanName + ".");
        return;
      }

      if (tier.quantity === "" || !Number.isInteger(quantityNumber) || quantityNumber < minQuantity) {
        setError("Quantity for " + cleanName + " must be a whole number of at least " + minQuantity + ".");
        return;
      }

      if (tier._id) {
        readyTickets.push({
          _id: tier._id,
          name: cleanName,
          price: priceNumber,
          quantity: quantityNumber,
        });
      } else {
        readyTickets.push({
          name: cleanName,
          price: priceNumber,
          quantity: quantityNumber,
        });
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
        ticketTypes: readyTickets,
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
      </div>

      <div className="ticket-types-section">
        <div className="ticket-types-header">
          <span className="mono">Ticket types</span>
          <button
            type="button"
            className="button ticket-add-button"
            onClick={handleAddTicketType}
            disabled={saving}
          >
            <Plus size={15} aria-hidden="true" /> Add ticket type
          </button>
        </div>

        <div className="ticket-types-list">
          {ticketTypes.map((tier, index) => {
            const minQuantity = tier._id ? Math.max(1, tier.sold || 0) : 1;
            const canRemove = ticketTypes.length > 1 && !tier._id;

            return (
              <div className="ticket-type-box" key={tier._id || "new-" + index}>
                <div className="ticket-type-top">
                  <span className="eyebrow">
                    {index === 0 ? "Default ticket" : "Ticket type #" + (index + 1)}
                  </span>
                  {canRemove && (
                    <button
                      type="button"
                      className="button button--quiet ticket-remove-button"
                      onClick={() => handleRemoveTicketType(index)}
                      disabled={saving}
                    >
                      <Trash2 size={14} aria-hidden="true" /> Remove
                    </button>
                  )}
                </div>

                <div className="form-grid">
                  <label className="form-field form-field--wide">
                    <span className="mono">Ticket type name</span>
                    <input
                      type="text"
                      value={tier.name}
                      onChange={(e) => handleTicketChange(index, "name", e.target.value)}
                      placeholder="e.g. General Admission, VIP, Early Bird"
                      maxLength={80}
                      required
                    />
                  </label>
                  <label className="form-field">
                    <span className="mono">Price (EGP)</span>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={tier.price}
                      onChange={(e) => handleTicketChange(index, "price", e.target.value)}
                      placeholder="0"
                      required
                    />
                  </label>
                  <label className="form-field">
                    <span className="mono">Quantity</span>
                    <input
                      type="number"
                      min={minQuantity}
                      step="1"
                      value={tier.quantity}
                      onChange={(e) => handleTicketChange(index, "quantity", e.target.value)}
                      placeholder="100"
                      required
                    />
                  </label>
                </div>

                {tier.sold > 0 && (
                  <p className="form-help">
                    {tier.sold} already sold (quantity cannot go below {tier.sold}).
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </div>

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
