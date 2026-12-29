
const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || '/api'
).replace(/\/+$/, '');

const TOKEN_KEY = 'oja_iq_access_token';
const REFRESH_TOKEN_KEY = 'oja_iq_refresh_token';

let refreshPromise = null;

// Token management
export function getAccessToken() {
  return sessionStorage.getItem(TOKEN_KEY);
}

export function getRefreshToken() {
  return sessionStorage.getItem(REFRESH_TOKEN_KEY);
}

export function setAccessToken(token) {
  if (typeof token !== 'string' || !token.trim()) {
    throw new Error('A valid access token is required.');
  }

  sessionStorage.setItem(TOKEN_KEY, token);
}

export function setSession(session) {
  if (!session?.access_token || !session?.refresh_token) {
    throw new Error('A valid authentication session is required.');
  }

  sessionStorage.setItem(TOKEN_KEY, session.access_token);
  sessionStorage.setItem(REFRESH_TOKEN_KEY, session.refresh_token);
}

export function clearAccessToken() {
  sessionStorage.removeItem(TOKEN_KEY);
  sessionStorage.removeItem(REFRESH_TOKEN_KEY);
}

async function refreshAccessToken() {
  if (refreshPromise) return refreshPromise;

  refreshPromise = (async () => {
    const refreshToken = getRefreshToken();

    if (!refreshToken) {
      clearAccessToken();
      throw new Error('Your session has expired. Please log in again.');
    }

    let response;

    try {
      response = await fetch(`${API_BASE_URL}/auth/refresh`, {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          refresh_token: refreshToken,
        }),
      });
    } catch {
      throw new Error(
        'Unable to refresh your session. Please check your connection.'
      );
    }

    let result;

    try {
      result = await response.json();
    } catch {
      throw new Error('The server returned an invalid response.');
    }

    if (!response.ok || result.success !== true) {
      clearAccessToken();
      throw new Error(
        result.message || 'Your session has expired. Please log in again.'
      );
    }

    setSession(result.data);

    return result.data.access_token;
  })();

  try {
    return await refreshPromise;
  } finally {
    refreshPromise = null;
  }
}

// Shared API request handler
export async function apiRequest(path, options = {}) {
  const makeRequest = async (token) => {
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

    return { response, result };
  };

  const isAuthEndpoint =
    path.startsWith('/auth/login') ||
    path.startsWith('/auth/register') ||
    path.startsWith('/auth/refresh');

  let token = getAccessToken();
  let { response, result } = await makeRequest(token);

  if (response.status === 401 && !isAuthEndpoint && getRefreshToken()) {
    token = await refreshAccessToken();
    ({ response, result } = await makeRequest(token));
  }

  if (!response.ok || result.success !== true) {
    throw new Error(
      result.message || 'Something went wrong. Please try again.'
    );
  }

  return result.data;
}
