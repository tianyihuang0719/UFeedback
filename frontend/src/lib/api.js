export const apiBase = (import.meta.env.VITE_API_BASE_URL || "/api").replace(
  /\/$/,
  "",
);

export class ApiError extends Error {
  constructor(message, status, code) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
  }
}

export async function api(
  path,
  { method = "GET", body, token, trackingToken, signal } = {},
) {
  const headers = {};
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (token) headers.Authorization = `Bearer ${token}`;
  if (trackingToken) headers["X-Tracking-Token"] = trackingToken;
  const response = await fetch(`${apiBase}${path}`, {
    method,
    headers,
    signal,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (response.status === 204) return null;
  let data;
  try {
    data = await response.json();
  } catch {
    throw new ApiError(
      "The server returned an unexpected response. Check the API connection.",
      response.status,
      "INVALID_RESPONSE",
    );
  }
  if (!response.ok) {
    if (token && response.status === 401)
      window.dispatchEvent(
        new CustomEvent("ufeedback:session-expired", { detail: { token } }),
      );
    throw new ApiError(
      data.error?.message || "The request failed.",
      response.status,
      data.error?.code,
    );
  }
  return data;
}

export async function uploadPhoto(
  reportId,
  file,
  { token, trackingToken } = {},
) {
  const body = new FormData();
  body.append("photo", file);
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (trackingToken) headers["X-Tracking-Token"] = trackingToken;
  const response = await fetch(`${apiBase}/reports/${reportId}/photos`, {
    method: "POST",
    headers,
    body,
  });
  const data = await response.json();
  if (!response.ok)
    throw new ApiError(
      data.error?.message || "Photo upload failed.",
      response.status,
      data.error?.code,
    );
  return data;
}
export async function photoBlob(id, { token, trackingToken } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (trackingToken) headers["X-Tracking-Token"] = trackingToken;
  const response = await fetch(`${apiBase}/photos/${id}`, { headers });
  if (!response.ok) throw new Error("Photo could not be loaded.");
  return response.blob();
}
