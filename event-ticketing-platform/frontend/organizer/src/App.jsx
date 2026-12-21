import { useEffect, useState } from "react";
import { Navigate, Route, Routes, useLocation, useNavigate, useParams } from "react-router-dom";
import EventDialog, { CancelEventDialog } from "./components/EventForm";
import OrganizerLayout from "./layouts/OrganizerLayout";
import AuthForm from "./pages/AuthForm";
import Bookings from "./pages/Bookings";
import CheckIn from "./pages/CheckIn";
import Dashboard from "./pages/Dashboard";
import EventDetails from "./pages/EventDetails";
import Events from "./pages/Events";
import FlaggedAttendees from "./pages/FlaggedAttendees";
import Landing from "./pages/Landing";
import { getSession, readToken, storeToken } from "./services/authService";
import {
  cancelEvent,
  createEvent,
  getDashboard,
  getEvents,
  updateEvent,
} from "./services/eventService";

export default function App() {
  const [user, setUser] = useState(null);
  const [checkingSession, setCheckingSession] = useState(() => Boolean(readToken()));
  const [sessionMessage, setSessionMessage] = useState("");
  const navigate = useNavigate();

  useEffect(() => {
    const token = readToken();
    if (!token) return;

    const controller = new AbortController();
    async function restoreSession() {
      try {
        const { user } = await getSession(token, controller.signal);
        if (user.role !== "organizer") throw new Error("An organizer account is required.");
        if (!controller.signal.aborted) setUser(user);
      } catch {
        if (controller.signal.aborted) return;
        storeToken(null);
        setSessionMessage("Your session could not be restored. Please sign in again.");
      } finally {
        if (!controller.signal.aborted) setCheckingSession(false);
      }
    }

    restoreSession();
    return () => controller.abort();
  }, []);

  function onSignIn({ token, user }) {
    storeToken(token);
    setSessionMessage("");
    setUser(user);
    navigate("/dashboard", { replace: true });
  }

  function onSignOut() {
    storeToken(null);
    setUser(null);
    navigate("/", { replace: true });
  }

  if (checkingSession) {
    return <OrganizerLayout><p className="session-loading" role="status">Checking your session…</p></OrganizerLayout>;
  }

  if (user) {
    return <Workspace key={user.id} user={user} onSignOut={onSignOut} />;
  }

  return (
    <OrganizerLayout>
      <Routes>
        <Route index element={<Landing />} />
        <Route path="login" element={<AuthForm key="login" onSignIn={onSignIn} sessionMessage={sessionMessage} />} />
        <Route path="register" element={<AuthForm key="register" register />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </OrganizerLayout>
  );
}

function buildActivityFromBookings(recentBookings) {
  if (!recentBookings || recentBookings.length === 0) {
    return [];
  }

  const activityList = [];
  for (let i = 0; i < recentBookings.length; i++) {
    const booking = recentBookings[i];
    let totalQuantity = 0;
    let tierName = "Ticket";

    if (booking.items && booking.items.length > 0) {
      tierName = booking.items[0].ticketType || "Ticket";
      for (let j = 0; j < booking.items.length; j++) {
        totalQuantity += booking.items[j].quantity || 0;
      }
    }

    activityList.push({
      id: booking._id,
      eventId: booking.event ? booking.event._id : "",
      eventTitle: booking.event ? booking.event.title : "Event",
      type: booking.status === "cancelled" ? "Cancelled" : "Order",
      tier: tierName,
      quantity: totalQuantity,
      at: booking.createdAt,
    });
  }

  return activityList;
}

function Workspace({ user, onSignOut }) {
  const navigate = useNavigate();
  const location = useLocation();
  const [events, setEvents] = useState([]);
  const [activity, setActivity] = useState([]);
  const [dashboard, setDashboard] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [dialog, setDialog] = useState(null);
  const [notice, setNotice] = useState("");

  const selectedEvent = events.find((event) => event.id === (dialog ? dialog.eventId : null));

  async function fetchWorkspaceData(showLoading) {
    if (showLoading) {
      setLoading(true);
    }
    setError("");

    try {
      const eventsFromDb = await getEvents();
      const dashboardFromDb = await getDashboard();

      setEvents(eventsFromDb);
      setDashboard(dashboardFromDb);
      setActivity(buildActivityFromBookings(dashboardFromDb.recentBookings));
    } catch (err) {
      setError(err.message || "Could not connect to the server.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchWorkspaceData(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(""), 3500);
    return () => clearTimeout(timer);
  }, [notice]);

  function closeDialog() {
    setDialog(null);
  }

  function openEventForm(eventId) {
    setDialog({ type: "form", eventId: eventId || null });
  }

  function openCancelDialog(eventId) {
    setDialog({ type: "cancel", eventId: eventId });
  }

  async function handleSaveEvent(values) {
    const payload = {
      title: values.title,
      description: values.description,
      category: values.category,
      date: values.date,
      venue: values.venue,
      imageUrl: values.imageUrl,
      ticketTypes: values.ticketTypes,
    };

    if (selectedEvent) {
      await updateEvent(selectedEvent.id, payload);
      await fetchWorkspaceData();
      setNotice("Event updated.");
      closeDialog();
      return;
    }

    await createEvent(payload);
    await fetchWorkspaceData();
    setNotice("Event created.");
    closeDialog();
    navigate("/events");
  }

  async function handleCancelEvent() {
    if (!selectedEvent) return;
    await cancelEvent(selectedEvent.id);
    await fetchWorkspaceData();
    setNotice("Event cancelled.");
    closeDialog();
  }

  const workspace = {
    events: events,
    activity: activity,
  };

  return (
    <OrganizerLayout user={user} onSignOut={onSignOut}>
      <div className={notice ? "notice" : "sr-only"} role="status">{notice}</div>
      <Routes>
        <Route
          path="/dashboard"
          element={
            <Dashboard
              user={user}
              workspace={workspace}
              dashboard={dashboard}
              loading={loading}
              error={error}
              onRetry={() => fetchWorkspaceData(true)}
            />
          }
        />
        <Route
          path="/events"
          element={
            <Events
              events={events}
              loading={loading}
              error={error}
              onRetry={() => fetchWorkspaceData(true)}
              onCreate={() => openEventForm()}
              onEdit={openEventForm}
              onCancel={openCancelDialog}
            />
          }
        />
        <Route
          path="/analytics"
          element={
            <Bookings
              events={events}
              dashboard={dashboard}
              loading={loading}
              error={error}
              onRetry={() => fetchWorkspaceData(true)}
              onFlagCreated={() => fetchWorkspaceData(false)}
            />
          }
        />
        <Route
          path="/bookings"
          element={<Navigate to="/analytics" replace />}
        />
        <Route
          path="/events/:eventId/analytics"
          element={<EventDetails events={events} />}
        />
        <Route
          path="/check-in"
          element={
            <CheckIn
              events={events}
              loading={loading}
              onCheckedIn={() => fetchWorkspaceData(false)}
            />
          }
        />
        <Route
          path="/events/:eventId/check-in"
          element={<RedirectEventCheckIn />}
        />
        <Route
          path="/flags"
          element={
            <FlaggedAttendees
              events={events}
              onFlagCreated={() => fetchWorkspaceData(false)}
            />
          }
        />
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
      {dialog && dialog.type === "form" && (
        <EventDialog event={selectedEvent} onSave={handleSaveEvent} onClose={closeDialog} />
      )}
      {dialog && dialog.type === "cancel" && selectedEvent && (
        <CancelEventDialog event={selectedEvent} onCancel={handleCancelEvent} onClose={closeDialog} />
      )}
    </OrganizerLayout>
  );
}

function RedirectEventCheckIn() {
  const { eventId } = useParams();
  return <Navigate to={"/check-in?eventId=" + eventId} replace />;
}
