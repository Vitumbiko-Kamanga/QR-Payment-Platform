import { apiRequest } from "./api.js";

const merchantService = {
  getMyMerchants() {
    return apiRequest("/merchants", {
      method: "GET",
    });
  },

  submitApplication(applicationData) {
    return apiRequest("/merchants/applications", {
      method: "POST",
      body: JSON.stringify(applicationData),
    });
  },

  getPendingApplications() {
    return apiRequest("/merchants/admin/applications", {
      method: "GET",
    });
  },

  approveApplication(merchantId) {
    return apiRequest(
      `/merchants/admin/applications/${merchantId}/approve`,
      {
        method: "POST",
      }
    );
  },

  rejectApplication(merchantId, reason) {
    return apiRequest(
      `/merchants/admin/applications/${merchantId}/reject`,
      {
        method: "POST",
        body: JSON.stringify({ reason }),
      }
    );
  },
};

export { merchantService };