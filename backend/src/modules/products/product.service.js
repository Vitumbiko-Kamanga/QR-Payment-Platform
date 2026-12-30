import { prisma } from "../../config/prisma.js";

function createServiceError(message, statusCode) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

function handleDatabaseError(error) {
  if (error?.code === "P2002") {
    return createServiceError(
      "This SKU is already being used by another product in this merchant account.",
      409
    );
  }

  return error;
}

const productSelect = {
  id: true,
  merchantId: true,
  name: true,
  description: true,
  sku: true,
  price: true,
  stock: true,
  status: true,
  createdAt: true,
  updatedAt: true,
};

const customerCatalogueSelect = {
  id: true,
  merchantId: true,
  name: true,
  description: true,
  sku: true,
  price: true,
  stock: true,
  status: true,
  createdAt: true,
  updatedAt: true,
  merchant: {
    select: {
      id: true,
      businessName: true,
      slug: true,
    },
  },
};

// Build the visibility rules for the customer-facing catalogue.
function buildCustomerCatalogueWhere() {
  return {
    status: "ACTIVE",
    merchant: {
      status: "ACTIVE",
    },
    OR: [
      {
        stock: null,
      },
      {
        stock: {
          gt: 0,
        },
      },
    ],
  };
}

// Retrieve products available to authenticated customers.
async function getCustomerCatalogue() {
  return prisma.product.findMany({
    where: buildCustomerCatalogueWhere(),
    orderBy: [
      {
        merchant: {
          businessName: "asc",
        },
      },
      {
        name: "asc",
      },
    ],
    select: customerCatalogueSelect,
  });
}

// Retrieve products belonging to one merchant.
async function getMerchantProducts(merchantId, includeArchived = false) {
  return prisma.product.findMany({
    where: {
      merchantId,
      ...(includeArchived
        ? {}
        : {
            status: {
              not: "ARCHIVED",
            },
          }),
    },
    orderBy: {
      name: "asc",
    },
    select: productSelect,
  });
}

// Create a product and record the action in the audit log.
async function createProduct(
  merchantId,
  actorId,
  productData,
  requestMetadata = {}
) {
  try {
    return await prisma.$transaction(async (transaction) => {
      const product = await transaction.product.create({
        data: {
          merchantId,
          name: productData.name,
          description: productData.description || null,
          sku: productData.sku || null,
          price: productData.price,
          stock: productData.stock ?? null,
        },
        select: productSelect,
      });

      await transaction.auditLog.create({
        data: {
          merchantId,
          actorId,
          action: "PRODUCT_CREATED",
          entityType: "PRODUCT",
          entityId: product.id,
          metadata: {
            name: product.name,
            sku: product.sku,
            price: product.price.toString(),
          },
          ipAddress: requestMetadata.ipAddress || null,
          userAgent: requestMetadata.userAgent || null,
        },
      });

      return product;
    });
  } catch (error) {
    throw handleDatabaseError(error);
  }
}

// Update a product belonging to the selected merchant.
async function updateProduct(
  merchantId,
  productId,
  actorId,
  productData,
  requestMetadata = {}
) {
  try {
    return await prisma.$transaction(async (transaction) => {
      const existingProduct = await transaction.product.findFirst({
        where: {
          id: productId,
          merchantId,
        },
        select: {
          id: true,
          status: true,
        },
      });

      if (!existingProduct) {
        throw createServiceError("Product was not found.", 404);
      }

      if (existingProduct.status === "ARCHIVED") {
        throw createServiceError(
          "Archived products cannot be edited.",
          409
        );
      }

      const product = await transaction.product.update({
        where: {
          id_merchantId: {
            id: productId,
            merchantId,
          },
        },
        data: productData,
        select: productSelect,
      });

      await transaction.auditLog.create({
        data: {
          merchantId,
          actorId,
          action: "PRODUCT_UPDATED",
          entityType: "PRODUCT",
          entityId: product.id,
          metadata: {
            updatedFields: Object.keys(productData),
          },
          ipAddress: requestMetadata.ipAddress || null,
          userAgent: requestMetadata.userAgent || null,
        },
      });

      return product;
    });
  } catch (error) {
    throw handleDatabaseError(error);
  }
}

// Archive a product without deleting historical order references.
async function archiveProduct(
  merchantId,
  productId,
  actorId,
  requestMetadata = {}
) {
  return prisma.$transaction(async (transaction) => {
    const existingProduct = await transaction.product.findFirst({
      where: {
        id: productId,
        merchantId,
      },
      select: {
        id: true,
        name: true,
        status: true,
      },
    });

    if (!existingProduct) {
      throw createServiceError("Product was not found.", 404);
    }

    if (existingProduct.status === "ARCHIVED") {
      throw createServiceError(
        "This product has already been archived.",
        409
      );
    }

    const product = await transaction.product.update({
      where: {
        id_merchantId: {
          id: productId,
          merchantId,
        },
      },
      data: {
        status: "ARCHIVED",
      },
      select: productSelect,
    });

    await transaction.auditLog.create({
      data: {
        merchantId,
        actorId,
        action: "PRODUCT_ARCHIVED",
        entityType: "PRODUCT",
        entityId: product.id,
        metadata: {
          name: existingProduct.name,
          previousStatus: existingProduct.status,
          newStatus: "ARCHIVED",
        },
        ipAddress: requestMetadata.ipAddress || null,
        userAgent: requestMetadata.userAgent || null,
      },
    });

    return product;
  });
}

export {
  getCustomerCatalogue,
  buildCustomerCatalogueWhere,
  getMerchantProducts,
  createProduct,
  updateProduct,
  archiveProduct,
};