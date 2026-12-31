import test from "node:test";
import assert from "node:assert/strict";

import {
  orderStatusSchema,
  fulfilmentStatusSchema,
  merchantIdSchema,
  orderIdSchema,
  customerCheckoutItemSchema,
  customerCheckoutSchema,
  listMerchantOrdersSchema,
  updateFulfilmentSchema,
} from "./order.validation.js";

const validProductId = "550e8400-e29b-41d4-a716-446655440000";
const anotherProductId = "650e8400-e29b-41d4-a716-446655440000";

// Order lifecycle validation.
test("accepts valid order statuses", () => {
  const statuses = [
    "DRAFT",
    "PENDING_PAYMENT",
    "PAID",
    "CANCELLED",
    "EXPIRED",
    "PARTIALLY_REFUNDED",
    "REFUNDED",
  ];

  for (const status of statuses) {
    assert.equal(orderStatusSchema.safeParse(status).success, true);
  }
});

test("rejects invalid order statuses", () => {
  assert.equal(orderStatusSchema.safeParse("INVALID").success, false);
});

// Fulfilment validation.
test("accepts valid fulfilment statuses", () => {
  const statuses = [
    "NOT_STARTED",
    "PREPARING",
    "READY",
    "COMPLETED",
  ];

  for (const status of statuses) {
    assert.equal(fulfilmentStatusSchema.safeParse(status).success, true);
  }
});

test("rejects invalid fulfilment statuses", () => {
  assert.equal(
    fulfilmentStatusSchema.safeParse("DELIVERED").success,
    false
  );
});

// Identifier validation.
test("accepts valid UUID identifiers", () => {
  const validId = "550e8400-e29b-41d4-a716-446655440000";

  assert.equal(merchantIdSchema.safeParse(validId).success, true);
  assert.equal(orderIdSchema.safeParse(validId).success, true);
});

test("rejects malformed UUID identifiers", () => {
  assert.equal(merchantIdSchema.safeParse("invalid-id").success, false);
  assert.equal(orderIdSchema.safeParse("invalid-id").success, false);
});

// Customer checkout item validation.
test("accepts a valid customer checkout item", () => {
  const result = customerCheckoutItemSchema.safeParse({
    productId: validProductId,
    quantity: 2,
  });

  assert.equal(result.success, true);
});

test("rejects invalid checkout product identifiers", () => {
  const result = customerCheckoutItemSchema.safeParse({
    productId: "invalid-id",
    quantity: 1,
  });

  assert.equal(result.success, false);
});

test("rejects checkout quantities below one", () => {
  for (const quantity of [0, -1]) {
    assert.equal(
      customerCheckoutItemSchema.safeParse({
        productId: validProductId,
        quantity,
      }).success,
      false
    );
  }
});

test("rejects fractional checkout quantities", () => {
  const result = customerCheckoutItemSchema.safeParse({
    productId: validProductId,
    quantity: 1.5,
  });

  assert.equal(result.success, false);
});

test("rejects checkout quantities above 99", () => {
  const result = customerCheckoutItemSchema.safeParse({
    productId: validProductId,
    quantity: 100,
  });

  assert.equal(result.success, false);
});

test("rejects additional checkout item fields", () => {
  const result = customerCheckoutItemSchema.safeParse({
    productId: validProductId,
    quantity: 1,
    price: 100,
  });

  assert.equal(result.success, false);
});

// Customer checkout request validation.
test("accepts a valid customer checkout request", () => {
  const result = customerCheckoutSchema.safeParse({
    items: [
      {
        productId: validProductId,
        quantity: 2,
      },
      {
        productId: anotherProductId,
        quantity: 1,
      },
    ],
  });

  assert.equal(result.success, true);
  assert.equal(result.data.items.length, 2);
});

test("rejects an empty customer checkout", () => {
  const result = customerCheckoutSchema.safeParse({
    items: [],
  });

  assert.equal(result.success, false);
});

