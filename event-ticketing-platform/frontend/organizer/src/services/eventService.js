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

function addIdToEvent(event) {
  return {
    ...event,
    id: event._id,
  };
}

export async function getEvents() {
  const token = readToken();
  const response = await fetch(API_URL + "/organizer/events", {
    method: "GET",
    headers: {
      Authorization: "Bearer " + token,
    },
  });

  let data = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }

  if (!response.ok || !data || !data.success) {
    throw new Error(getErrorMessage(data, "Could not load your events."));
  }

  const eventsFromDb = data.data.events || [];
  const eventList = [];
  for (let i = 0; i < eventsFromDb.length; i++) {
    eventList.push(addIdToEvent(eventsFromDb[i]));
  }

  eventList.sort((a, b) => {
    const timeA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
    const timeB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
    return timeB - timeA;
  });

  return eventList;
}

export async function createEvent(eventData) {
  const token = readToken();
  const response = await fetch(API_URL + "/organizer/events", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: "Bearer " + token,
    },
    body: JSON.stringify(eventData),
  });

  let data = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }

  if (!response.ok || !data || !data.success) {
    throw new Error(getErrorMessage(data, "Could not create event."));
  }

  return addIdToEvent(data.data.event);
}

export async function updateEvent(eventId, eventData) {
  const token = readToken();
  const response = await fetch(API_URL + "/organizer/events/" + eventId, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      Authorization: "Bearer " + token,
    },
    body: JSON.stringify(eventData),
  });

  let data = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }

  if (!response.ok || !data || !data.success) {
    throw new Error(getErrorMessage(data, "Could not update event."));
  }

  return addIdToEvent(data.data.event);
}

export async function cancelEvent(eventId) {
  const token = readToken();
  const response = await fetch(API_URL + "/organizer/events/" + eventId + "/cancel", {
    method: "PATCH",
    headers: {
      Authorization: "Bearer " + token,
    },
  });

  let data = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }

  if (!response.ok || !data || !data.success) {
    throw new Error(getErrorMessage(data, "Could not cancel event."));
  }

  return data.data.event;
}

export async function getDashboard() {
  const token = readToken();
  const response = await fetch(API_URL + "/organizer/dashboard", {
    method: "GET",
    headers: {
      Authorization: "Bearer " + token,
    },
  });

  let data = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }

  if (!response.ok || !data || !data.success) {
    throw new Error(getErrorMessage(data, "Could not load dashboard data."));
  }

  return data.data;
}

export function getEventTotals(event) {
  let capacity = 0;
  let sold = 0;
  let gross = 0;

  if (!event || !event.ticketTypes) {
    return { capacity: 0, sold: 0, gross: 0 };
  }

  for (let i = 0; i < event.ticketTypes.length; i++) {
    const tier = event.ticketTypes[i];
    const quantity = tier.quantity || 0;
    const tierSold = tier.sold || 0;
    const price = tier.price || 0;

    capacity += quantity;
    sold += tierSold;

    if (tier.gross !== undefined) {
      gross += tier.gross;
    } else {
      gross += price * tierSold;
    }
  }

  return { capacity, sold, gross };
}
