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

// Fetch flag notifications received by the logged-in user
export const getFlagNotifications = async () => {
  const response = await api.get("/flags/against-me");
  return response.data.data; // { unreadCount, flags }
};

// Mark a received flag notification as read
export const markFlagAsRead = async (flagId) => {
  const response = await api.patch(`/flags/${flagId}/read`);
  return response.data.data; // { flag }
};
