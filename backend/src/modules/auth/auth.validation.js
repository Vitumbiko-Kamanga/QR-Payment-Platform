import { z } from "zod";

// Shared email validation and normalization.
const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .email("Please provide a valid email address.")
  .max(254, "Email address is too long.");

// Registration validation.
const registerSchema = z
  .object({
    fullName: z
      .string()
      .trim()
      .min(2, "Full name must contain at least 2 characters.")
      .max(100, "Full name cannot exceed 100 characters."),

    email: emailSchema,

    phoneNumber: z
      .string()
      .trim()
      .regex(
        /^\+[1-9]\d{7,14}$/,
        "Phone number must use international format, for example +265991234567."
      )
      .optional(),

    password: z
      .string()
      .min(8, "Password must contain at least 8 characters.")
      .max(128, "Password cannot exceed 128 characters."),
  })
  .strict();

// Login validation.
const loginSchema = z
  .object({
    email: emailSchema,

    password: z
      .string()
      .min(1, "Password is required.")
      .max(128, "Invalid email or password."),
  })
  .strict();

export {
  registerSchema,
  loginSchema,
};