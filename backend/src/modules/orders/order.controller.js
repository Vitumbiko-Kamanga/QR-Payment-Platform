import {
  getMerchantOrders,
  getMerchantOrder,
  updateOrderFulfilment,
} from "./order.service.js";

import {
  merchantIdSchema,
  orderIdSchema,
  listMerchantOrdersSchema,
  updateFulfilmentSchema,
} from "./order.validation.js";

function sendValidationError(res, message, issues) {
  return res.status(400).json({
    success: false,
    message,
    errors: issues.map((issue) => ({
      field: issue.path.join("."),
      message: issue.message,
    })),
  });
}

function getRequestMetadata(req) {
  return {
    ipAddress: req.ip,
    userAgent: req.get("user-agent"),
  };
}

// Retrieve orders belonging to the authenticated merchant.
async function listMerchantOrdersController(req, res, next) {
  try {
    const merchantValidation = merchantIdSchema.safeParse(
      req.params.merchantId
    );

    if (!merchantValidation.success) {
      return res.status(400).json({
        success: false,
        message: "A valid merchant identifier is required.",
      });
    }

    const validation = listMerchantOrdersSchema.safeParse(req.query);

    if (!validation.success) {
      return sendValidationError(
        res,
        "Please provide valid order filters.",
        validation.error.issues
      );
    }

    const result = await getMerchantOrders(
      req.merchant.id,
      validation.data
    );

    return res.status(200).json({
      success: true,
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

// Retrieve one order belonging to the authenticated merchant.
async function getMerchantOrderController(req, res, next) {
  try {
    const merchantValidation = merchantIdSchema.safeParse(
      req.params.merchantId
    );

    if (!merchantValidation.success) {
      return res.status(400).json({
        success: false,
        message: "A valid merchant identifier is required.",
      });
    }

    const orderValidation = orderIdSchema.safeParse(
      req.params.orderId
    );

    if (!orderValidation.success) {
      return res.status(400).json({
        success: false,
        message: "A valid order identifier is required.",
      });
    }

    const order = await getMerchantOrder(
      req.merchant.id,
      orderValidation.data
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

// Update the fulfilment status of a merchant order.
async function updateMerchantOrderFulfilmentController(
  req,
  res,
  next
) {
  try {
    const merchantValidation = merchantIdSchema.safeParse(
      req.params.merchantId
    );

    if (!merchantValidation.success) {
      return res.status(400).json({
        success: false,
        message: "A valid merchant identifier is required.",
      });
    }

    const orderValidation = orderIdSchema.safeParse(
      req.params.orderId
    );

    if (!orderValidation.success) {
      return res.status(400).json({
        success: false,
        message: "A valid order identifier is required.",
      });
    }

    const validation = updateFulfilmentSchema.safeParse(req.body);

    if (!validation.success) {
      return sendValidationError(
        res,
        "Please provide a valid fulfilment status.",
        validation.error.issues
      );
    }

    const order = await updateOrderFulfilment(
      req.merchant.id,
      orderValidation.data,
      req.user.id,
      validation.data.fulfilmentStatus,
      getRequestMetadata(req)
    );

    return res.status(200).json({
      success: true,
      message: "Order fulfilment status updated successfully.",
      data: {
        order,
      },
    });
  } catch (error) {
    next(error);
  }
}

export {
  listMerchantOrdersController,
  getMerchantOrderController,
  updateMerchantOrderFulfilmentController,
};