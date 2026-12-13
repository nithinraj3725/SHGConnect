const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api'
).replace(/\/+$/, '');

export class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

export async function apiRequest(path, { method = 'GET', body, signal } = {}) {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    method,
    credentials: 'include',
    headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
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
