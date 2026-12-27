import { env } from "../config/env.js";

const trustedOrigin = new URL(env.frontendUrl).origin;

const safeMethods = new Set([
  "GET",
  "HEAD",
  "OPTIONS",
]);

// Validate the origin of requests that can change application state.
function requireTrustedOrigin(req, res, next) {
  if (safeMethods.has(req.method)) {
    return next();
  }

  const originHeader = req.get("Origin");
  const refererHeader = req.get("Referer");

  // Prefer Origin. Use Referer only when Origin is absent.
  const sourceHeader = originHeader || refererHeader;

  if (!sourceHeader || sourceHeader === "null") {
    return res.status(403).json({
      success: false,
      message: "Request origin could not be verified.",
    });
  }

  let requestOrigin;

  try {
    requestOrigin = new URL(sourceHeader).origin;
  } catch {
    return res.status(403).json({
      success: false,
      message: "Request origin is invalid.",
    });
  }

  if (requestOrigin !== trustedOrigin) {
    return res.status(403).json({
      success: false,
      message: "Requests from this origin are not permitted.",
    });
  }

  next();
}

export { requireTrustedOrigin };