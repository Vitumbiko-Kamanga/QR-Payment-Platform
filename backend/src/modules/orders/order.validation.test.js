import test from "node:test";
import assert from "node:assert/strict";

import {
  orderStatusSchema,
  fulfilmentStatusSchema,
  merchantIdSchema,
  orderIdSchema,
  listMerchantOrdersSchema,
  updateFulfilmentSchema,
} from "./order.validation.js";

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

test("accepts valid UUID identifiers", () => {
  const validId = "550e8400-e29b-41d4-a716-446655440000";

  assert.equal(merchantIdSchema.safeParse(validId).success, true);
  assert.equal(orderIdSchema.safeParse(validId).success, true);
});

test("rejects malformed UUID identifiers", () => {
  assert.equal(merchantIdSchema.safeParse("invalid-id").success, false);
  assert.equal(orderIdSchema.safeParse("invalid-id").success, false);
});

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