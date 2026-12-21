import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
import AttendeeLayout from "./layouts/AttendeeLayout";
import ProtectedRoute from "./components/ProtectedRoute";

import Home from "./pages/Home";
import BrowseEvents from "./pages/BrowseEvents";
import EventDetails from "./pages/EventDetails";
import TicketSelection from "./pages/TicketSelection";
import Checkout from "./pages/Checkout";
import PaymentResult from "./pages/PaymentResult";
import MyBookings from "./pages/MyBookings";
import MyTickets from "./pages/MyTickets";
import Login from "./pages/Login";
import Register from "./pages/Register";

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route element={<AttendeeLayout />}>
            {/* Public pages */}
            <Route path="/" element={<Home />} />
            <Route path="/events" element={<BrowseEvents />} />
            <Route path="/events/:eventId" element={<EventDetails />} />
            <Route path="/events/:eventId/tickets" element={<TicketSelection />} />
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />

            {/* Protected attendee pages */}
            <Route
              path="/checkout"
              element={
                <ProtectedRoute>
                  <Checkout />
                </ProtectedRoute>
              }
            />
            <Route
              path="/payment/result"
              element={
                <ProtectedRoute>
                  <PaymentResult />
                </ProtectedRoute>
              }
            />
            <Route
              path="/bookings"
              element={
                <ProtectedRoute>
                  <MyBookings />
                </ProtectedRoute>
              }
            />
            <Route
              path="/tickets"
              element={
                <ProtectedRoute>
                  <MyTickets />
                </ProtectedRoute>
              }
            />

            {/* Fallback for unknown URLs */}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
