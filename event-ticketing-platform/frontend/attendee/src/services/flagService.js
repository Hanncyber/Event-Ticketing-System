import api from "./api";

// Submit a report/flag against an event's organizer
export const createFlag = async ({ eventId, flaggedUserId, type, reason }) => {
  const response = await api.post("/flags", {
    eventId,
    flaggedUserId,
    type,
    reason: reason.trim(),
  });

  return response.data.data; // { flag }
};

// Fetch flags submitted by the logged-in user (optional eventId filter)
export const getMyFlags = async (eventId = "") => {
  const config = eventId ? { params: { eventId } } : {};
  const response = await api.get("/flags/me", config);
  return response.data.data; // { flags }
};
