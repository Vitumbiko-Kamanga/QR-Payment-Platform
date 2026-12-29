import test from "node:test";
import assert from "node:assert/strict";

import {
  createProductSchema,
  updateProductSchema,
  productIdSchema,
  merchantIdSchema,
} from "../src/modules/products/product.validation.js";

test("product creation accepts valid product details", () => {
  const result = createProductSchema.safeParse({
    name: "Laptop",
    description: "Business laptop",
    sku: "lap-001",
    price: 125000.50,
    stock: 10,
  });

  assert.equal(result.success, true);
  assert.equal(result.data.sku, "LAP-001");
  assert.equal(result.data.price, 125000.5);
});

test("product creation accepts optional description, SKU and stock", () => {
  const result = createProductSchema.safeParse({
    name: "Notebook",
    price: "1500.00",
  });

  assert.equal(result.success, true);
  assert.equal(result.data.price, 1500);
});

test("product creation rejects missing required fields", () => {
  const result = createProductSchema.safeParse({
    name: "Laptop",
  });

  assert.equal(result.success, false);
});

test("product creation rejects zero and negative prices", () => {
  for (const price of [0, -100]) {
    const result = createProductSchema.safeParse({
      name: "Laptop",
      price,
    });

    assert.equal(result.success, false);
  }
});

test("product creation rejects prices with more than two decimal places", () => {
  const result = createProductSchema.safeParse({
    name: "Laptop",
    price: 1250.999,
  });

  assert.equal(result.success, false);
});

test("product creation rejects prices outside the database decimal range", () => {
  const result = createProductSchema.safeParse({
    name: "Laptop",
    price: "10000000000.00",
  });

  assert.equal(result.success, false);
});

test("product creation rejects negative or fractional stock", () => {
  for (const stock of [-1, 2.5]) {
    const result = createProductSchema.safeParse({
      name: "Laptop",
      price: 1000,
      stock,
    });

    assert.equal(result.success, false);
  }
});

test("product creation rejects unexpected fields", () => {
  const result = createProductSchema.safeParse({
    name: "Laptop",
    price: 1000,
    merchantId: "another-merchant",
  });

  assert.equal(result.success, false);
});

test("product update requires at least one field", () => {
  const result = updateProductSchema.safeParse({});

  assert.equal(result.success, false);
});

test("product update accepts partial valid details", () => {
  const result = updateProductSchema.safeParse({
    price: "2500.50",
    stock: 5,
  });

  assert.equal(result.success, true);
  assert.equal(result.data.price, 2500.5);
});

test("product identifier validation rejects invalid UUIDs", () => {
  assert.equal(productIdSchema.safeParse("not-a-uuid").success, false);
});

test("merchant identifier validation rejects invalid UUIDs", () => {
  assert.equal(merchantIdSchema.safeParse("not-a-uuid").success, false);
});