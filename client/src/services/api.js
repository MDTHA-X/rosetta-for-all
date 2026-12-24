// client/src/services/api.js
import { API_BASE_URL } from '../constants/config';

let storedToken = null;

export const setAuthToken = (token) => {
  storedToken = token;
  try {
    if (typeof localStorage !== 'undefined') {
      if (token) localStorage.setItem('rosetta_token', token);
      else localStorage.removeItem('rosetta_token');
    }
  } catch (e) {}
};

export const getAuthToken = () => {
  if (storedToken) return storedToken;
  try {
    if (typeof localStorage !== 'undefined') {
      storedToken = localStorage.getItem('rosetta_token');
    }
  } catch (e) {}
  return storedToken;
};

// Builds ?a=1&b=2, leaving out empty values.
export const query = (o) => {
  const parts = Object.entries(o)
    .filter(([, v]) => v !== undefined && v !== null && v !== '')
    .map(([k, v]) => `${k}=${encodeURIComponent(v)}`);
  return parts.length ? `?${parts.join('&')}` : '';
};

export const apiRequest = async (endpoint, options = {}) => {
  const url = `${API_BASE_URL}${endpoint.startsWith('/') ? endpoint : '/' + endpoint}`;
  const token = getAuthToken();

  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  };
  if (token) headers.Authorization = `Bearer ${token}`;

  const fetchOptions = { method: options.method || 'GET', headers };
  if (options.body) {
    fetchOptions.body = typeof options.body === 'string' ? options.body : JSON.stringify(options.body);
  }

  let response;
  try {
    response = await fetch(url, fetchOptions);
  } catch (e) {
    const error = new Error('Can’t reach the server. Check your connection and try again.');
    error.status = 0;
    throw error;
  }
  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const error = new Error(data.error || data.message || `The server answered ${response.status}.`);
    error.status = response.status;
    error.data = data;
    error.isRateLimited = response.status === 429;
    error.retryAfter = Number(data.retryAfterSeconds) || 180;
    throw error;
  }
  return data;
};
