import { apiRequest } from "./api.js";

const productService = {
  getMerchantProducts(merchantId) {
    return apiRequest(`/products/merchants/${merchantId}`, {
      method: "GET",
    });
  },

  createProduct(merchantId, productData) {
    return apiRequest(`/products/merchants/${merchantId}`, {
      method: "POST",
      body: JSON.stringify(productData),
    });
  },

  updateProduct(merchantId, productId, productData) {
    return apiRequest(
      `/products/merchants/${merchantId}/${productId}`,
      {
        method: "PATCH",
        body: JSON.stringify(productData),
      }
    );
  },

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