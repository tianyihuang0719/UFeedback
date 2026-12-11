export const apiBase = (
  import.meta.env?.VITE_API_BASE_URL || "/api"
).replace(/\/$/, "");

export const MAX_PHOTO_BYTES = 3 * 1024 * 1024;
export const PHOTO_TOO_LARGE_MESSAGE = "Each photo must be under 3 MB.";

export class ApiError extends Error {
  constructor(message, status, code) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
  }
}

function authHeaders({ token, trackingToken }) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (trackingToken) headers["X-Tracking-Token"] = trackingToken;
  return headers;
}

async function readJson(response) {
  try {
    return await response.json();
  } catch {
    return undefined;
  }
}

async function parseResponse(
  response,
  { token, failureMessage, tooLargeMessage },
) {
  if (response.status === 204) return null;
  const data = await readJson(response);
  if (response.ok && data !== undefined) return data;
  if (token && response.status === 401)
    window.dispatchEvent(
      new CustomEvent("ufeedback:session-expired", { detail: { token } }),
    );
  if (data !== undefined)
    throw new ApiError(
      data?.error?.message || failureMessage,
      response.status,
      data?.error?.code,
    );
  if (response.status === 413)
    throw new ApiError(tooLargeMessage, 413, "PAYLOAD_TOO_LARGE");
  throw new ApiError(
    "The server returned an unexpected response. Check the API connection.",
    response.status,
    "INVALID_RESPONSE",
  );
}

export async function api(
  path,
  { method = "GET", body, token, trackingToken, signal } = {},
) {
  const headers = authHeaders({ token, trackingToken });
  if (body !== undefined) headers["Content-Type"] = "application/json";
  const response = await fetch(`${apiBase}${path}`, {
    method,
    headers,
    signal,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return parseResponse(response, {
    token,
    failureMessage: "The request failed.",
    tooLargeMessage: "The request is too large.",
  });
}

export async function uploadPhoto(
  reportId,
  file,
  { token, trackingToken } = {},
) {
  if (file.size > MAX_PHOTO_BYTES)
    throw new ApiError(PHOTO_TOO_LARGE_MESSAGE, 413, "PHOTO_TOO_LARGE");
  const body = new FormData();
  body.append("photo", file);
  const response = await fetch(`${apiBase}/reports/${encodeURIComponent(reportId)}/photos`, {
    method: "POST",
    headers: authHeaders({ token, trackingToken }),
    body,
  });
  return parseResponse(response, {
    token,
    failureMessage: "Photo upload failed.",
    tooLargeMessage: PHOTO_TOO_LARGE_MESSAGE,
  });
}
export async function photoBlob(id, { token, trackingToken } = {}) {
  const response = await fetch(`${apiBase}/photos/${encodeURIComponent(id)}`, {
    headers: authHeaders({ token, trackingToken }),
  });
  if (!response.ok) throw new Error("Photo could not be loaded.");
  return response.blob();
}
