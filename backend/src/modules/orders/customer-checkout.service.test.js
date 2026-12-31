import test from "node:test";
import assert from "node:assert/strict";

import {
  CHECKOUT_EXPIRY_MINUTES,
  createCustomerCheckoutService,
  generateOrderNumber,
  groupItemsByMerchant,
  toMinorUnits,
  fromMinorUnits,
} from "./customer-checkout.service.js";

const CUSTOMER_ID = "customer-123";

const FIXED_NOW = new Date("2026-12-31T10:00:00.000Z");

function createProduct({
  id = "product-1",
  merchantId = "merchant-1",
  name = "Test Product",
  price = "1000.00",
  stock = 10,
  status = "ACTIVE",
  merchantStatus = "ACTIVE",
} = {}) {
  return {
    id,
    merchantId,
    name,
    sku: `SKU-${id}`,
    price,
    stock,
    status,
    merchant: {
      id: merchantId,
      businessName: `Merchant ${merchantId}`,
      status: merchantStatus,
    },
  };
}

function createMockDatabase({
  products = [createProduct()],
  stockReservationCount = 1,
  transactionError = null,
} = {}) {
  const calls = {
    productFindMany: [],
    stockReservations: [],
    orders: [],
    auditLogs: [],
    transactionOptions: null,
  };

  const transaction = {
    product: {
      async findMany(args) {
        calls.productFindMany.push(args);
        return products;
      },

      async updateMany(args) {
        calls.stockReservations.push(args);

        return {
          count:
            typeof stockReservationCount === "function"
              ? stockReservationCount(args)
              : stockReservationCount,
        };
      },
    },

    order: {
      async create(args) {
        calls.orders.push(args);

        return {
          id: `order-${calls.orders.length}`,
          merchantId: args.data.merchantId,
          orderNumber: args.data.orderNumber,
          source: args.data.source,
          status: args.data.status,
          fulfilmentStatus: args.data.fulfilmentStatus,
          currency: args.data.currency,
          subtotal: args.data.subtotal,
          discount: args.data.discount,
          total: args.data.total,
          checkoutExpiresAt: args.data.checkoutExpiresAt,
          createdAt: FIXED_NOW,
          merchant: {
            id: args.data.merchantId,
            businessName: "Test Merchant",
          },
          items: args.data.items.create.map((item, index) => ({
            id: `item-${index + 1}`,
            ...item,
          })),
        };
      },
    },

    auditLog: {
      async create(args) {
        calls.auditLogs.push(args);
        return args.data;
      },
    },
  };

  const database = {
    async $transaction(callback, options) {
      calls.transactionOptions = options;

      if (transactionError) {
        throw transactionError;
      }

      return callback(transaction);
    },
  };

  return { database, calls };
}

test("checkout creates one order for a single merchant", async () => {
  const { database, calls } = createMockDatabase();

  const service = createCustomerCheckoutService({
    database,
    now: () => FIXED_NOW,
  });

  const result = await service.createCustomerCheckout(CUSTOMER_ID, [
    {
      productId: "product-1",
      quantity: 2,
    },
  ]);

  assert.equal(result.count, 1);
  assert.equal(result.orders.length, 1);
  assert.equal(result.orders[0].status, "PENDING_PAYMENT");
  assert.equal(result.orders[0].source, "CUSTOMER");
  assert.equal(result.orders[0].total, "2000.00");

  assert.equal(calls.orders.length, 1);
  assert.equal(calls.auditLogs.length, 1);
  assert.equal(calls.stockReservations.length, 1);
});

test("checkout creates separate orders for different merchants", async () => {
  const products = [
    createProduct({
      id: "product-1",
      merchantId: "merchant-1",
      price: "100.00",
    }),
    createProduct({
      id: "product-2",
      merchantId: "merchant-2",
      price: "250.00",
    }),
  ];

  const { database, calls } = createMockDatabase({ products });

  const service = createCustomerCheckoutService({
    database,
    now: () => FIXED_NOW,
  });

  const result = await service.createCustomerCheckout(CUSTOMER_ID, [
    { productId: "product-1", quantity: 2 },
    { productId: "product-2", quantity: 3 },
  ]);

  assert.equal(result.count, 2);
  assert.equal(calls.orders.length, 2);
  assert.equal(calls.auditLogs.length, 2);

  assert.equal(calls.orders[0].data.merchantId, "merchant-1");
  assert.equal(calls.orders[1].data.merchantId, "merchant-2");

  assert.equal(calls.orders[0].data.total, "200.00");
  assert.equal(calls.orders[1].data.total, "750.00");
});

test("checkout calculates totals using accurate minor-unit arithmetic", async () => {
  const products = [
    createProduct({
      id: "product-1",
      price: "12.35",
    }),
    createProduct({
      id: "product-2",
      price: "7.20",
    }),
  ];

  const { database, calls } = createMockDatabase({ products });

  const service = createCustomerCheckoutService({
    database,
    now: () => FIXED_NOW,
  });

  const result = await service.createCustomerCheckout(CUSTOMER_ID, [
    { productId: "product-1", quantity: 3 },
    { productId: "product-2", quantity: 2 },
  ]);

  assert.equal(result.orders[0].total, "51.45");

  const items = calls.orders[0].data.items.create;

  assert.equal(items[0].lineTotal, "37.05");
  assert.equal(items[1].lineTotal, "14.40");
});

