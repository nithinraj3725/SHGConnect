const configuredApiBaseUrl = import.meta.env.VITE_API_BASE_URL?.trim();
const localApiBaseUrl =
  window.location.hostname === '127.0.0.1'
    ? 'http://127.0.0.1:5000/api'
    : 'http://localhost:5000/api';
const API_BASE_URL = (
  configuredApiBaseUrl || (import.meta.env.DEV ? localApiBaseUrl : '/api')
).replace(/\/+$/, '');

export class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

export async function apiRequest(path, {
  method = 'GET',
  body,
  headers = {},
  signal,
} = {}) {
  const requestHeaders = body === undefined
    ? headers
    : { ...headers, 'Content-Type': 'application/json' };
  const response = await fetch(`${API_BASE_URL}${path}`, {
    method,
    credentials: 'include',
    headers: Object.keys(requestHeaders).length > 0 ? requestHeaders : undefined,
    body: body === undefined ? undefined : JSON.stringify(body),
    signal,
  });

  let payload = null;
  try {
    payload = await response.json();
  } catch {
    if (response.ok) {
      throw new Error('The server returned an invalid response.');
    }
  }

  if (!response.ok) {
    throw new ApiError(
      payload?.message || 'The request could not be completed.',
      response.status
    );
  }
  return payload;
}

export function apiGet(path, options = {}) {
  return apiRequest(path, options);
}

export function apiPost(path, body, options = {}) {
  return apiRequest(path, { ...options, method: 'POST', body });
}

export function apiPatch(path, body, options = {}) {
  return apiRequest(path, { ...options, method: 'PATCH', body });
}
