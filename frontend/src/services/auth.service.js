import { apiRequest } from "./api.js";

const authService = {
  register(userData) {
    return apiRequest("/auth/register", {
      method: "POST",
      body: JSON.stringify(userData),
    });
  },

  login(credentials) {
    return apiRequest("/auth/login", {
      method: "POST",
      body: JSON.stringify(credentials),
    });
  },

  getCurrentUser() {
    return apiRequest("/auth/me", {
      method: "GET",
    });
  },

  logout() {
    return apiRequest("/auth/logout", {
      method: "POST",
    });
  },

  logoutAll() {
    return apiRequest("/auth/logout-all", {
      method: "POST",
    });
  },
};

export { authService };