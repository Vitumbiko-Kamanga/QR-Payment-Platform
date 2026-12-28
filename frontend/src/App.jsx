import { Navigate, Route, Routes } from "react-router-dom";

import { useAuth } from "./hooks/useAuth.js";

import { GuestRoute } from "./routes/GuestRoute.jsx";
import { ProtectedRoute } from "./routes/ProtectedRoute.jsx";

import Login from "./pages/auth/Login.jsx";
import Register from "./pages/auth/Register.jsx";
import Dashboard from "./pages/dashboard/Dashboard.jsx";

import "./pages/dashboard/Dashboard.css";

function HomeRedirect() {
  const { isAuthenticated, isLoading } = useAuth();

  if (isLoading) {
    return (
      <main className="loading-screen">
        <div className="loading-spinner" />
        <p>Checking your session...</p>
      </main>
    );
  }

  return (
    <Navigate
      to={isAuthenticated ? "/dashboard" : "/login"}
      replace
    />
  );
}

function NotFound() {
  return (
    <main className="loading-screen">
      <h1>404</h1>
      <p>The page you requested could not be found.</p>
      <a href="/login">Return to sign in</a>
    </main>
  );
}

function App() {
  return (
    <Routes>
      <Route path="/" element={<HomeRedirect />} />

      <Route element={<GuestRoute />}>
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
      </Route>

      <Route element={<ProtectedRoute />}>
        <Route path="/dashboard" element={<Dashboard />} />
      </Route>

      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}

export default App;