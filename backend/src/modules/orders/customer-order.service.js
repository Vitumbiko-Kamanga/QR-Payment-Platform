import { prisma } from "../../config/prisma.js";

function createServiceError(message, statusCode) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

// Every customer order query must be scoped to the authenticated customer.
function buildCustomerOrderWhere(customerId, orderId) {
  return {
    customerId,
    ...(orderId ? { id: orderId } : {}),
  };
}

const customerOrderSelect = {
  id: true,
  merchantId: true,
  orderNumber: true,
  source: true,
  status: true,
  fulfilmentStatus: true,
  currency: true,
  subtotal: true,
  discount: true,
  total: true,
  createdAt: true,
  updatedAt: true,
  merchant: {
    select: {
      id: true,
      businessName: true,
    },
  },
  items: {
    select: {
      id: true,
      productId: true,
      productName: true,
      sku: true,
      quantity: true,
      unitPrice: true,
      lineTotal: true,
    },
  },
  payments: {
    select: {
      id: true,
      provider: true,
      status: true,
      amount: true,
      currency: true,
      verifiedAt: true,
      paidAt: true,
      createdAt: true,
      updatedAt: true,
    },
    orderBy: {
      createdAt: "desc",
    },
  },
  receipt: {
    select: {
      id: true,
      receiptNumber: true,
      issuedAt: true,
    },
  },
};

// Retrieve only orders belonging to the authenticated customer.
async function getCustomerOrders(customerId) {
  return prisma.order.findMany({
    where: buildCustomerOrderWhere(customerId),
    orderBy: {
      createdAt: "desc",
    },
    select: customerOrderSelect,
  });
}

// Retrieve one order only when it belongs to the authenticated customer.
async function getCustomerOrder(customerId, orderId) {
  const order = await prisma.order.findFirst({
    where: buildCustomerOrderWhere(customerId, orderId),
    select: customerOrderSelect,
  });

  if (!order) {
    throw createServiceError("Order was not found.", 404);
  }

  return order;
}

export {
  buildCustomerOrderWhere,
  getCustomerOrders,
  getCustomerOrder,
};