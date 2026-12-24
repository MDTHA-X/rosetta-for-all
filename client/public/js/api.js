// Thin client for the Express API in server/.
const BASE = String(window.ROSETTA_API_URL || '/api').replace(/\/$/, '');
const TOKEN_KEY = 'rosetta_token';

export const token = {
  get: () => { try { return localStorage.getItem(TOKEN_KEY); } catch { return null; } },
  set: (t) => { try { if (t) localStorage.setItem(TOKEN_KEY, t); else localStorage.removeItem(TOKEN_KEY); } catch { /* private mode */ } },
};

export async function request(path, { method = 'GET', body } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  const t = token.get();
  if (t) headers.Authorization = 'Bearer ' + t;
  let res;
  try {
    res = await fetch(BASE + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  } catch {
    const e = new Error('Can’t reach the server. Check your connection and try again.');
    e.status = 0;
    throw e;
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const e = new Error(data.error || data.message || `The server answered ${res.status}.`);
    e.status = res.status;
    e.data = data;
    e.retryAfter = Number(data.retryAfterSeconds) || 180;
    throw e;
  }
  return data;
}

const q = (o) => '?' + Object.entries(o).filter(([, v]) => v !== undefined && v !== null && v !== '').map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join('&');

export const Auth = {
  login: (username, password) => request('/auth/login', { method: 'POST', body: { username, password } }),
  register: (data) => request('/auth/register', { method: 'POST', body: data }),
  me: () => request('/auth/me'),
  logout: () => request('/auth/logout', { method: 'POST' }).catch(() => null),
  changePassword: (old_password, new_password, confirm_password) =>
    request('/auth/change-password', { method: 'PUT', body: { old_password, new_password, confirm_password } }),
};

export const Admins = {
  list: () => request('/admins'),
  create: (data) => request('/admins', { method: 'POST', body: data }),
  remove: (id) => request(`/admins/${id}`, { method: 'DELETE' }),
};

export const Tournaments = {
  list: () => request('/tournaments'),
  get: (id) => request(`/tournaments/${id}`),
  create: (data) => request('/tournaments', { method: 'POST', body: data }),
  update: (id, data) => request(`/tournaments/${id}`, { method: 'PUT', body: data }),
  remove: (id) => request(`/tournaments/${id}`, { method: 'DELETE' }),
  assignAdmin: (tournament_id, admin_id) => request('/tournaments/assign-admin', { method: 'POST', body: { tournament_id, admin_id } }),
  removeAdmin: (tournament_id, admin_id) => request('/tournaments/remove-admin', { method: 'POST', body: { tournament_id, admin_id } }),
};

// Every write names its tournament so arbiters (not only super admins) pass the server's permission check.
export const Rounds = {
  list: (tid, { standings = false, after } = {}) => request('/rounds' + q({ tournament_id: tid, standings: standings ? 1 : undefined, after_round: after })),
  generate: (tid) => request('/rounds/generate', { method: 'POST', body: { tournament_id: tid } }),
  complete: (tid, round_id) => request('/rounds/complete', { method: 'POST', body: { tournament_id: tid, round_id } }),
  reopen: (tid, round_id) => request('/rounds/reopen', { method: 'POST', body: { tournament_id: tid, round_id } }),
  remove: (tid, round_id) => request(`/rounds/${round_id}` + q({ tournament_id: tid }), { method: 'DELETE' }),
  setResult: (tid, pairing_id, result) => request('/rounds/pairings/result', { method: 'POST', body: { tournament_id: tid, pairing_id, result } }),
};

export const Players = {
  list: (tid) => request('/players' + q({ tournament_id: tid })),
  create: (tid, data) => request('/players', { method: 'POST', body: { ...data, tournament_id: tid } }),
  update: (tid, id, data) => request(`/players/${id}`, { method: 'PUT', body: { ...data, tournament_id: tid } }),
  remove: (tid, id) => request(`/players/${id}` + q({ tournament_id: tid }), { method: 'DELETE' }),
};
