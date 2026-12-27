import { prisma } from "../../config/prisma.js";

import {
  SESSION_DURATION_SECONDS,
  generateSessionToken,
  hashSessionToken,
} from "./auth.utils.js";

// Create a new authenticated session.
async function createSession(userId) {
  const token = generateSessionToken();
  const tokenHash = hashSessionToken(token);

  const expiresAt = new Date(
    Date.now() + SESSION_DURATION_SECONDS * 1000
  );

  const session = await prisma.authSession.create({
    data: {
      userId,
      tokenHash,
      expiresAt,
    },
    select: {
      id: true,
      userId: true,
      expiresAt: true,
      createdAt: true,
    },
  });

  return {
    token,
    session,
  };
}

// Retrieve a valid session and its active user.
async function getSessionByToken(token) {
  if (!token || typeof token !== "string") {
    return null;
  }

  const tokenHash = hashSessionToken(token);

  const session = await prisma.authSession.findUnique({
    where: {
      tokenHash,
    },
    select: {
      id: true,
      userId: true,
      expiresAt: true,
      revokedAt: true,
      user: {
        select: {
          id: true,
          fullName: true,
          email: true,
          phoneNumber: true,
          platformRole: true,
          isActive: true,
        },
      },
    },
  });

  if (!session) {
    return null;
  }

  if (session.revokedAt) {
    return null;
  }

  if (session.expiresAt <= new Date()) {
    return null;
  }

  if (!session.user.isActive) {
    return null;
  }

  return {
    id: session.id,
    userId: session.userId,
    expiresAt: session.expiresAt,
    user: session.user,
  };
}

// Revoke one session using its original token.
async function revokeSession(token) {
  if (!token || typeof token !== "string") {
    return false;
  }

  const tokenHash = hashSessionToken(token);

  const result = await prisma.authSession.updateMany({
    where: {
      tokenHash,
      revokedAt: null,
    },
    data: {
      revokedAt: new Date(),
    },
  });

  return result.count > 0;
}

// Revoke all active sessions belonging to a user.
async function revokeAllUserSessions(userId) {
  const result = await prisma.authSession.updateMany({
    where: {
      userId,
      revokedAt: null,
    },
    data: {
      revokedAt: new Date(),
    },
  });

  return result.count;
}

export {
  createSession,
  getSessionByToken,
  revokeSession,
  revokeAllUserSessions,
};