test("rejects a customer checkout without items", () => {
  const result = customerCheckoutSchema.safeParse({});

  assert.equal(result.success, false);
});

test("rejects duplicate products in a checkout", () => {
  const result = customerCheckoutSchema.safeParse({
    items: [
      {
        productId: validProductId,
        quantity: 1,
      },
      {
        productId: validProductId,
        quantity: 2,
      },
    ],
  });

  assert.equal(result.success, false);
  assert.ok(
    result.error.issues.some((issue) =>
      issue.message.includes("Each product can only appear once")
    )
  );
});

test("rejects more than 50 checkout items", () => {
  const items = Array.from({ length: 51 }, (_, index) => ({
    productId: `550e8400-e29b-41d4-a716-${String(index).padStart(12, "0")}`,
    quantity: 1,
  }));

  const result = customerCheckoutSchema.safeParse({ items });

  assert.equal(result.success, false);
});

test("rejects client-supplied prices and totals", () => {
  const result = customerCheckoutSchema.safeParse({
    items: [
      {
        productId: validProductId,
        quantity: 1,
        price: 1,
      },
    ],
    total: 1,
  });

  assert.equal(result.success, false);
});

test("rejects client-supplied customer and merchant identifiers", () => {
  const result = customerCheckoutSchema.safeParse({
    customerId: "customer-a",
    merchantId: "merchant-a",
    items: [
      {
        productId: validProductId,
        quantity: 1,
      },
    ],
  });

  assert.equal(result.success, false);
});

// Merchant order-list validation.
test("uses default pagination values", () => {
  const result = listMerchantOrdersSchema.safeParse({});

  assert.equal(result.success, true);
  assert.equal(result.data.page, 1);
  assert.equal(result.data.limit, 20);
});

test("accepts valid filters and converts pagination strings to numbers", () => {
  const result = listMerchantOrdersSchema.safeParse({
    status: "PAID",
    fulfilmentStatus: "PREPARING",
    search: "  customer name  ",
    page: "2",
    limit: "50",
  });

  assert.equal(result.success, true);
  assert.equal(result.data.status, "PAID");
  assert.equal(result.data.fulfilmentStatus, "PREPARING");
  assert.equal(result.data.search, "customer name");
  assert.equal(result.data.page, 2);
  assert.equal(result.data.limit, 50);
});

test("treats an empty search filter as undefined", () => {
  const result = listMerchantOrdersSchema.safeParse({
    search: "   ",
  });

  assert.equal(result.success, true);
  assert.equal(result.data.search, undefined);
});

test("rejects invalid pagination values", () => {
  assert.equal(
    listMerchantOrdersSchema.safeParse({ page: "0" }).success,
    false
  );

  assert.equal(
    listMerchantOrdersSchema.safeParse({ limit: "101" }).success,
    false
  );

  assert.equal(
    listMerchantOrdersSchema.safeParse({ page: "1.5" }).success,
    false
  );
});

test("rejects unsupported order-list fields", () => {
  const result = listMerchantOrdersSchema.safeParse({
    unexpectedField: "value",
  });

  assert.equal(result.success, false);
});

// Fulfilment update validation.
test("accepts valid fulfilment update requests", () => {
  const result = updateFulfilmentSchema.safeParse({
    fulfilmentStatus: "READY",
  });

  assert.equal(result.success, true);
  assert.equal(result.data.fulfilmentStatus, "READY");
});

test("rejects invalid fulfilment update requests", () => {
  const result = updateFulfilmentSchema.safeParse({
    fulfilmentStatus: "DELIVERED",
  });

  assert.equal(result.success, false);
});

test("rejects additional fields in fulfilment update requests", () => {
  const result = updateFulfilmentSchema.safeParse({
    fulfilmentStatus: "READY",
    status: "PAID",
  });

  assert.equal(result.success, false);
});