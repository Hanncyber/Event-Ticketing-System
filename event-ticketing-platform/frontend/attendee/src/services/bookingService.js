import api from "./api";

// Fetch a single event with its embedded ticketTypes (including remaining counts)
export const getEventById = async (eventId) => {
  const response = await api.get(`/events/${eventId}`);
  return response.data.data; // { event }
};

// Create a booking and generate QR tickets (backend computes price & totalPrice)
export const createBooking = async ({ eventId, items }) => {
  // Backend validator rejects client-supplied price/totalPrice/status, so send only ticketType & quantity
  const cleanItems = items.map(({ ticketType, quantity }) => ({
    ticketType,
    quantity,
  }));

  const response = await api.post("/bookings", {
    eventId,
    items: cleanItems,
  });

  return response.data.data; // { booking, tickets }
};

// Fetch the logged-in attendee's bookings, optionally filtered by status ("confirmed" | "cancelled")
export const getMyBookings = async (status = "") => {
  const config = status ? { params: { status } } : {};
  const response = await api.get("/bookings/me", config);
  return response.data.data; // { bookings }
};

// Fetch one booking along with its generated tickets
export const getBookingById = async (bookingId) => {
  const response = await api.get(`/bookings/${bookingId}`);
  return response.data.data; // { booking, tickets }
};

// Cancel a booking, invalidate its tickets, and restore event capacity
export const cancelBooking = async (bookingId) => {
  const response = await api.patch(`/bookings/${bookingId}/cancel`);
  return response.data.data; // { booking }
};
