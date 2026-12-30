const API_BASE_URL = (
  process.env.REACT_APP_API_URL || "http://localhost:5000/api"
).replace(/\/+$/, "");

export class ApiError extends Error {
  constructor(message, status, data = null) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.data = data;
  }
}

export async function apiRequest(path, options = {}) {
  const isFormData =
    typeof FormData !== "undefined" && options.body instanceof FormData;

  const isFile = typeof Blob !== "undefined" && options.body instanceof Blob;

  const headers = {
    Accept: "application/json",
    ...(!isFormData && !isFile && options.body !== undefined
      ? { "Content-Type": "application/json" }
      : {}),
    ...options.headers,
  };

  const body =
    options.body !== undefined &&
    !isFormData &&
    !isFile &&
    typeof options.body !== "string"
      ? JSON.stringify(options.body)
      : options.body;

  let response;

  try {
    response = await fetch(
      `${API_BASE_URL}${path.startsWith("/") ? path : `/${path}`}`,
      {
        ...options,
        headers,
        body,
        credentials: "include",
      }
    );
  } catch (error) {
    throw new ApiError("Unable to connect to Gather server.", 0, error);
  }

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    throw new ApiError(
      data?.message || "Something went wrong. Please try again.",
      response.status,
      data
    );
  }

  return data;
}

// For answers that are files instead of JSON, such as the guest list CSV.
export async function apiDownload(path) {
  let response;

  try {
    response = await fetch(
      `${API_BASE_URL}${path.startsWith("/") ? path : `/${path}`}`,
      { credentials: "include" }
    );
  } catch (error) {
    throw new ApiError("Unable to connect to Gather server.", 0, error);
  }

  if (!response.ok) {
    const data = await response.json().catch(() => null);

    throw new ApiError(
      data?.message || "Something went wrong. Please try again.",
      response.status,
      data
    );
  }

  return response.blob();
}

export default apiRequest;
