import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export default function ProtectedRoute({ children }) {
  const { isAuthenticated, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="container page">
        <div className="loading-state font-mono">Checking your session...</div>
      </div>
    );
  }

  if (!isAuthenticated) {
    // Save where the user was trying to go so Login can send them back
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  return children;
}
