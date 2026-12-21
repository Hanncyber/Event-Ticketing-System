import { readToken } from "./authService";

const API_URL = (import.meta.env.VITE_API_URL || "http://localhost:5050/api").replace(/\/$/, "");

function getErrorMessage(data, fallbackMessage) {
  if (data && data.errors && data.errors.length > 0) {
    return data.errors[0].message;
  }
  if (data && data.message) {
    return data.message;
  }
  return fallbackMessage;
}

async function readJson(response) {
  try {
    return await response.json();
  } catch {
    return null;
  }
}

export async function getEventAnalytics(eventId) {
  const token = readToken();
  const response = await fetch(API_URL + "/organizer/events/" + eventId + "/analytics", {
    method: "GET",
    headers: {
      Authorization: "Bearer " + token,
    },
  });

  const data = await readJson(response);
  if (!response.ok || !data || !data.success) {
    throw new Error(getErrorMessage(data, "Could not load event check-in stats."));
  }

  return data.data;
}

export async function checkInByQrCode(eventId, qrCode) {
  const token = readToken();
  const response = await fetch(API_URL + "/organizer/tickets/check-in", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: "Bearer " + token,
    },
    body: JSON.stringify({
      eventId: eventId,
      qrCode: qrCode,
    }),
  });

  const data = await readJson(response);
  if (!response.ok || !data || !data.success) {
    throw new Error(getErrorMessage(data, "Could not validate this ticket."));
  }

  return data.data;
}

async function findTicketFromBookings(eventId, ticketId) {
  const token = readToken();
  let page = 1;
  let totalPages = 1;

  while (page <= totalPages) {
    const bookingsRes = await fetch(
      API_URL + "/organizer/events/" + eventId + "/bookings?page=" + page + "&limit=100",
      {
        method: "GET",
        headers: {
          Authorization: "Bearer " + token,
        },
      }
    );

    const bookingsData = await readJson(bookingsRes);
    if (!bookingsRes.ok || !bookingsData || !bookingsData.success) {
      throw new Error(getErrorMessage(bookingsData, "Could not look up tickets for this event."));
    }

    const bookings = bookingsData.data.bookings || [];
    totalPages = bookingsData.data.pagination ? bookingsData.data.pagination.totalPages : 1;

    for (let i = 0; i < bookings.length; i++) {
      const detailRes = await fetch(API_URL + "/organizer/bookings/" + bookings[i]._id, {
        method: "GET",
        headers: {
          Authorization: "Bearer " + token,
        },
      });

      const detailData = await readJson(detailRes);
      if (!detailRes.ok || !detailData || !detailData.success) {
        continue;
      }

      const tickets = detailData.data.tickets || [];
      for (let j = 0; j < tickets.length; j++) {
        if (tickets[j]._id === ticketId) {
          return {
            ...tickets[j],
            event: detailData.data.booking ? detailData.data.booking.event : null,
            user: detailData.data.booking ? detailData.data.booking.user : null,
          };
        }
      }
    }

    page++;
  }

  throw new Error("Ticket not found for this event.");
}

async function getTicketById(eventId, ticketId) {
  const token = readToken();
  const response = await fetch(API_URL + "/tickets/" + ticketId, {
    method: "GET",
    headers: {
      Authorization: "Bearer " + token,
    },
  });

  const data = await readJson(response);

  // If /api/tickets/:ticketId is not mounted on this server, fall back to organizer bookings.
  if (response.status === 404 && data && data.message && data.message.startsWith("Route not found")) {
    return await findTicketFromBookings(eventId, ticketId);
  }

  if (response.status === 403) {
    throw new Error("This ticket does not belong to your event.");
  }

  if (!response.ok || !data || !data.success) {
    throw new Error(getErrorMessage(data, "Ticket not found."));
  }

  return data.data.ticket;
}

export async function validateTicketForEvent(eventId, mode, rawInput) {
  const value = rawInput.trim();

  if (!eventId) {
    throw new Error("Please select an event first.");
  }

  if (!value) {
    if (mode === "id") {
      throw new Error("Please enter a ticket ID.");
    }
    throw new Error("Please enter a QR code.");
  }

  if (mode === "qr") {
    const cleanQr = value.toUpperCase();
    const qrPattern = /^TKT-[A-F0-9]{16}$/;
    if (!qrPattern.test(cleanQr)) {
      throw new Error("QR code must look like TKT-XXXXXXXXXXXXXXXX.");
    }

    const result = await checkInByQrCode(eventId, cleanQr);
    return {
      message: result.message || "Ticket checked in",
      ticket: result.ticket,
      holder: null,
    };
  }

  // Validate by Ticket ID: look up the ticket first to get its QR code, then check it in.
  const idPattern = /^[a-fA-F0-9]{24}$/;
  if (!idPattern.test(value)) {
    throw new Error("Ticket ID must be a 24-character ID.");
  }

  const foundTicket = await getTicketById(eventId, value);

  const ticketEventId =
    foundTicket.event && typeof foundTicket.event === "object"
      ? foundTicket.event._id
      : foundTicket.event;

  if (ticketEventId && ticketEventId !== eventId) {
    throw new Error("This ticket belongs to another event.");
  }

  if (!foundTicket.qrCode) {
    throw new Error("This ticket does not have a QR code to check in.");
  }

  const checkInResult = await checkInByQrCode(eventId, foundTicket.qrCode);

  return {
    message: checkInResult.message || "Ticket checked in",
    ticket: checkInResult.ticket,
    holder: foundTicket.user || null,
  };
}
