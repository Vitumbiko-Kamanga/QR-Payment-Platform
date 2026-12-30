import { prisma } from "../../config/prisma.js";

function createServiceError(message, statusCode) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

const TERMINAL_ORDER_STATUSES = [
  "CANCELLED",
  "EXPIRED",
  "PARTIALLY_REFUNDED",
  "REFUNDED",
];

const FULFILMENT_TRANSITIONS = {
  NOT_STARTED: "PREPARING",
  PREPARING: "READY",
  READY: "COMPLETED",
};

// Only expose information required by merchant order management.
// Sensitive payment references and internal processing keys are excluded.
const orderSelect = {
  id: true,
  merchantId: true,
  orderNumber: true,
  createdById: true,
  customerId: true,
  source: true,
  status: true,
  fulfilmentStatus: true,
  currency: true,
  subtotal: true,
  discount: true,
  total: true,
  createdAt: true,
  updatedAt: true,

  customer: {
    select: {
      id: true,
      fullName: true,
      email: true,
      phoneNumber: true,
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
    orderBy: {
      createdAt: "asc",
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

// Validate fulfilment transitions independently of database operations.
function validateFulfilmentTransition(
  currentStatus,
  nextStatus,
  orderStatus
) {
  if (TERMINAL_ORDER_STATUSES.includes(orderStatus)) {
    throw createServiceError(
      "Fulfilment cannot be updated for a cancelled, expired, partially refunded, or refunded order.",
      409
    );
  }

  const expectedNextStatus =
    FULFILMENT_TRANSITIONS[currentStatus];

  if (!expectedNextStatus) {
    throw createServiceError(
      "This order has already completed fulfilment.",
      409
    );
  }

  if (nextStatus !== expectedNextStatus) {
    throw createServiceError(
      `Invalid fulfilment transition. The next status must be ${expectedNextStatus}.`,
      409
    );
  }

  return true;
}

// Retrieve paginated orders belonging to one merchant.
async function getMerchantOrders(merchantId, options = {}) {
  const {
    status,
    fulfilmentStatus,
    search,
    page = 1,
    limit = 20,
  } = options;

  const where = {
    merchantId,

    ...(status ? { status } : {}),

    ...(fulfilmentStatus ? { fulfilmentStatus } : {}),

    ...(search
      ? {
          OR: [
            {
              orderNumber: {
                contains: search,
                mode: "insensitive",
              },
            },
            {
              items: {
                some: {
                  OR: [
                    {
                      productName: {
                        contains: search,
                        mode: "insensitive",
                      },
                    },
                    {
                      sku: {
                        contains: search,
                        mode: "insensitive",
                      },
                    },
                  ],
                },
              },
            },
            {
              customer: {
                is: {
                  fullName: {
                    contains: search,
                    mode: "insensitive",
                  },
                },
              },
            },
            {
              customer: {
                is: {
                  email: {
                    contains: search,
                    mode: "insensitive",
                  },
                },
              },
            },
            {
              customer: {
                is: {
                  phoneNumber: {
                    contains: search,
                    mode: "insensitive",
                  },
                },
              },
            },
          ],
        }
      : {}),
  };

  const skip = (page - 1) * limit;

  const [orders, total] = await prisma.$transaction([
    prisma.order.findMany({
      where,
      select: orderSelect,
      orderBy: {
        createdAt: "desc",
      },
      skip,
      take: limit,
    }),

    prisma.order.count({
      where,
    }),
  ]);

  return {
    orders,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
      hasNextPage: page * limit < total,
      hasPreviousPage: page > 1,
    },
  };
}

// Retrieve one order belonging to the selected merchant.
async function getMerchantOrder(merchantId, orderId) {
  const order = await prisma.order.findFirst({
    where: {
      id: orderId,
      merchantId,
    },
    select: orderSelect,
  });

  if (!order) {
    throw createServiceError("Order was not found.", 404);
  }

  return order;
}

// Update order fulfilment and record the action atomically.
async function updateOrderFulfilment(
  merchantId,
  orderId,
  actorId,
  nextStatus,
  requestMetadata = {}
) {
  try {
    return await prisma.$transaction(async (transaction) => {
      const existingOrder = await transaction.order.findFirst({
        where: {
          id: orderId,
          merchantId,
        },
        select: {
          id: true,
          orderNumber: true,
          status: true,
          fulfilmentStatus: true,
        },
      });

      if (!existingOrder) {
        throw createServiceError("Order was not found.", 404);
      }

      validateFulfilmentTransition(
        existingOrder.fulfilmentStatus,
        nextStatus,
        existingOrder.status
      );

      // Compare-and-set prevents concurrent updates from overwriting
      // a fulfilment change made by another merchant user.
      const updateResult = await transaction.order.updateMany({
        where: {
          id: orderId,
          merchantId,
          fulfilmentStatus: existingOrder.fulfilmentStatus,
          status: {
            notIn: TERMINAL_ORDER_STATUSES,
          },
        },
        data: {
          fulfilmentStatus: nextStatus,
        },
      });

      if (updateResult.count !== 1) {
        throw createServiceError(
          "The order changed while you were updating it. Please refresh and try again.",
          409
        );
      }

      const updatedOrder = await transaction.order.findFirst({
        where: {
          id: orderId,
          merchantId,
        },
        select: orderSelect,
      });

      await transaction.auditLog.create({
        data: {
          merchantId,
          actorId,
          action: "ORDER_FULFILMENT_UPDATED",
          entityType: "ORDER",
          entityId: orderId,
          metadata: {
            orderNumber: existingOrder.orderNumber,
            previousFulfilmentStatus:
              existingOrder.fulfilmentStatus,
            newFulfilmentStatus: nextStatus,
          },
          ipAddress: requestMetadata.ipAddress || null,
          userAgent: requestMetadata.userAgent || null,
        },
      });

      return updatedOrder;
    });
  } catch (error) {
    if (error?.code === "P2034") {
      throw createServiceError(
        "The order was modified by another operation. Please refresh and try again.",
        409
      );
    }

    throw error;
  }
}

export {
  getMerchantOrders,
  getMerchantOrder,
  updateOrderFulfilment,
  validateFulfilmentTransition,
};