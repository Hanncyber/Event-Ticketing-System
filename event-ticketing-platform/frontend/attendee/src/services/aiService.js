import api from "./api";

/**
 * Send a message to FOMO AI. When the attendee is viewing an event details
 * page, eventId lets the backend summarise reviews for that exact event.
 */
export const askAI = async ({ message, history = [], eventId = null }) => {
  const response = await api.post("/ai/ask", {
    message,
    history,
    ...(eventId ? { eventId } : {}),
  });

  return response.data.data;
};
