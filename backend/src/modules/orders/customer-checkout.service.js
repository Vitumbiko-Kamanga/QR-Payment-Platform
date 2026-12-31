import { randomUUID } from "node:crypto";

import { prisma } from "../../config/prisma.js";

const CHECKOUT_EXPIRY_MINUTES = 15;

function createServiceError(message, statusCode) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

function generateOrderNumber() {
  return `QR-${randomUUID().replaceAll("-", "").slice(0, 16).toUpperCase()}`;
}

function toMinorUnits(value) {
  const amount = String(value);

  if (!/^\d+(\.\d{1,2})?$/.test(amount)) {
    throw createServiceError("A product has an invalid price.", 400);
  }

  const [whole, fraction = ""] = amount.split(".");

  return (
    BigInt(whole) * 100n +
    BigInt(fraction.padEnd(2, "0"))
  );
}

function fromMinorUnits(value) {
  const whole = value / 100n;
  const fraction = String(value % 100n).padStart(2, "0");

  return `${whole}.${fraction}`;
}

function groupItemsByMerchant(products, requestedItems) {
  const productMap = new Map(
    products.map((product) => [product.id, product])
  );

  const merchantGroups = new Map();

  for (const item of requestedItems) {
    const product = productMap.get(item.productId);

    if (!product) {
      throw createServiceError(
        "One or more products are unavailable. Refresh the catalogue and try again.",
        409
      );
    }

    if (
      product.status !== "ACTIVE" ||
      product.merchant.status !== "ACTIVE"
    ) {
      throw createServiceError(
        `The product "${product.name}" is no longer available.`,
        409
      );
    }

    if (product.stock !== null && product.stock < item.quantity) {
      throw createServiceError(
        `There is insufficient stock for "${product.name}".`,
        409
      );
    }

    if (!merchantGroups.has(product.merchantId)) {
      merchantGroups.set(product.merchantId, {
        merchant: product.merchant,
        items: [],
        subtotalMinorUnits: 0n,
      });
    }

    const group = merchantGroups.get(product.merchantId);
    const unitPriceMinorUnits = toMinorUnits(product.price);
    const lineTotalMinorUnits =
      unitPriceMinorUnits * BigInt(item.quantity);

    group.items.push({
      product,
      quantity: item.quantity,
      unitPrice: fromMinorUnits(unitPriceMinorUnits),
      lineTotal: fromMinorUnits(lineTotalMinorUnits),
    });

    group.subtotalMinorUnits += lineTotalMinorUnits;
  }

  return [...merchantGroups.entries()].map(([merchantId, group]) => ({
    merchantId,
    ...group,
    subtotal: fromMinorUnits(group.subtotalMinorUnits),
  }));
}

async function reserveProductStock(
  transaction,
  merchantId,
  product,
  quantity
) {
  if (product.stock === null) {
    return;
  }

  const reservation = await transaction.product.updateMany({
    where: {
      id: product.id,
      merchantId,
      status: "ACTIVE",
      stock: {
        gte: quantity,
      },
    },
    data: {
      stock: {
        decrement: quantity,
      },
    },
  });

  if (reservation.count !== 1) {
    throw createServiceError(
      `The available stock for "${product.name}" has changed. Please review your cart.`,
      409
    );
  }
}

function createCustomerCheckoutService({
  database = prisma,
  now = () => new Date(),
} = {}) {
  async function createCustomerCheckout(
    customerId,
    requestedItems,
    requestMetadata = {}
  ) {
    if (!customerId) {
      throw createServiceError("Authentication is required.", 401);
    }

    if (!Array.isArray(requestedItems) || requestedItems.length === 0) {
      throw createServiceError("Your cart is empty.", 400);
    }

    try {
      return await database.$transaction(
        async (transaction) => {
          const productIds = requestedItems.map(
            (item) => item.productId
          );

          const products = await transaction.product.findMany({
            where: {
              id: {
                in: productIds,
              },
            },
            select: {
              id: true,
              merchantId: true,
              name: true,
              sku: true,
              price: true,
              stock: true,
              status: true,
              merchant: {
                select: {
                  id: true,
                  businessName: true,
                  status: true,
                },
              },
            },
          });

          const merchantGroups = groupItemsByMerchant(
            products,
            requestedItems
          );

          const checkoutExpiresAt = new Date(
            now().getTime() + CHECKOUT_EXPIRY_MINUTES * 60 * 1000
          );

          const createdOrders = [];

          for (const group of merchantGroups) {
            for (const item of group.items) {
              await reserveProductStock(
                transaction,
                group.merchantId,
                item.product,
                item.quantity
              );
            }

            const order = await transaction.order.create({
              data: {
                merchantId: group.merchantId,
                orderNumber: generateOrderNumber(),
                customerId,
                createdById: null,
                source: "CUSTOMER",
                status: "PENDING_PAYMENT",
                fulfilmentStatus: "NOT_STARTED",
                currency: "MWK",
                subtotal: group.subtotal,
                discount: "0.00",
                total: group.subtotal,
                checkoutExpiresAt,
                items: {
                  create: group.items.map((item) => ({
                    productName: item.product.name,
                    sku: item.product.sku,
                    quantity: item.quantity,
                    unitPrice: item.unitPrice,
                    lineTotal: item.lineTotal,
                    product: {
                      connect: {
                        id_merchantId: {
                          id: item.product.id,
                          merchantId: group.merchantId,
                        },
                      },
                    },
                  })),
                },
              },
              select: {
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
                checkoutExpiresAt: true,
                createdAt: true,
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
              },
            });

            await transaction.auditLog.create({
              data: {
                merchantId: group.merchantId,
                actorId: customerId,
                action: "CUSTOMER_ORDER_CREATED",
                entityType: "ORDER",
                entityId: order.id,
                metadata: {
                  orderNumber: order.orderNumber,
                  itemCount: group.items.length,
                  total: group.subtotal,
                  currency: "MWK",
                  checkoutExpiresAt: checkoutExpiresAt.toISOString(),
                },
                ipAddress: requestMetadata.ipAddress || null,
                userAgent: requestMetadata.userAgent || null,
              },
            });

            createdOrders.push(order);
          }

          return {
            orders: createdOrders,
            count: createdOrders.length,
            checkoutExpiresAt,
          };
        },
        {
          isolationLevel: "Serializable",
          maxWait: 10000,
          timeout: 20000,
        }
      );
    } catch (error) {
      if (error.statusCode) {
        throw error;
      }

      if (error.code === "P2034") {
        throw createServiceError(
          "Product availability changed during checkout. Please try again.",
          409
        );
      }

      throw error;
    }
  }

  return { createCustomerCheckout };
}

const { createCustomerCheckout } = createCustomerCheckoutService();

export {
  CHECKOUT_EXPIRY_MINUTES,
  createCustomerCheckout,
  createCustomerCheckoutService,
  generateOrderNumber,
  groupItemsByMerchant,
  toMinorUnits,
  fromMinorUnits,
};