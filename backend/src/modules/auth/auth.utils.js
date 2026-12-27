import { randomBytes, createHash } from "node:crypto";

// Session lifetime: seven days
const SESSION_DURATION_SECONDS = 7 * 24 * 60 * 60;

// Cookie name differs between development and production.
// The __Host- prefix is reserved for secure production cookies.
function getSessionCookieName() {
  return process.env.NODE_ENV === "production"
    ? "__Host-qrpayment_session"
    : "qrpayment_session";
}

// Generate a cryptographically secure random session token.
function generateSessionToken() {
  return randomBytes(32).toString("hex");
}

// Store only the SHA-256 hash of the session token.
function hashSessionToken(token) {
  return createHash("sha256")
    .update(token)
    .digest("hex");
}

// Configure and issue the HTTP-only session cookie.
function setSessionCookie(res, token) {
  const isProduction = process.env.NODE_ENV === "production";

  res.cookie(getSessionCookieName(), token, {
    httpOnly: true,
    secure: isProduction,
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_DURATION_SECONDS * 1000,
  });
}

// Clear the session cookie during logout.
function clearSessionCookie(res) {
  const isProduction = process.env.NODE_ENV === "production";

  res.clearCookie(getSessionCookieName(), {
    httpOnly: true,
    secure: isProduction,
    sameSite: "lax",
    path: "/",
  });
}

export {
  SESSION_DURATION_SECONDS,
  getSessionCookieName,
  generateSessionToken,
  hashSessionToken,
  setSessionCookie,
  clearSessionCookie,
};