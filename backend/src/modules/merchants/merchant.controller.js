import {
  createMerchantApplication,
  getUserMerchants,
} from "./merchant.service.js";

import {
  merchantApplicationSchema,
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

export {
  submitMerchantApplication,
  listUserMerchants,
};