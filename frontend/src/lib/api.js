
const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || '/api'
).replace(/\/+$/, '');

const TOKEN_KEY = 'oja_iq_access_token';

// Token management
export function getAccessToken() {
  return sessionStorage.getItem(TOKEN_KEY);
}

export function setAccessToken(token) {
  if (typeof token !== 'string' || !token.trim()) {
    throw new Error('A valid access token is required.');
  }

  sessionStorage.setItem(TOKEN_KEY, token);
}

export function clearAccessToken() {
  sessionStorage.removeItem(TOKEN_KEY);
}

// Shared API request handler
export async function apiRequest(path, options = {}) {
  const token = getAccessToken();

  const headers = {
    Accept: 'application/json',
    ...options.headers,
  };

  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  let response;

  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...options,
      headers,
    });
  } catch {
    throw new Error(
      'Unable to connect to the server. Please check your connection.'
    );
  }

  let result;

  try {
    result = await response.json();
  } catch {
    throw new Error('The server returned an invalid response.');
  }

  if (!response.ok || result.success !== true) {
    throw new Error(
      result.message || 'Something went wrong. Please try again.'
    );
  }

  return result.data;
}
