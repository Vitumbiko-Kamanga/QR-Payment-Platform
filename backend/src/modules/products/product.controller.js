import {
  getCustomerCatalogue,
  getMerchantProducts,
  createProduct,
  updateProduct,
  archiveProduct,
} from "./product.service.js";

import {
  createProductSchema,
  updateProductSchema,
  productIdSchema,
  merchantIdSchema,
} from "./product.validation.js";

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

// Retrieve the customer-facing catalogue.
async function listCustomerCatalogue(req, res, next) {
  try {
    const products = await getCustomerCatalogue();

    return res.status(200).json({
      success: true,
      data: {
        products,
        count: products.length,
      },
    });
  } catch (error) {
    next(error);
  }
}

// Retrieve products for the authenticated merchant.
async function listMerchantProducts(req, res, next) {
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

    const includeArchived = req.query.includeArchived === "true";

    const products = await getMerchantProducts(
      merchantValidation.data,
      includeArchived
    );

    return res.status(200).json({
      success: true,
      data: {
        products,
        count: products.length,
      },
    });
  } catch (error) {
    next(error);
  }
}

// Create a product for the authenticated merchant.
async function addMerchantProduct(req, res, next) {
  try {
    const validation = createProductSchema.safeParse(req.body);

    if (!validation.success) {
      return sendValidationError(
        res,
        "Please correct the product details.",
        validation.error.issues
      );
    }

    const product = await createProduct(
      req.merchant.id,
      req.user.id,
      validation.data,
      getRequestMetadata(req)
    );

    return res.status(201).json({
      success: true,
      message: "Product created successfully.",
      data: {
        product,
      },
    });
  } catch (error) {
    next(error);
  }
}

// Edit an existing product.
async function editMerchantProduct(req, res, next) {
  try {
    const productValidation = productIdSchema.safeParse(
      req.params.productId
    );

    if (!productValidation.success) {
      return res.status(400).json({
        success: false,
        message: "A valid product identifier is required.",
      });
    }

    const validation = updateProductSchema.safeParse(req.body);

    if (!validation.success) {
      return sendValidationError(
        res,
        "Please provide valid product details.",
        validation.error.issues
      );
    }

    const product = await updateProduct(
      req.merchant.id,
      productValidation.data,
      req.user.id,
      validation.data,
      getRequestMetadata(req)
    );

    return res.status(200).json({
      success: true,
      message: "Product updated successfully.",
      data: {
        product,
      },
    });
  } catch (error) {
    next(error);
  }
}

// Archive a product.
async function archiveMerchantProduct(req, res, next) {
  try {
    const productValidation = productIdSchema.safeParse(
      req.params.productId
    );

    if (!productValidation.success) {
      return res.status(400).json({
        success: false,
        message: "A valid product identifier is required.",
      });
    }

    const product = await archiveProduct(
      req.merchant.id,
      productValidation.data,
      req.user.id,
      getRequestMetadata(req)
    );

    return res.status(200).json({
      success: true,
      message: "Product archived successfully.",
      data: {
        product,
      },
    });
  } catch (error) {
    next(error);
  }
}

export {
  listCustomerCatalogue,
  listMerchantProducts,
  addMerchantProduct,
  editMerchantProduct,
  archiveMerchantProduct,
};