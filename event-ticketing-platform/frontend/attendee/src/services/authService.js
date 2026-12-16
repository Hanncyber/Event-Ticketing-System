import api from "./api";

// Register a new attendee account
export const register = async ({ name, email, password }) => {
  const response = await api.post("/auth/register", {
    name,
    email,
    password,
    role: "attendee",
  });

  return response.data.data; // { user }
};

// Log in and receive { token, user }
export const login = async ({ email, password }) => {
  const response = await api.post("/auth/login", {
    email,
    password,
  });

  return response.data.data; // { token, user }
};

// Fetch the currently logged-in user using the saved Bearer token
export const getMe = async () => {
  const response = await api.get("/auth/me");
  return response.data.data; // { user }
};
