import test from "node:test";
import assert from "node:assert/strict";

import {
  buildCustomerOrderWhere,
} from "./customer-order.service.js";

test("customer order history is restricted to the authenticated customer", () => {
  const where = buildCustomerOrderWhere("customer-a");

  assert.deepEqual(where, {
    customerId: "customer-a",
  });
});

test("single customer order query includes the customer and order identifiers", () => {
  const where = buildCustomerOrderWhere(
    "customer-a",
    "order-123"
  );

  assert.deepEqual(where, {
    customerId: "customer-a",
    id: "order-123",
  });
});

test("customer order query never omits customer ownership", () => {
  const where = buildCustomerOrderWhere(
    "customer-b",
    "order-123"
  );

  assert.equal(where.customerId, "customer-b");
  assert.equal(where.id, "order-123");
});

test("order history query does not include an unrestricted order identifier", () => {
  const where = buildCustomerOrderWhere("customer-a");

  assert.equal(Object.hasOwn(where, "id"), false);
  assert.equal(where.customerId, "customer-a");
});