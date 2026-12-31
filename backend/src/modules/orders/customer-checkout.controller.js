import {
  createCustomerCheckout,
} from "./customer-checkout.service.js";

import {
  customerCheckoutSchema,
} from "./order.validation.js";

// Create customer checkout controller with an injectable service.
function createCustomerCheckoutControllerFactory({
  createCustomerCheckout: checkoutCustomer,
}) {
  async function createCustomerCheckoutController(req, res, next) {
    try {
      const validation = customerCheckoutSchema.safeParse(req.body);

      if (!validation.success) {
        return res.status(400).json({
          success: false,
          message: "The checkout request is invalid.",
          errors: validation.error.issues.map((issue) => ({
            field: issue.path.join("."),
            message: issue.message,
          })),
        });
      }

      const requestMetadata = {
        ipAddress: req.ip || null,
        userAgent: req.get("user-agent") || null,
      };

      const checkout = await checkoutCustomer(
        req.user.id,
        validation.data.items,
        requestMetadata
      );

      return res.status(201).json({
        success: true,
        message: "Your orders have been created successfully.",
        data: checkout,
      });
    } catch (error) {
      next(error);
    }
  }

  return {
    createCustomerCheckoutController,
  };
}

const {
  createCustomerCheckoutController,
} = createCustomerCheckoutControllerFactory({
  createCustomerCheckout,
});

export {
  createCustomerCheckoutControllerFactory,
  createCustomerCheckoutController,
};