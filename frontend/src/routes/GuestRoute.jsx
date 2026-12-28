import { Navigate, Outlet } from "react-router-dom";

import { useAuth } from "../hooks/useAuth.js";

function GuestRoute() {
  const { isAuthenticated, isLoading } = useAuth();

  if (isLoading) {
    return (
      <main className="loading-screen">
        <div className="loading-spinner" />
        <p>Checking your session...</p>
      </main>
    );
  }

  return isAuthenticated
    ? <Navigate to="/dashboard" replace />
    : <Outlet />;
}

export { GuestRoute };