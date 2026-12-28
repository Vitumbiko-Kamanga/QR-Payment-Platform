import { z } from "zod";

const merchantApplicationSchema = z
  .object({
    businessName: z
      .string()
      .trim()
      .min(2, "Business name must contain at least 2 characters.")
      .max(120, "Business name cannot exceed 120 characters."),

    legalName: z
      .string()
      .trim()
      .min(2, "Legal name must contain at least 2 characters.")
      .max(150, "Legal name cannot exceed 150 characters.")
      .optional(),

    email: z
      .string()
      .trim()
      .toLowerCase()
      .email("Please provide a valid business email address.")
      .max(254, "Business email address is too long.")
      .optional(),

    phoneNumber: z
      .string()
      .trim()
      .regex(
        /^\+[1-9]\d{7,14}$/,
        "Phone number must use international format, for example +265991234567."
      )
      .optional(),

    address: z
      .string()
      .trim()
      .min(5, "Business address must contain at least 5 characters.")
      .max(250, "Business address cannot exceed 250 characters.")
      .optional(),
  })
  .strict();

const merchantIdSchema = z
  .string()
  .uuid("A valid merchant identifier is required.");

const merchantRejectionSchema = z
  .object({
    reason: z
      .string()
      .trim()
      .min(10, "The rejection reason must contain at least 10 characters.")
      .max(500, "The rejection reason cannot exceed 500 characters."),
  })
  .strict();

export {
  merchantApplicationSchema,
  merchantIdSchema,
  merchantRejectionSchema,
};