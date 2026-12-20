import api from "./api";

// Fetch the logged-in attendee's tickets, optionally filtered by status ("valid" | "used" | "cancelled")
export const getMyTickets = async (status = "") => {
  const config = status ? { params: { status } } : {};
  const response = await api.get("/tickets/me", config);
  return response.data.data; // { tickets }
};

// Fetch one ticket with full populated event, booking, and user details
export const getTicketById = async (ticketId) => {
  const response = await api.get(`/tickets/${ticketId}`);
  return response.data.data; // { ticket }
};
