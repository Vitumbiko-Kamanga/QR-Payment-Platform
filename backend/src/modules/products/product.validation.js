import { z } from "zod";

const productNameSchema = z
  .string()
  .trim()
  .min(2, "Product name must contain at least 2 characters.")
  .max(150, "Product name cannot exceed 150 characters.");

const productDescriptionSchema = z.preprocess(
  (value) =>
    typeof value === "string" && value.trim() === ""
      ? null
      : value,
  z
    .string()
    .trim()
    .max(2000, "Product description cannot exceed 2000 characters.")
    .nullable()
    .optional()
);

const productSkuSchema = z.preprocess(
  (value) =>
    typeof value === "string" && value.trim() === ""
      ? null
      : value,
  z
    .string()
    .trim()
    .max(80, "SKU cannot exceed 80 characters.")
    .transform((value) => value.toUpperCase())
    .nullable()
    .optional()
);

const productPriceSchema = z
  .union([z.number(), z.string()])
  .transform((value) => String(value).trim())
  .refine(
    (value) => /^(?:0|[1-9]\d{0,9})(?:\.\d{1,2})?$/.test(value),
    "Price must be a positive amount with no more than 2 decimal places."
  )
  .transform(Number)
  .refine(
    (value) => Number.isFinite(value) && value > 0,
    "Product price must be greater than zero."
  );

const productStockSchema = z
  .number()
  .int("Stock must be a whole number.")
  .min(0, "Stock cannot be negative.")
  .nullable()
  .optional();

const createProductSchema = z
  .object({
    name: productNameSchema,
    description: productDescriptionSchema,
    sku: productSkuSchema,
    price: productPriceSchema,
    stock: productStockSchema,
  })
  .strict();

const updateProductSchema = z
  .object({
    name: productNameSchema.optional(),
    description: productDescriptionSchema,
    sku: productSkuSchema,
    price: productPriceSchema.optional(),
    stock: productStockSchema,
  })
  .strict()
  .refine(
    (data) => Object.keys(data).length > 0,
    "At least one product field must be provided."
  );

const productIdSchema = z.string().uuid(
  "A valid product identifier is required."
);

const merchantIdSchema = z.string().uuid(
  "A valid merchant identifier is required."
);

export {
  createProductSchema,
  updateProductSchema,
  productIdSchema,
  merchantIdSchema,
};