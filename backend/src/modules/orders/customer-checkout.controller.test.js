import test from "node:test";
import assert from "node:assert/strict";

import {
  createCustomerCheckoutControllerFactory,
} from "./customer-checkout.controller.js";

function createResponse() {
  return {
    statusCode: null,
    body: null,

    status(code) {
      this.statusCode = code;
      return this;
    },

    json(payload) {
      this.body = payload;
      return this;
    },
  };
}

function createRequest(overrides = {}) {
  return {
    user: {
      id: "customer-a",
    },
    body: {
      items: [
        {
          productId: "123e4567-e89b-42d3-a456-426614174000",
          quantity: 2,
        },
      ],
    },
    ip: "127.0.0.1",
    get(header) {
      return header === "user-agent" ? "QR-Pay-Test" : undefined;
    },
    ...overrides,
  };
}

function createController(createCustomerCheckout) {
  return createCustomerCheckoutControllerFactory({
    createCustomerCheckout,
  });
}

test("valid checkout creates orders for the authenticated customer", async () => {
  let receivedCustomerId;
  let receivedItems;
  let receivedMetadata;

  const expectedCheckout = {
    orders: [
      {
        id: "order-1",
        orderNumber: "QR-1234567890ABCDEF",
        total: "2500.00",
      },
    ],
    count: 1,
    checkoutExpiresAt: new Date("2026-12-31T15:30:00.000Z"),
  };

  const controller = createController(
    async (customerId, items, metadata) => {
      receivedCustomerId = customerId;
      receivedItems = items;
      receivedMetadata = metadata;

      return expectedCheckout;
    }
  );

  const req = createRequest();
  const res = createResponse();
  let receivedError;

  await controller.createCustomerCheckoutController(
    req,
    res,
    (error) => {
      receivedError = error;
    }
  );

  assert.equal(receivedCustomerId, "customer-a");
  assert.deepEqual(receivedItems, req.body.items);
  assert.deepEqual(receivedMetadata, {
    ipAddress: "127.0.0.1",
    userAgent: "QR-Pay-Test",
  });

  assert.equal(res.statusCode, 201);
  assert.deepEqual(res.body, {
    success: true,
    message: "Your orders have been created successfully.",
    data: expectedCheckout,
  });

  assert.equal(receivedError, undefined);
});

test("checkout rejects client-supplied customer identity", async () => {
  let serviceCalled = false;

  const controller = createController(async () => {
    serviceCalled = true;
    return {};
  });

  const req = createRequest({
    body: {
      customerId: "another-customer",
      items: [
        {
          productId: "123e4567-e89b-42d3-a456-426614174000",
          quantity: 1,
        },
      ],
    },
  });

  const res = createResponse();
  let receivedError;

  await controller.createCustomerCheckoutController(
    req,
    res,
    (error) => {
      receivedError = error;
    }
  );

  assert.equal(res.statusCode, 400);
  assert.equal(res.body.success, false);
  assert.equal(
    res.body.message,
    "The checkout request is invalid."
  );
  assert.equal(serviceCalled, false);
  assert.equal(receivedError, undefined);
});

test("invalid checkout request returns 400 without calling the service", async () => {
  let serviceCalled = false;

  const controller = createController(async () => {
    serviceCalled = true;
    return {};
  });

  const req = createRequest({
    body: {
      items: [
        {
          productId: "invalid-product-id",
          quantity: 0,
        },
      ],
    },
  });

  const res = createResponse();
  let receivedError;

  await controller.createCustomerCheckoutController(
    req,
    res,
    (error) => {
      receivedError = error;
    }
  );

  assert.equal(res.statusCode, 400);
  assert.equal(res.body.success, false);
  assert.equal(
    res.body.message,
    "The checkout request is invalid."
  );
  assert.ok(Array.isArray(res.body.errors));
  assert.equal(serviceCalled, false);
  assert.equal(receivedError, undefined);
});

test("empty checkout request returns 400 without calling the service", async () => {
  let serviceCalled = false;

  const controller = createController(async () => {
    serviceCalled = true;
    return {};
  });

  const req = createRequest({
    body: {
      items: [],
    },
  });

  const res = createResponse();
  let receivedError;

  await controller.createCustomerCheckoutController(
    req,
    res,
    (error) => {
      receivedError = error;
    }
  );

  assert.equal(res.statusCode, 400);
  assert.equal(res.body.success, false);
  assert.equal(serviceCalled, false);
  assert.equal(receivedError, undefined);
});

test("checkout forwards service errors to Express error handling", async () => {
  const expectedError = new Error("Product availability changed.");

  const controller = createController(async () => {
    throw expectedError;
  });

  const req = createRequest();
  const res = createResponse();
  let receivedError;

  await controller.createCustomerCheckoutController(
    req,
    res,
    (error) => {
      receivedError = error;
    }
  );

  assert.equal(receivedError, expectedError);
  assert.equal(res.statusCode, null);
});

test("checkout supports missing request metadata", async () => {
  let receivedMetadata;

  const controller = createController(
    async (_customerId, _items, metadata) => {
      receivedMetadata = metadata;

      return {
        orders: [],
        count: 0,
        checkoutExpiresAt: new Date(),
      };
    }
  );

  const req = createRequest({
    ip: undefined,
    get() {
      return undefined;
    },
  });

  const res = createResponse();

  await controller.createCustomerCheckoutController(
    req,
    res,
    () => {}
  );

  assert.deepEqual(receivedMetadata, {
    ipAddress: null,
    userAgent: null,
  });

  assert.equal(res.statusCode, 201);
});