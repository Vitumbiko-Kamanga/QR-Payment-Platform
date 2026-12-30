import { apiRequest } from "./api.js";

const orderService = {
  getMerchantOrders(merchantId, filters = {}) {
    const queryParams = new URLSearchParams();

    for (const [key, value] of Object.entries(filters)) {
      if (
        value !== undefined &&
        value !== null &&
        String(value).trim() !== ""
      ) {
        queryParams.set(key, String(value));
      }
    }

    const queryString = queryParams.toString();

    const path =
      `/orders/merchants/${encodeURIComponent(merchantId)}` +
      (queryString ? `?${queryString}` : "");

    return apiRequest(path, {
      method: "GET",
    });
  },

  getMerchantOrder(merchantId, orderId) {
    return apiRequest(
      `/orders/merchants/${encodeURIComponent(merchantId)}/${encodeURIComponent(orderId)}`,
      {
        method: "GET",
      }
    );
  },

  updateOrderFulfilment(
    merchantId,
    orderId,
    fulfilmentStatus
  ) {
    return apiRequest(
      `/orders/merchants/${encodeURIComponent(merchantId)}/${encodeURIComponent(orderId)}/fulfilment`,
      {
        method: "PATCH",
        body: JSON.stringify({
          fulfilmentStatus,
        }),
      }
    );
  },
};

export { orderService };