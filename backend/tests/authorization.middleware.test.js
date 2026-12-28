import test from "node:test";
import assert from "node:assert/strict";

import {
  requirePlatformAdmin,
  requireMerchantMembership,
} from "../src/middleware/authorization.middleware.js";

function createResponse() {
  return {
    statusCode: 200,
    body: null,

    status(code) {
      this.statusCode = code;
      return this;
    },

    json(data) {
      this.body = data;
      return this;
    },
  };
}

function createMembership(overrides = {}) {
  return {
    id: "membership-1",
    role: "CASHIER",
    status: "ACTIVE",
    merchant: {
      id: "merchant-1",
      businessName: "Test Merchant",
      status: "ACTIVE",
    },
    ...overrides,
  };
}

function createRequest(overrides = {}) {
  return {
    params: {
      merchantId: "merchant-1",
    },
    user: {
      id: "user-1",
      platformRole: "CUSTOMER",
      memberships: [createMembership()],
    },
    ...overrides,
  };
}

// Platform administrator authorization tests.

test("platform admin middleware rejects unauthenticated users", () => {
  const req = createRequest({ user: null });
  const res = createResponse();
  let nextCalled = false;

  requirePlatformAdmin(req, res, () => {
    nextCalled = true;
  });

  assert.equal(res.statusCode, 401);
  assert.equal(nextCalled, false);
});

test("platform admin middleware rejects ordinary customers", () => {
  const req = createRequest();
  const res = createResponse();
  let nextCalled = false;

  requirePlatformAdmin(req, res, () => {
    nextCalled = true;
  });

  assert.equal(res.statusCode, 403);
  assert.equal(nextCalled, false);
});

test("platform admin middleware allows platform administrators", () => {
  const req = createRequest({
    user: {
      id: "admin-1",
      platformRole: "PLATFORM_ADMIN",
      memberships: [],
    },
  });

  const res = createResponse();
  let nextCalled = false;

  requirePlatformAdmin(req, res, () => {
    nextCalled = true;
  });

  assert.equal(nextCalled, true);
});

// Merchant membership authorization tests.

test("merchant middleware rejects unauthenticated users", () => {
  const req = createRequest({ user: null });
  const res = createResponse();
  let nextCalled = false;

  requireMerchantMembership()(req, res, () => {
    nextCalled = true;
  });

  assert.equal(res.statusCode, 401);
  assert.equal(nextCalled, false);
});

test("merchant middleware rejects missing merchant identifiers", () => {
  const req = createRequest({
    params: {},
  });

  const res = createResponse();
  let nextCalled = false;

  requireMerchantMembership()(req, res, () => {
    nextCalled = true;
  });

  assert.equal(res.statusCode, 400);
  assert.equal(nextCalled, false);
});

test("merchant middleware rejects users without merchant membership", () => {
  const req = createRequest({
    user: {
      id: "user-1",
      platformRole: "CUSTOMER",
      memberships: [],
    },
  });

  const res = createResponse();
  let nextCalled = false;

  requireMerchantMembership()(req, res, () => {
    nextCalled = true;
  });

  assert.equal(res.statusCode, 403);
  assert.equal(nextCalled, false);
});

test("merchant middleware rejects invited memberships", () => {
  const req = createRequest({
    user: {
      id: "user-1",
      platformRole: "CUSTOMER",
      memberships: [
        createMembership({ status: "INVITED" }),
      ],
    },
  });

  const res = createResponse();
  let nextCalled = false;

  requireMerchantMembership()(req, res, () => {
    nextCalled = true;
  });

  assert.equal(res.statusCode, 403);
  assert.equal(nextCalled, false);
});

test("merchant middleware rejects suspended merchants", () => {
  const req = createRequest({
    user: {
      id: "user-1",
      platformRole: "CUSTOMER",
      memberships: [
        createMembership({
          merchant: {
            id: "merchant-1",
            businessName: "Test Merchant",
            status: "SUSPENDED",
          },
        }),
      ],
    },
  });

  const res = createResponse();
  let nextCalled = false;

  requireMerchantMembership()(req, res, () => {
    nextCalled = true;
  });

  assert.equal(res.statusCode, 403);
  assert.equal(nextCalled, false);
});

test("merchant middleware rejects pending merchants even when owner membership is active", () => {
  const req = createRequest({
    user: {
      id: "user-1",
      platformRole: "CUSTOMER",
      memberships: [
        createMembership({
          role: "OWNER",
          status: "ACTIVE",
          merchant: {
            id: "merchant-1",
            businessName: "Pending Test Merchant",
            status: "PENDING",
          },
        }),
      ],
    },
  });

  const res = createResponse();
  let nextCalled = false;

  requireMerchantMembership(["OWNER"])(req, res, () => {
    nextCalled = true;
  });

  assert.equal(res.statusCode, 403);
  assert.equal(res.body.success, false);
  assert.equal(
    res.body.message,
    "This merchant account is not active."
  );
  assert.equal(nextCalled, false);
});

test("merchant middleware rejects users with disallowed roles", () => {
  const req = createRequest();
  const res = createResponse();
  let nextCalled = false;

  requireMerchantMembership(["OWNER", "SUPERVISOR"])(
    req,
    res,
    () => {
      nextCalled = true;
    }
  );

  assert.equal(res.statusCode, 403);
  assert.equal(nextCalled, false);
});

test("merchant middleware allows active members with permitted roles", () => {
  const req = createRequest();
  const res = createResponse();
  let nextCalled = false;

  requireMerchantMembership(["CASHIER"])(
    req,
    res,
    () => {
      nextCalled = true;
    }
  );

  assert.equal(nextCalled, true);
  assert.equal(req.merchant.id, "merchant-1");
  assert.equal(req.merchantMembership.role, "CASHIER");
});

test("merchant middleware rejects invalid role configuration", () => {
  assert.throws(
    () => requireMerchantMembership(["INVALID_ROLE"]),
    /Invalid merchant roles/
  );
});

test("merchant middleware rejects non-array role configuration", () => {
  assert.throws(
    () => requireMerchantMembership("CASHIER"),
    /allowedRoles must be an array/
  );
});