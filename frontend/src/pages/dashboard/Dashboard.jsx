import { useState } from "react";
import { useNavigate } from "react-router-dom";

import { useAuth } from "../../hooks/useAuth.js";

function Dashboard() {
  const navigate = useNavigate();
  const { user, logout } = useAuth();

  const [error, setError] = useState("");
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  async function handleLogout() {
    setError("");
    setIsLoggingOut(true);

    try {
      await logout();
      navigate("/login", { replace: true });
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setIsLoggingOut(false);
    }
  }

  return (
    <main className="dashboard-page">
      <header className="dashboard-header">
        <div className="brand">
          <span className="brand-icon">Q</span>
          <span>QR Pay</span>
        </div>

        <button
          className="secondary-button"
          type="button"
          onClick={handleLogout}
          disabled={isLoggingOut}
        >
          {isLoggingOut ? "Signing out..." : "Sign out"}
        </button>
      </header>

      <section className="dashboard-content">
        <span className="eyebrow">ACCOUNT OVERVIEW</span>
        <h1>Welcome, {user?.fullName || "User"}!</h1>
        <p>You have successfully authenticated with the QR Payment Platform.</p>

        {error && (
          <div className="alert alert-error" role="alert">
            {error}
          </div>
        )}

        <div className="dashboard-placeholder">
          <h2>Your dashboard is being prepared.</h2>
          <p>
            This is the authenticated area. We will build the appropriate
            customer, merchant and administrator features here.
          </p>
        </div>

        <div className="account-details">
          <h2>Account information</h2>

          <p><strong>Name:</strong> {user?.fullName}</p>
          <p><strong>Email:</strong> {user?.email}</p>
          <p><strong>Account role:</strong> {user?.platformRole}</p>
        </div>
      </section>
    </main>
  );
}

export default Dashboard;