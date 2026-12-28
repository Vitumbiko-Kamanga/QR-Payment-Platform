import { randomUUID } from "node:crypto";

import { prisma } from "../../config/prisma.js";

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

export {
  createMerchantApplication,
  getUserMerchants,
};