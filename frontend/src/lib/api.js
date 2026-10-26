const base = (import.meta.env.VITE_API_BASE_URL || '/api').replace(/\/$/, '')

export class ApiError extends Error {
  constructor(message, status, code) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
  }
}

export async function api(path, { method = 'GET', body, token, trackingToken, signal } = {}) {
  const headers = {}
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  if (token) headers.Authorization = `Bearer ${token}`
  if (trackingToken) headers['X-Tracking-Token'] = trackingToken
  const response = await fetch(`${base}${path}`, {
    method, headers, signal, body: body === undefined ? undefined : JSON.stringify(body),
  })
  if (response.status === 204) return null
  let data
  try { data = await response.json() } catch {
    throw new ApiError('The server returned an unexpected response. Check the API connection.', response.status, 'INVALID_RESPONSE')
  }
  if (!response.ok) throw new ApiError(data.error?.message || 'The request failed.', response.status, data.error?.code)
  return data
}
