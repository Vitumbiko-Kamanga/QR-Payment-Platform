import { z } from "zod";

// Valid order lifecycle statuses.
const orderStatusSchema = z.enum([
  "DRAFT",
  "PENDING_PAYMENT",
  "PAID",
  "CANCELLED",
  "EXPIRED",
  "PARTIALLY_REFUNDED",
  "REFUNDED",
]);

// Valid order fulfilment lifecycle statuses.
const fulfilmentStatusSchema = z.enum([
  "NOT_STARTED",
  "PREPARING",
  "READY",
  "COMPLETED",
]);

// Validate merchant identifiers.
const merchantIdSchema = z.string().uuid(
  "A valid merchant identifier is required."
);

// Validate order identifiers.
const orderIdSchema = z.string().uuid(
  "A valid order identifier is required."
);

// Validate one item submitted during customer checkout.
const customerCheckoutItemSchema = z.object({
  productId: z.string().uuid(
    "A valid product identifier is required."
  ),

  quantity: z.number()
    .int("Quantity must be a whole number.")
    .min(1, "Quantity must be at least 1.")
    .max(99, "Quantity cannot exceed 99."),
}).strict();

// Validate customer checkout requests.
// Prices, totals, customer IDs and merchant IDs are deliberately excluded.
const customerCheckoutSchema = z.object({
  items: z.array(customerCheckoutItemSchema)
    .min(1, "At least one product is required.")
    .max(50, "A checkout cannot contain more than 50 items.")
    .refine(
      (items) => {
        const productIds = items.map((item) => item.productId);
        return new Set(productIds).size === productIds.length;
      },
      {
        message: "Each product can only appear once in the checkout.",
      }
    ),
}).strict();

// Validate order-list filters and pagination.
const listMerchantOrdersSchema = z.object({
  status: orderStatusSchema.optional(),

  fulfilmentStatus: fulfilmentStatusSchema.optional(),

  search: z.preprocess(
    (value) =>
      typeof value === "string" && value.trim() === ""
        ? undefined
        : value,
    z
      .string()
      .trim()
      .min(1, "Search cannot be empty.")
      .max(100, "Search cannot exceed 100 characters.")
      .optional()
  ),

  page: z.coerce
    .number()
    .int("Page must be a whole number.")
    .min(1, "Page must be at least 1.")
    .default(1),

  limit: z.coerce
    .number()
    .int("Limit must be a whole number.")
    .min(1, "Limit must be at least 1.")
    .max(100, "Limit cannot exceed 100.")
    .default(20),
}).strict();

// Validate a requested fulfilment update.
const updateFulfilmentSchema = z.object({
  fulfilmentStatus: fulfilmentStatusSchema,
}).strict();

export {
  orderStatusSchema,
  fulfilmentStatusSchema,
  merchantIdSchema,
  orderIdSchema,
  customerCheckoutItemSchema,
  customerCheckoutSchema,
  listMerchantOrdersSchema,
  updateFulfilmentSchema,
};