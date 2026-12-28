const MERCHANT_ROLES = [
  "OWNER",
  "CASHIER",
  "SUPERVISOR",
  "ACCOUNTANT",
];

// Restrict routes to platform administrators.
function requirePlatformAdmin(req, res, next) {
  if (!req.user) {
    return res.status(401).json({
      success: false,
      message: "Authentication is required.",
    });
  }

  if (req.user.platformRole !== "PLATFORM_ADMIN") {
    return res.status(403).json({
      success: false,
      message: "Platform administrator access is required.",
    });
  }

  next();
}

// Restrict routes to users with an active membership
// in the merchant identified by the route parameter.
function requireMerchantMembership(allowedRoles = []) {
  if (!Array.isArray(allowedRoles)) {
    throw new TypeError("allowedRoles must be an array.");
  }

  const invalidRoles = allowedRoles.filter(
    (role) => !MERCHANT_ROLES.includes(role)
  );

  if (invalidRoles.length > 0) {
    throw new Error(
      `Invalid merchant roles: ${invalidRoles.join(", ")}`
    );
  }

  return function merchantMembershipMiddleware(req, res, next) {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: "Authentication is required.",
      });
    }

    const merchantId = req.params.merchantId;

    if (!merchantId || typeof merchantId !== "string") {
      return res.status(400).json({
        success: false,
        message: "A valid merchant identifier is required in the route.",
      });
    }

    const membership = (req.user.memberships || []).find(
      (item) => item.merchant.id === merchantId
    );

    if (!membership) {
      return res.status(403).json({
        success: false,
        message: "You do not have access to this merchant.",
      });
    }

    if (membership.status !== "ACTIVE") {
      return res.status(403).json({
        success: false,
        message: "Your merchant membership is not active.",
      });
    }

    if (membership.merchant.status !== "ACTIVE") {
      return res.status(403).json({
        success: false,
        message: "This merchant account is not active.",
      });
    }

    if (
      allowedRoles.length > 0 &&
      !allowedRoles.includes(membership.role)
    ) {
      return res.status(403).json({
        success: false,
        message: "You do not have permission to perform this action.",
      });
    }

    // Make verified merchant context available to controllers.
    req.merchant = membership.merchant;
    req.merchantMembership = membership;

    next();
  };
}

export {
  requirePlatformAdmin,
  requireMerchantMembership,
};