import api from "./api";

// Fetch active public events with optional search, category, date range, and pagination
export const getEvents = async (filters = {}) => {
  // Only include filters that actually have a value
  const params = {};

  if (filters.status) params.status = filters.status;
  if (filters.search?.trim()) params.search = filters.search.trim();
  if (filters.category?.trim()) params.category = filters.category.trim();
  if (filters.dateFrom) params.dateFrom = filters.dateFrom;
  if (filters.dateTo) params.dateTo = filters.dateTo;
  if (filters.page) params.page = filters.page;
  if (filters.limit) params.limit = filters.limit;

  const response = await api.get("/events", { params });
  return response.data.data; // { events, pagination }
};

// Fetch one event by ID (includes organizer name and ticketTypes with remaining count)
export const getEventById = async (eventId) => {
  const response = await api.get(`/events/${eventId}`);
  return response.data.data.event;
};

// Fetch all reviews and { averageRating, totalReviews } for an event
export const getEventReviews = async (eventId) => {
  const response = await api.get(`/events/${eventId}/reviews`);
  return response.data.data; // { summary, reviews }
};

// Submit a rating (1..5) and optional comment (attendee with confirmed booking after event date)
export const createReview = async (eventId, { rating, comment }) => {
  const body = { rating: Number(rating) };

  if (comment && comment.trim()) {
    body.comment = comment.trim();
  }

  const response = await api.post(`/events/${eventId}/reviews`, body);
  return response.data.data.review;
};