test("checkout uses backend product prices instead of client prices", async () => {
  const { database, calls } = createMockDatabase({
    products: [
      createProduct({
        price: "1250.00",
      }),
    ],
  });

  const service = createCustomerCheckoutService({
    database,
    now: () => FIXED_NOW,
  });

  const result = await service.createCustomerCheckout(CUSTOMER_ID, [
    {
      productId: "product-1",
      quantity: 2,
      price: 1,
      total: 2,
    },
  ]);

  assert.equal(result.orders[0].total, "2500.00");
  assert.equal(
    calls.orders[0].data.items.create[0].unitPrice,
    "1250.00"
  );
});

test("checkout reserves finite stock atomically", async () => {
  const { database, calls } = createMockDatabase({
    products: [
      createProduct({
        stock: 8,
      }),
    ],
  });

  const service = createCustomerCheckoutService({
    database,
    now: () => FIXED_NOW,
  });

  await service.createCustomerCheckout(CUSTOMER_ID, [
    {
      productId: "product-1",
      quantity: 3,
    },
  ]);

  assert.deepEqual(calls.stockReservations[0].where, {
    id: "product-1",
    merchantId: "merchant-1",
    status: "ACTIVE",
    stock: {
      gte: 3,
    },
  });

  assert.deepEqual(calls.stockReservations[0].data, {
    stock: {
      decrement: 3,
    },
  });
});

test("checkout does not reserve stock for unlimited-stock products", async () => {
  const { database, calls } = createMockDatabase({
    products: [
      createProduct({
        stock: null,
      }),
    ],
  });

  const service = createCustomerCheckoutService({
    database,
    now: () => FIXED_NOW,
  });

  await service.createCustomerCheckout(CUSTOMER_ID, [
    {
      productId: "product-1",
      quantity: 2,
    },
  ]);

  assert.equal(calls.stockReservations.length, 0);
  assert.equal(calls.orders.length, 1);
});

test("checkout rejects products that are no longer available", async () => {
  const { database } = createMockDatabase({
    products: [],
  });

  const service = createCustomerCheckoutService({ database });

  await assert.rejects(
    service.createCustomerCheckout(CUSTOMER_ID, [
      {
        productId: "missing-product",
        quantity: 1,
      },
    ]),
    {
      statusCode: 409,
    }
  );
});

test("checkout rejects inactive products", async () => {
  const { database } = createMockDatabase({
    products: [
      createProduct({
        status: "INACTIVE",
      }),
    ],
  });

  const service = createCustomerCheckoutService({ database });

  await assert.rejects(
    service.createCustomerCheckout(CUSTOMER_ID, [
      {
        productId: "product-1",
        quantity: 1,
      },
    ]),
    {
      statusCode: 409,
    }
  );
});

test("checkout rejects products from inactive merchants", async () => {
  const { database } = createMockDatabase({
    products: [
      createProduct({
        merchantStatus: "SUSPENDED",
      }),
    ],
  });

  const service = createCustomerCheckoutService({ database });

  await assert.rejects(
    service.createCustomerCheckout(CUSTOMER_ID, [
      {
        productId: "product-1",
        quantity: 1,
      },
    ]),
    {
      statusCode: 409,
    }
  );
});

test("checkout rejects insufficient available stock", async () => {
  const { database } = createMockDatabase({
    products: [
      createProduct({
        stock: 2,
      }),
    ],
  });

  const service = createCustomerCheckoutService({ database });

  await assert.rejects(
    service.createCustomerCheckout(CUSTOMER_ID, [
      {
        productId: "product-1",
        quantity: 3,
      },
    ]),
    {
      statusCode: 409,
    }
  );
});

test("checkout rejects stock reservation conflicts", async () => {
  const { database, calls } = createMockDatabase({
    products: [
      createProduct({
        stock: 5,
      }),
    ],
    stockReservationCount: 0,
  });

  const service = createCustomerCheckoutService({ database });

  await assert.rejects(
    service.createCustomerCheckout(CUSTOMER_ID, [
      {
        productId: "product-1",
        quantity: 2,
      },
    ]),
    {
      statusCode: 409,
    }
  );

  assert.equal(calls.orders.length, 0);
});

test("checkout rejects an empty cart", async () => {
  const { database, calls } = createMockDatabase();
  const service = createCustomerCheckoutService({ database });

  await assert.rejects(
    service.createCustomerCheckout(CUSTOMER_ID, []),
    {
      statusCode: 400,
    }
  );

  assert.equal(calls.orders.length, 0);
});

