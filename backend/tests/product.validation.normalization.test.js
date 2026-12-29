import test from "node:test";
import assert from "node:assert/strict";

import {
  createProductSchema,
  updateProductSchema,
} from "../src/modules/products/product.validation.js";

test("product creation converts an empty description to null", () => {
  const result = createProductSchema.safeParse({
    name: "Rice",
    description: "   ",
    price: "2500",
  });

  assert.equal(result.success, true);
  assert.equal(result.data.description, null);
});

test("product creation converts an empty SKU to null", () => {
  const result = createProductSchema.safeParse({
    name: "Rice",
    sku: "   ",
    price: "2500",
  });

  assert.equal(result.success, true);
  assert.equal(result.data.sku, null);
});

test("product updates convert cleared description and SKU to null", () => {
  const result = updateProductSchema.safeParse({
    description: "",
    sku: "   ",
  });

  assert.equal(result.success, true);
  assert.equal(result.data.description, null);
  assert.equal(result.data.sku, null);
});

test("product updates preserve and normalize a supplied SKU", () => {
  const result = updateProductSchema.safeParse({
    sku: " rice-001 ",
  });

  assert.equal(result.success, true);
  assert.equal(result.data.sku, "RICE-001");
});