import { apiRequest } from "./api.js";

const orderService = {
  // Retrieve orders belonging to the authenticated customer.
  getCustomerOrders() {
    return apiRequest("/orders/customer", {
      method: "GET",
    });
  },

  // Retrieve one order belonging to the authenticated customer.
  getCustomerOrder(orderId) {
    return apiRequest(
      `/orders/customer/${encodeURIComponent(orderId)}`,
      {
        method: "GET",
      }
    );
  },

  // Create customer orders from the shopping cart.
  createCustomerCheckout(items) {
    return apiRequest("/orders/customer", {
      method: "POST",
      body: JSON.stringify({ items }),
    });
  },

  // Retrieve orders belonging to a merchant.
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

  // Retrieve one merchant order.
  getMerchantOrder(merchantId, orderId) {
    return apiRequest(
      `/orders/merchants/${encodeURIComponent(merchantId)}/${encodeURIComponent(orderId)}`,
      {
        method: "GET",
      }
    );
  },

  // Update the fulfilment status of a merchant order.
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