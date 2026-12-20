import axios from "axios";

export const TOKEN_KEY = "attendee_token";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "http://localhost:5050/api",
  headers: {
    "Content-Type": "application/json",
  },
});

// Automatically attach the JWT token (if saved) to every request
api.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_KEY);

  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  return config;
});

// Helper to safely extract a readable error message from backend responses
export const getErrorMessage = (error, fallback = "Something went wrong") => {
  return error?.response?.data?.message || error?.message || fallback;
};

// Helper to extract field-level validation errors: [{ field, message }]
export const getFieldErrors = (error) => {
  const list = error?.response?.data?.errors;
  if (!Array.isArray(list)) return {};

  const map = {};
  for (const item of list) {
    if (item.field && !map[item.field]) {
      map[item.field] = item.message;
    }
  }
  return map;
};

export default api;
