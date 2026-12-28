import { randomUUID } from "node:crypto";

import { prisma } from "../../config/prisma.js";

// Create an application error understood by the global error handler.
function createServiceError(message, statusCode) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

// Generate a readable, unique merchant URL identifier.
function generateMerchantSlug(businessName) {
  const baseSlug = businessName
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60) || "merchant";

  const uniqueSuffix = randomUUID().slice(0, 8);

  return `${baseSlug}-${uniqueSuffix}`;
}

// Submit a merchant application and create its owner membership.
async function createMerchantApplication(
  userId,
  applicationData,
  requestMetadata = {}
) {
  const slug = generateMerchantSlug(applicationData.businessName);

  return prisma.$transaction(async (transaction) => {
    const merchant = await transaction.merchant.create({
      data: {
        businessName: applicationData.businessName,
        legalName: applicationData.legalName || null,
        slug,
        email: applicationData.email || null,
        phoneNumber: applicationData.phoneNumber || null,
        address: applicationData.address || null,
        status: "PENDING",
      },
      select: {
        id: true,
        businessName: true,
        legalName: true,
        slug: true,
        email: true,
        phoneNumber: true,
        address: true,
        status: true,
        createdAt: true,
      },
    });

    const membership = await transaction.merchantMembership.create({
      data: {
        userId,
        merchantId: merchant.id,
        role: "OWNER",
        status: "ACTIVE",
      },
      select: {
        id: true,
        role: true,
        status: true,
        createdAt: true,
      },
    });

    await transaction.auditLog.create({
      data: {
        merchantId: merchant.id,
        actorId: userId,
        action: "MERCHANT_APPLICATION_SUBMITTED",
        entityType: "MERCHANT",
        entityId: merchant.id,
        metadata: {
          businessName: merchant.businessName,
          initialStatus: merchant.status,
        },
        ipAddress: requestMetadata.ipAddress || null,
        userAgent: requestMetadata.userAgent || null,
      },
    });

    return {
      merchant,
      membership,
    };
  });
}

// Retrieve all merchant memberships belonging to one user.
async function getUserMerchants(userId) {
  return prisma.merchantMembership.findMany({
    where: {
      userId,
    },
    orderBy: {
      createdAt: "desc",
    },
    select: {
      id: true,
      role: true,
      status: true,
      createdAt: true,
      merchant: {
        select: {
          id: true,
          businessName: true,
          legalName: true,
          slug: true,
          email: true,
          phoneNumber: true,
          address: true,
          status: true,
          createdAt: true,
        },
      },
    },
  });
}

// Retrieve pending merchant applications for platform administrators.
async function getPendingMerchantApplications() {
  return prisma.merchant.findMany({
    where: {
      status: "PENDING",
    },
    orderBy: {
      createdAt: "asc",
    },
    select: {
      id: true,
      businessName: true,
      legalName: true,
      slug: true,
      email: true,
      phoneNumber: true,
      address: true,
      status: true,
      createdAt: true,
      memberships: {
        where: {
          role: "OWNER",
        },
        select: {
          id: true,
          user: {
            select: {
              id: true,
              fullName: true,
              email: true,
              phoneNumber: true,
            },
          },
        },
      },
    },
  });
}

// Approve or reject a pending merchant application.
async function reviewMerchantApplication(
  merchantId,
  administratorId,
  decision,
  requestMetadata = {}
) {
  const allowedDecisions = {
    APPROVE: {
      status: "ACTIVE",
      action: "MERCHANT_APPLICATION_APPROVED",
    },
    REJECT: {
      status: "REJECTED",
      action: "MERCHANT_APPLICATION_REJECTED",
    },
  };

  const selectedDecision = allowedDecisions[decision];

  if (!selectedDecision) {
    throw createServiceError("Invalid merchant application decision.", 400);
  }

  return prisma.$transaction(async (transaction) => {
    const existingMerchant = await transaction.merchant.findUnique({
      where: {
        id: merchantId,
      },
      select: {
        id: true,
        businessName: true,
        status: true,
      },
    });

    if (!existingMerchant) {
      throw createServiceError("Merchant application was not found.", 404);
    }

    // Only one administrator can successfully process a pending application.
    const updateResult = await transaction.merchant.updateMany({
      where: {
        id: merchantId,
        status: "PENDING",
      },
      data: {
        status: selectedDecision.status,
      },
    });

    if (updateResult.count !== 1) {
      throw createServiceError(
        "This merchant application has already been processed.",
        409
      );
    }

    const merchant = await transaction.merchant.findUnique({
      where: {
        id: merchantId,
      },
      select: {
        id: true,
        businessName: true,
        legalName: true,
        slug: true,
        email: true,
        phoneNumber: true,
        address: true,
        status: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    await transaction.auditLog.create({
      data: {
        merchantId,
        actorId: administratorId,
        action: selectedDecision.action,
        entityType: "MERCHANT",
        entityId: merchantId,
        metadata: {
          previousStatus: existingMerchant.status,
          newStatus: selectedDecision.status,
          ...(decision === "REJECT" ? { reason: requestMetadata.reason } : {}),
        },
        ipAddress: requestMetadata.ipAddress || null,
        userAgent: requestMetadata.userAgent || null,
      },
    });

    return merchant;
  });
}

export {
  createMerchantApplication,
  getUserMerchants,
  getPendingMerchantApplications,
  reviewMerchantApplication,
};