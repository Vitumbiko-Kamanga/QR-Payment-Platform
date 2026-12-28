import {
  createMerchantApplication,
  getUserMerchants,
  getPendingMerchantApplications,
  reviewMerchantApplication,
} from "./merchant.service.js";

import {
  merchantApplicationSchema,
  merchantIdSchema,
  merchantRejectionSchema,
} from "./merchant.validation.js";

// Submit a merchant application.
async function submitMerchantApplication(req, res, next) {
  try {
    const validation = merchantApplicationSchema.safeParse(req.body);

    if (!validation.success) {
      return res.status(400).json({
        success: false,
        message: "Please correct the merchant application details.",
        errors: validation.error.issues.map((issue) => ({
          field: issue.path.join("."),
          message: issue.message,
        })),
      });
    }

    const application = await createMerchantApplication(
      req.user.id,
      validation.data,
      {
        ipAddress: req.ip,
        userAgent: req.get("user-agent"),
      }
    );

    return res.status(201).json({
      success: true,
      message:
        "Your merchant application has been submitted and is awaiting administrator approval.",
      data: application,
    });
  } catch (error) {
    next(error);
  }
}

// Retrieve merchant memberships belonging to the authenticated user.
async function listUserMerchants(req, res, next) {
  try {
    const memberships = await getUserMerchants(req.user.id);

    return res.status(200).json({
      success: true,
      data: {
        memberships,
      },
    });
  } catch (error) {
    next(error);
  }
}

// Retrieve pending merchant applications for platform administrators.
async function listPendingMerchantApplications(req, res, next) {
  try {
    const applications = await getPendingMerchantApplications();

    return res.status(200).json({
      success: true,
      data: {
        applications,
        count: applications.length,
      },
    });
  } catch (error) {
    next(error);
  }
}

// Validate and approve a pending merchant application.
async function approveMerchantApplication(req, res, next) {
  try {
    const idValidation = merchantIdSchema.safeParse(req.params.merchantId);

    if (!idValidation.success) {
      return res.status(400).json({
        success: false,
        message: "A valid merchant identifier is required.",
      });
    }

    const merchant = await reviewMerchantApplication(
      idValidation.data,
      req.user.id,
      "APPROVE",
      {
        ipAddress: req.ip,
        userAgent: req.get("user-agent"),
      }
    );

    return res.status(200).json({
      success: true,
      message: "Merchant application approved successfully.",
      data: {
        merchant,
      },
    });
  } catch (error) {
    next(error);
  }
}

// Validate and reject a pending merchant application.
async function rejectMerchantApplication(req, res, next) {
  try {
    const idValidation = merchantIdSchema.safeParse(req.params.merchantId);

    if (!idValidation.success) {
      return res.status(400).json({
        success: false,
        message: "A valid merchant identifier is required.",
      });
    }

    const validation = merchantRejectionSchema.safeParse(req.body);

    if (!validation.success) {
      return res.status(400).json({
        success: false,
        message: "Please provide a valid rejection reason.",
        errors: validation.error.issues.map((issue) => ({
          field: issue.path.join("."),
          message: issue.message,
        })),
      });
    }

    const merchant = await reviewMerchantApplication(
      idValidation.data,
      req.user.id,
      "REJECT",
      {
        reason: validation.data.reason,
        ipAddress: req.ip,
        userAgent: req.get("user-agent"),
      }
    );

    return res.status(200).json({
      success: true,
      message: "Merchant application rejected.",
      data: {
        merchant,
      },
    });
  } catch (error) {
    next(error);
  }
}

export {
  submitMerchantApplication,
  listUserMerchants,
  listPendingMerchantApplications,
  approveMerchantApplication,
  rejectMerchantApplication,
};