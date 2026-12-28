const API_BASE_URL = import.meta.env.VITE_API_BASE_URL;

if (!API_BASE_URL) {
  throw new Error(
    "VITE_API_BASE_URL is not configured. Check the frontend .env file."
  );
}

class ApiError extends Error {
  constructor(message, status, data = null) {
    super(message);

    this.name = "ApiError";
    this.status = status;
    this.data = data;
  }
}

async function apiRequest(path, options = {}) {
  const headers = new Headers(options.headers || {});

  if (options.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const normalizedPath = path.startsWith("/")
    ? path
    : `/${path}`;

  let response;

  try {
    response = await fetch(
      `${API_BASE_URL.replace(/\/+$/, "")}${normalizedPath}`,
      {
        ...options,
        headers,
        credentials: "include",
      }
    );
  } catch {
    throw new ApiError(
      "Unable to connect to the server. Please check your connection.",
      0
    );
  }

  let responseData = null;

  if (response.status !== 204) {
    const contentType = response.headers.get("content-type");

    if (contentType?.includes("application/json")) {
      responseData = await response.json();
    } else {
      responseData = await response.text();
    }
  }

  if (!response.ok) {
    const message =
      responseData?.message ||
      `Request failed with status ${response.status}.`;

    throw new ApiError(
      message,
      response.status,
      responseData
    );
  }

  return responseData;
}

export {
  apiRequest,
  ApiError,
};