test("checkout requires an authenticated customer", async () => {
  const { database, calls } = createMockDatabase();
  const service = createCustomerCheckoutService({ database });

  await assert.rejects(
    service.createCustomerCheckout(null, [
      {
        productId: "product-1",
        quantity: 1,
      },
    ]),
    {
      statusCode: 401,
    }
  );

  assert.equal(calls.orders.length, 0);
});

test("checkout sets the configured 15-minute expiry", async () => {
  const { database } = createMockDatabase();

  const service = createCustomerCheckoutService({
    database,
    now: () => FIXED_NOW,
  });

  const result = await service.createCustomerCheckout(CUSTOMER_ID, [
    {
      productId: "product-1",
      quantity: 1,
    },
  ]);

  const expectedExpiry = new Date(
    FIXED_NOW.getTime() + 15 * 60 * 1000
  );

  assert.equal(CHECKOUT_EXPIRY_MINUTES, 15);
  assert.equal(
    result.checkoutExpiresAt.toISOString(),
    expectedExpiry.toISOString()
  );
});

test("checkout uses serializable transaction isolation", async () => {
  const { database, calls } = createMockDatabase();

  const service = createCustomerCheckoutService({
    database,
    now: () => FIXED_NOW,
  });

  await service.createCustomerCheckout(CUSTOMER_ID, [
    {
      productId: "product-1",
      quantity: 1,
    },
  ]);

  assert.deepEqual(calls.transactionOptions, {
      isolationLevel: "Serializable",
      maxWait: 10000,
      timeout: 20000,
    });
});

test("checkout records customer order creation in the audit log", async () => {
  const { database, calls } = createMockDatabase();

  const service = createCustomerCheckoutService({
    database,
    now: () => FIXED_NOW,
  });

  await service.createCustomerCheckout(
    CUSTOMER_ID,
    [
      {
        productId: "product-1",
        quantity: 2,
      },
    ],
    {
      ipAddress: "127.0.0.1",
      userAgent: "Checkout test",
    }
  );

  assert.equal(calls.auditLogs.length, 1);

  assert.equal(
    calls.auditLogs[0].data.action,
    "CUSTOMER_ORDER_CREATED"
  );

  assert.equal(
    calls.auditLogs[0].data.actorId,
    CUSTOMER_ID
  );

  assert.equal(
    calls.auditLogs[0].data.ipAddress,
    "127.0.0.1"
  );
});

test("checkout converts Prisma serialization conflicts into HTTP 409", async () => {
  const { database } = createMockDatabase({
    transactionError: {
      code: "P2034",
      message: "Transaction conflict",
    },
  });

  const service = createCustomerCheckoutService({ database });

  await assert.rejects(
    service.createCustomerCheckout(CUSTOMER_ID, [
      {
        productId: "product-1",
        quantity: 1,
      },
    ]),
    {
      statusCode: 409,
    }
  );
});

test("checkout preserves unexpected database errors", async () => {
  const databaseError = new Error("Unexpected database failure");

  const { database } = createMockDatabase({
    transactionError: databaseError,
  });

  const service = createCustomerCheckoutService({ database });

  await assert.rejects(
    service.createCustomerCheckout(CUSTOMER_ID, [
      {
        productId: "product-1",
        quantity: 1,
      },
    ]),
    (error) => error === databaseError
  );
});

test("money conversion handles decimal amounts accurately", () => {
  assert.equal(toMinorUnits("12.35"), 1235n);
  assert.equal(toMinorUnits("100"), 10000n);
  assert.equal(toMinorUnits("0.05"), 5n);

  assert.equal(fromMinorUnits(1235n), "12.35");
  assert.equal(fromMinorUnits(10000n), "100.00");
  assert.equal(fromMinorUnits(5n), "0.05");
});

test("money conversion rejects invalid decimal amounts", () => {
  assert.throws(
    () => toMinorUnits("12.345"),
    {
      statusCode: 400,
    }
  );

  assert.throws(
    () => toMinorUnits("-10.00"),
    {
      statusCode: 400,
    }
  );
});

test("order numbers are unique-looking and follow the expected format", () => {
  const first = generateOrderNumber();
  const second = generateOrderNumber();

  assert.match(first, /^QR-[A-F0-9]{16}$/);
  assert.match(second, /^QR-[A-F0-9]{16}$/);
  assert.notEqual(first, second);
});

test("grouping creates separate merchant groups with correct subtotals", () => {
  const products = [
    createProduct({
      id: "product-1",
      merchantId: "merchant-1",
      price: "10.00",
    }),
    createProduct({
      id: "product-2",
      merchantId: "merchant-1",
      price: "5.00",
    }),
    createProduct({
      id: "product-3",
      merchantId: "merchant-2",
      price: "20.00",
    }),
  ];

  const groups = groupItemsByMerchant(products, [
    { productId: "product-1", quantity: 2 },
    { productId: "product-2", quantity: 3 },
    { productId: "product-3", quantity: 1 },
  ]);

  assert.equal(groups.length, 2);
  assert.equal(groups[0].subtotal, "35.00");
  assert.equal(groups[1].subtotal, "20.00");
});