import argon2 from "argon2";

import { prisma } from "../../config/prisma.js";

// Password hashing configuration.
const passwordHashOptions = {
  type: argon2.argon2id,
};

// Public user fields that are safe to return.
const publicUserSelect = {
  id: true,
  fullName: true,
  email: true,
  phoneNumber: true,
  platformRole: true,
  isActive: true,
  createdAt: true,
};

// Register a new platform user.
async function registerUser(userData) {
  const passwordHash = await argon2.hash(
    userData.password,
    passwordHashOptions
  );

  const user = await prisma.user.create({
    data: {
      fullName: userData.fullName,
      email: userData.email,
      phoneNumber: userData.phoneNumber || null,
      passwordHash,
      platformRole: "CUSTOMER",
    },
    select: publicUserSelect,
  });

  return user;
}

// Authenticate a user using email and password.
async function authenticateUser(email, password) {
  const user = await prisma.user.findUnique({
    where: {
      email,
    },
    select: {
      ...publicUserSelect,
      passwordHash: true,
    },
  });

  // Use a generic response for missing users and incorrect passwords.
  if (!user || !user.passwordHash) {
    return null;
  }

  const passwordIsValid = await argon2.verify(
    user.passwordHash,
    password
  );

  if (!passwordIsValid) {
    return null;
  }

  // Inactive accounts must not be allowed to authenticate.
  if (!user.isActive) {
    return null;
  }

  // Never return the stored password hash.
  const {
    passwordHash,
    ...publicUser
  } = user;

  return publicUser;
}

export {
  registerUser,
  authenticateUser,
};