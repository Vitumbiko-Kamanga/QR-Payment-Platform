import test from "node:test";
import assert from "node:assert/strict";

import { orderRouter } from "./order.routes.js";
import { requireAuth } from "../auth/auth.middleware.js";
import { requireTrustedOrigin } from "../../middleware/origin.middleware.js";

import {
  createCustomerCheckoutController,
} from "./customer-checkout.controller.js";

function findRoute(method, path) {
  const layer = orderRouter.stack.find(
    (entry) =>
      entry.route &&
      entry.route.path === path &&
      entry.route.methods[method]
  );

  return layer?.route;
}

test("customer checkout route requires trusted origin and authentication", () => {
  const route = findRoute("post", "/customer");

  assert.ok(route);
  assert.equal(route.stack[0].handle, requireTrustedOrigin);
  assert.equal(route.stack[1].handle, requireAuth);
  assert.equal(
    route.stack[2].handle,
    createCustomerCheckoutController
  );
  assert.equal(route.stack.length, 3);
});

test("customer checkout route does not require merchant membership", () => {
  const route = findRoute("post", "/customer");

  assert.ok(route);

  const handlers = route.stack.map((layer) => layer.handle);

  assert.equal(handlers.includes(requireAuth), true);
  assert.equal(handlers.includes(requireTrustedOrigin), true);
  assert.equal(handlers.length, 3);
});

test("customer order history route requires authentication", () => {
  const route = findRoute("get", "/customer");

  assert.ok(route);
  assert.equal(route.stack[0].handle, requireAuth);
  assert.equal(route.stack.length, 2);
});

test("single customer order route requires authentication", () => {
  const route = findRoute("get", "/customer/:orderId");

  assert.ok(route);
  assert.equal(route.stack[0].handle, requireAuth);
  assert.equal(route.stack.length, 2);
});

test("merchant order history route retains authentication and membership protection", () => {
  const route = findRoute("get", "/merchants/:merchantId");

  assert.ok(route);
  assert.equal(route.stack[0].handle, requireAuth);
  assert.equal(route.stack.length, 3);
});

test("single merchant order route retains authentication and membership protection", () => {
  const route = findRoute("get", "/merchants/:merchantId/:orderId");

  assert.ok(route);
  assert.equal(route.stack[0].handle, requireAuth);
  assert.equal(route.stack.length, 3);
});

test("fulfilment route retains trusted-origin and authentication protection", () => {
  const route = findRoute(
    "patch",
    "/merchants/:merchantId/:orderId/fulfilment"
  );

  assert.ok(route);
  assert.equal(route.stack[0].handle, requireTrustedOrigin);
  assert.equal(route.stack[1].handle, requireAuth);
  assert.equal(route.stack.length, 4);
});