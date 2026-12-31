import {
  getCustomerOrders,
  getCustomerOrder,
} from "./customer-order.service.js";

import {
  orderIdSchema,
} from "./order.validation.js";

// Create customer order controllers with injectable service dependencies.
function createCustomerOrderController({
  getCustomerOrders: retrieveCustomerOrders,
  getCustomerOrder: retrieveCustomerOrder,
}) {
  // Retrieve orders belonging to the authenticated customer.
  async function listCustomerOrdersController(req, res, next) {
    try {
      const orders = await retrieveCustomerOrders(req.user.id);

      return res.status(200).json({
        success: true,
        data: {
          orders,
          count: orders.length,
        },
      });
    } catch (error) {
      next(error);
    }
  }

  // Retrieve one order belonging to the authenticated customer.
  async function getCustomerOrderController(req, res, next) {
    try {
      const validation = orderIdSchema.safeParse(req.params.orderId);

      if (!validation.success) {
        return res.status(400).json({
          success: false,
          message: "A valid order identifier is required.",
        });
      }

      const order = await retrieveCustomerOrder(
        req.user.id,
        validation.data
      );

      return res.status(200).json({
        success: true,
        data: {
          order,
        },
      });
    } catch (error) {
      next(error);
    }
  }

  return {
    listCustomerOrdersController,
    getCustomerOrderController,
  };
}

const {
  listCustomerOrdersController,
  getCustomerOrderController,
} = createCustomerOrderController({
  getCustomerOrders,
  getCustomerOrder,
});

export {
  createCustomerOrderController,
  listCustomerOrdersController,
  getCustomerOrderController,
};