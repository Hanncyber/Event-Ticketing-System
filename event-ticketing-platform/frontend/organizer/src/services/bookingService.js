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

export async function getOrganizerBookings(filters) {
  const token = readToken();
  const params = new URLSearchParams();

  if (filters) {
    if (filters.eventId) params.set("eventId", filters.eventId);
    if (filters.status && filters.status !== "All") params.set("status", filters.status);
    if (filters.search && filters.search.trim()) params.set("search", filters.search.trim());
    if (filters.page) params.set("page", String(filters.page));
    if (filters.limit) params.set("limit", String(filters.limit));
  }

  const queryString = params.toString();
  const url = API_URL + "/organizer/bookings" + (queryString ? "?" + queryString : "");

  const response = await fetch(url, {
    method: "GET",
    headers: {
      Authorization: "Bearer " + token,
    },
  });

  const data = await readJson(response);
  if (!response.ok || !data || !data.success) {
    throw new Error(getErrorMessage(data, "Could not load bookings."));
  }

  return data.data;
}

export async function getEventBookings(eventId, filters) {
  const token = readToken();
  const params = new URLSearchParams();

  if (filters) {
    if (filters.status && filters.status !== "All") params.set("status", filters.status);
    if (filters.search && filters.search.trim()) params.set("search", filters.search.trim());
    if (filters.page) params.set("page", String(filters.page));
    if (filters.limit) params.set("limit", String(filters.limit));
  }

  const queryString = params.toString();
  const url =
    API_URL +
    "/organizer/events/" +
    eventId +
    "/bookings" +
    (queryString ? "?" + queryString : "");

  const response = await fetch(url, {
    method: "GET",
    headers: {
      Authorization: "Bearer " + token,
    },
  });

  const data = await readJson(response);
  if (!response.ok || !data || !data.success) {
    throw new Error(getErrorMessage(data, "Could not load bookings for this event."));
  }

  return data.data;
}

export async function getBookingDetails(bookingId) {
  const token = readToken();
  const response = await fetch(API_URL + "/organizer/bookings/" + bookingId, {
    method: "GET",
    headers: {
      Authorization: "Bearer " + token,
    },
  });

  const data = await readJson(response);
  if (!response.ok || !data || !data.success) {
    throw new Error(getErrorMessage(data, "Could not load booking details."));
  }

  return data.data;
}

export async function getEventAttendees(eventId, filters) {
  const token = readToken();
  const params = new URLSearchParams();

  if (filters) {
    if (filters.bookingStatus && filters.bookingStatus !== "All") {
      params.set("bookingStatus", filters.bookingStatus);
    }
    if (filters.checkInStatus && filters.checkInStatus !== "All") {
      params.set("checkInStatus", filters.checkInStatus);
    }
    if (filters.search && filters.search.trim()) params.set("search", filters.search.trim());
    if (filters.page) params.set("page", String(filters.page));
    if (filters.limit) params.set("limit", String(filters.limit));
  }

  const queryString = params.toString();
  const url =
    API_URL +
    "/organizer/events/" +
    eventId +
    "/attendees" +
    (queryString ? "?" + queryString : "");

  const response = await fetch(url, {
    method: "GET",
    headers: {
      Authorization: "Bearer " + token,
    },
  });

  const data = await readJson(response);
  if (!response.ok || !data || !data.success) {
    throw new Error(getErrorMessage(data, "Could not load attendee roster."));
  }

  return data.data;
}

export async function getOrganizerFlags(filters) {
  const token = readToken();
  const params = new URLSearchParams();

  if (filters) {
    if (filters.eventId) params.set("eventId", filters.eventId);
    if (filters.type && filters.type !== "All") params.set("type", filters.type);
    if (filters.page) params.set("page", String(filters.page));
    if (filters.limit) params.set("limit", String(filters.limit));
  }

  const queryString = params.toString();
  const url = API_URL + "/organizer/flags" + (queryString ? "?" + queryString : "");

  const response = await fetch(url, {
    method: "GET",
    headers: {
      Authorization: "Bearer " + token,
    },
  });

  const data = await readJson(response);
  if (!response.ok || !data || !data.success) {
    throw new Error(getErrorMessage(data, "Could not load flagged attendees."));
  }

  return data.data;
}

export async function flagAttendee(flagData) {
  const token = readToken();
  const response = await fetch(API_URL + "/organizer/flags", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: "Bearer " + token,
    },
    body: JSON.stringify({
      eventId: flagData.eventId,
      flaggedUserId: flagData.flaggedUserId,
      type: flagData.type,
      reason: flagData.reason,
    }),
  });

  const data = await readJson(response);
  if (!response.ok || !data || !data.success) {
    throw new Error(getErrorMessage(data, "Could not flag this attendee."));
  }

  return data.data.flag;
}

export async function getFlagNotifications() {
  const token = readToken();
  const response = await fetch(API_URL + "/flags/against-me", {
    method: "GET",
    headers: {
      Authorization: "Bearer " + token,
    },
  });

  const data = await readJson(response);
  if (!response.ok || !data || !data.success) {
    throw new Error(getErrorMessage(data, "Could not load notifications."));
  }

  return data.data; // { unreadCount, flags }
}

export async function markFlagAsRead(flagId) {
  const token = readToken();
  const response = await fetch(API_URL + "/flags/" + flagId + "/read", {
    method: "PATCH",
    headers: {
      Authorization: "Bearer " + token,
    },
  });

  const data = await readJson(response);
  if (!response.ok || !data || !data.success) {
    throw new Error(getErrorMessage(data, "Could not mark notification as read."));
  }

  return data.data.flag;
}

export async function removeFlaggedAttendee(flagId) {
  const token = readToken();
  const response = await fetch(API_URL + "/flags/" + flagId + "/remove-attendee", {
    method: "POST",
    headers: {
      Authorization: "Bearer " + token,
    },
  });

  const data = await readJson(response);
  if (!response.ok || !data || !data.success) {
    throw new Error(getErrorMessage(data, "Could not remove attendee from event."));
  }

  return data.data; // { message, flag, cancelledBookingsCount, cancelledTicketsCount }
}
