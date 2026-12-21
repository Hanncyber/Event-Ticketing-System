const apiUrl = (import.meta.env.VITE_API_URL || "http://localhost:5050/api").replace(/\/$/, "");
const tokenKey = "fomo-organizer-session";

export function readToken() {
  try {
    return sessionStorage.getItem(tokenKey);
  } catch {
    return null;
  }
}

export function storeToken(token) {
  try {
    if (token) {
      sessionStorage.setItem(tokenKey, token);
    } else {
      sessionStorage.removeItem(tokenKey);
    }
  } catch {
    // Sign-in can still work in this tab when browser storage is blocked.
  }
}

async function request(path, options) {
  let response;
  try {
    response = await fetch(apiUrl + "/auth/" + path, options);
  } catch (error) {
    if (error.name === "AbortError") throw error;
    throw new Error("Couldn’t reach the sign-in service. Check your connection and try again.");
  }

  const body = await response.json().catch(() => null);
  if (!response.ok || !body?.success) {
    throw new Error(body?.message || "The sign-in service is temporarily unavailable.");
  }
  return body.data;
}

function post(path, data) {
  return request(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
}

export function registerOrganizer({ name, email, password }) {
  return post("register", { name, email, password, role: "organizer" });
}

export async function signIn({ email, password }) {
  const session = await post("login", { email, password, role: "organizer" });
  if (session.user?.role !== "organizer") {
    throw new Error("This account is an attendee. Sign in with an organizer account.");
  }
  return session;
}

export function getSession(token, signal) {
  return request("me", { signal, headers: { Authorization: "Bearer " + token } });
}
