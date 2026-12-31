import { apiRequest } from "./api.js";

const productService = {
  // Retrieve active products available to authenticated customers.
  getCustomerCatalogue() {
    return apiRequest("/products/catalogue", {
      method: "GET",
    });
  },

  // Retrieve products belonging to a merchant.
  getMerchantProducts(merchantId) {
    return apiRequest(`/products/merchants/${merchantId}`, {
      method: "GET",
    });
  },

  // Create a merchant product.
  createProduct(merchantId, productData) {
    return apiRequest(`/products/merchants/${merchantId}`, {
      method: "POST",
      body: JSON.stringify(productData),
    });
  },

  // Update a merchant product.
  updateProduct(merchantId, productId, productData) {
    return apiRequest(
      `/products/merchants/${merchantId}/${productId}`,
      {
        method: "PATCH",
        body: JSON.stringify(productData),
      }
    );
  },

  // Archive a merchant product.
  archiveProduct(merchantId, productId) {
    return apiRequest(
      `/products/merchants/${merchantId}/${productId}/archive`,
      {
        method: "PATCH",
      }
    );
  },
};

export { productService };