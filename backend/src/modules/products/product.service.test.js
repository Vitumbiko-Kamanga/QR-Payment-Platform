import test from "node:test";
import assert from "node:assert/strict";

import {
  buildCustomerCatalogueWhere,
} from "./product.service.js";

test("catalogue only includes active products", () => {
  const where = buildCustomerCatalogueWhere();

  assert.equal(where.status, "ACTIVE");
});

test("catalogue only includes products from active merchants", () => {
  const where = buildCustomerCatalogueWhere();

  assert.deepEqual(where.merchant, {
    status: "ACTIVE",
  });
});

test("catalogue includes products with untracked stock", () => {
  const where = buildCustomerCatalogueWhere();

  assert.ok(
    where.OR.some((condition) =>
      Object.hasOwn(condition, "stock") &&
      condition.stock === null
    )
  );
});

test("catalogue includes products with stock greater than zero", () => {
  const where = buildCustomerCatalogueWhere();

  assert.ok(
    where.OR.some((condition) =>
      condition.stock?.gt === 0
    )
  );
});

test("catalogue excludes products with zero stock", () => {
  const where = buildCustomerCatalogueWhere();

  assert.equal(
    where.OR.some((condition) =>
      condition.stock?.equals === 0 ||
      condition.stock === 0
    ),
    false
  );
});