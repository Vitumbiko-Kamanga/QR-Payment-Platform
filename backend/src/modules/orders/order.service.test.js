import test from "node:test";
import assert from "node:assert/strict";

import {
  validateFulfilmentTransition,
} from "./order.service.js";

test("allows an order to move from NOT_STARTED to PREPARING", () => {
  assert.equal(
    validateFulfilmentTransition("NOT_STARTED", "PREPARING", "PAID"),
    true
  );
});

test("allows an order to move from PREPARING to READY", () => {
  assert.equal(
    validateFulfilmentTransition("PREPARING", "READY", "PAID"),
    true
  );
});

test("allows an order to move from READY to COMPLETED", () => {
  assert.equal(
    validateFulfilmentTransition("READY", "COMPLETED", "PAID"),
    true
  );
});

test("rejects skipping a fulfilment stage", () => {
  assert.throws(() =>
    validateFulfilmentTransition("NOT_STARTED", "READY", "PAID")
  );
});

test("rejects moving fulfilment backwards", () => {
  assert.throws(() =>
    validateFulfilmentTransition("PREPARING", "NOT_STARTED", "PAID")
  );
});

test("rejects moving backwards from READY to PREPARING", () => {
  assert.throws(() =>
    validateFulfilmentTransition("READY", "PREPARING", "PAID")
  );
});

test("rejects changing an already completed fulfilment", () => {
  assert.throws(() =>
    validateFulfilmentTransition("COMPLETED", "PREPARING", "PAID")
  );
});

test("rejects fulfilment updates for cancelled orders", () => {
  assert.throws(() =>
    validateFulfilmentTransition("NOT_STARTED", "PREPARING", "CANCELLED")
  );
});

test("rejects fulfilment updates for expired orders", () => {
  assert.throws(() =>
    validateFulfilmentTransition("NOT_STARTED", "PREPARING", "EXPIRED")
  );
});

test("rejects fulfilment updates for partially refunded orders", () => {
  assert.throws(() =>
    validateFulfilmentTransition(
      "NOT_STARTED",
      "PREPARING",
      "PARTIALLY_REFUNDED"
    ),
    {
      message: "Fulfilment cannot be updated for a cancelled, expired, partially refunded, or refunded order.",
    }
  );
});

test("rejects fulfilment updates for refunded orders", () => {
  assert.throws(() =>
    validateFulfilmentTransition("NOT_STARTED", "PREPARING", "REFUNDED")
  );
});