import test from "node:test";
import assert from "node:assert/strict";

import {
  createCustomerOrderController,
} from "./customer-order.controller.js";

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

test("customer order history uses the authenticated customer's ID", async () => {
  let receivedCustomerId;

  const expectedOrders = [
    { id: "order-1" },
    { id: "order-2" },
  ];

  const controller = createCustomerOrderController({
    getCustomerOrders: async (customerId) => {
      receivedCustomerId = customerId;
      return expectedOrders;
    },

    getCustomerOrder: async () => null,
  });

  const req = {
    user: { id: "customer-a" },
  };

  const res = createResponse();
  let nextCalled = false;

  await controller.listCustomerOrdersController(
    req,
    res,
    () => {
      nextCalled = true;
    }
  );

  assert.equal(receivedCustomerId, "customer-a");
  assert.equal(res.statusCode, 200);
  assert.deepEqual(res.body, {
    success: true,
    data: {
      orders: expectedOrders,
      count: 2,
    },
  });
  assert.equal(nextCalled, false);
});

test("single customer order uses the authenticated customer's ID", async () => {
  let receivedCustomerId;
  let receivedOrderId;

  const expectedOrder = {
    id: "123e4567-e89b-42d3-a456-426614174000",
  };

  const controller = createCustomerOrderController({
    getCustomerOrders: async () => [],

    getCustomerOrder: async (customerId, orderId) => {
      receivedCustomerId = customerId;
      receivedOrderId = orderId;
      return expectedOrder;
    },
  });

  const req = {
    user: { id: "customer-b" },
    params: {
      orderId: "123e4567-e89b-42d3-a456-426614174000",
    },
  };

  const res = createResponse();
  let nextCalled = false;

  await controller.getCustomerOrderController(
    req,
    res,
    () => {
      nextCalled = true;
    }
  );

  assert.equal(receivedCustomerId, "customer-b");
  assert.equal(
    receivedOrderId,
    "123e4567-e89b-42d3-a456-426614174000"
  );
  assert.equal(res.statusCode, 200);
  assert.deepEqual(res.body, {
    success: true,
    data: {
      order: expectedOrder,
    },
  });
  assert.equal(nextCalled, false);
});

test("invalid order identifier returns 400 without calling the service", async () => {
  let serviceCalled = false;

  const controller = createCustomerOrderController({
    getCustomerOrders: async () => [],

    getCustomerOrder: async () => {
      serviceCalled = true;
      return null;
    },
  });

  const req = {
    user: { id: "customer-a" },
    params: {
      orderId: "invalid-order-id",
    },
  };

  const res = createResponse();
  let nextCalled = false;

  await controller.getCustomerOrderController(
    req,
    res,
    () => {
      nextCalled = true;
    }
  );

  assert.equal(res.statusCode, 400);
  assert.equal(res.body.success, false);
  assert.equal(
    res.body.message,
    "A valid order identifier is required."
  );
  assert.equal(serviceCalled, false);
  assert.equal(nextCalled, false);
});

test("customer order history forwards service errors to next", async () => {
  const expectedError = new Error("Database unavailable");

  const controller = createCustomerOrderController({
    getCustomerOrders: async () => {
      throw expectedError;
    },

    getCustomerOrder: async () => null,
  });

  const req = {
    user: { id: "customer-a" },
  };

  const res = createResponse();
  let receivedError;

  await controller.listCustomerOrdersController(
    req,
    res,
    (error) => {
      receivedError = error;
    }
  );

  assert.equal(receivedError, expectedError);
});

test("single customer order forwards service errors to next", async () => {
  const expectedError = new Error("Order was not found.");

  const controller = createCustomerOrderController({
    getCustomerOrders: async () => [],

    getCustomerOrder: async () => {
      throw expectedError;
    },
  });

  const req = {
    user: { id: "customer-a" },
    params: {
      orderId: "123e4567-e89b-42d3-a456-426614174000",
    },
  };

  const res = createResponse();
  let receivedError;

  await controller.getCustomerOrderController(
    req,
    res,
    (error) => {
      receivedError = error;
    }
  );

  assert.equal(receivedError, expectedError);
});