const BASE_PATH = (import.meta.env.BASE_URL || '/').replace(/\/$/, '');
const API_BASE = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '') || BASE_PATH;

export const STORAGE_KEYS = {
  participantToken: 'doomsday_participant_token',
  adminToken: 'doomsday_admin_token',
};

export function getParticipantToken() {
  return localStorage.getItem(STORAGE_KEYS.participantToken) || '';
}

export function setParticipantToken(token) {
  if (token) localStorage.setItem(STORAGE_KEYS.participantToken, token);
  else localStorage.removeItem(STORAGE_KEYS.participantToken);
}

export function getAdminToken() {
  return localStorage.getItem(STORAGE_KEYS.adminToken) || '';
}

export function setAdminToken(token) {
  if (token) localStorage.setItem(STORAGE_KEYS.adminToken, token);
  else localStorage.removeItem(STORAGE_KEYS.adminToken);
}

async function request(path, { method = 'GET', body, token, isCsv = false } = {}) {
  const headers = {};
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  if (isCsv) {
    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData.error || `Request failed (${res.status})`);
    }
    return res.text();
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const error = new Error(data.error || `Request failed (${res.status})`);
    error.status = res.status;
    throw error;
  }
  return data;
}

export const api = {
  // Public
  getEvent: () => request('/api/event'),
  register: (payload) => request('/api/register', { method: 'POST', body: payload }),
  getMe: () => request('/api/me', { token: getParticipantToken() }),
  getLeaderboard: () => request('/api/leaderboard'),

  // Quiz
  getQuizState: () => request('/api/quiz/state', { token: getParticipantToken() }),
  startQuiz: () => request('/api/quiz/start', { method: 'POST', token: getParticipantToken() }),
  submitAnswer: (payload) =>
    request('/api/quiz/answer', { method: 'POST', body: payload, token: getParticipantToken() }),
  nextQuestion: () => request('/api/quiz/next', { method: 'POST', token: getParticipantToken() }),
  getResults: () => request('/api/quiz/results', { token: getParticipantToken() }),

  // Admin
  adminLogin: (password) => request('/api/admin/login', { method: 'POST', body: { password } }),
  adminOverview: () => request('/api/admin/overview', { token: getAdminToken() }),
  adminUpdateEvent: (payload) =>
    request('/api/admin/event', { method: 'PATCH', body: payload, token: getAdminToken() }),
  adminSetEventStatus: (action) =>
    request('/api/admin/event/status', { method: 'POST', body: { action }, token: getAdminToken() }),
  adminGetQuestions: () => request('/api/admin/questions', { token: getAdminToken() }),
  adminCreateQuestion: (payload) =>
    request('/api/admin/questions', { method: 'POST', body: payload, token: getAdminToken() }),
  adminUpdateQuestion: (id, payload) =>
    request(`/api/admin/questions/${id}`, { method: 'PUT', body: payload, token: getAdminToken() }),
  adminDeleteQuestion: (id) =>
    request(`/api/admin/questions/${id}`, { method: 'DELETE', token: getAdminToken() }),
  adminParticipantHistory: (id) =>
    request(`/api/admin/participants/${id}/history`, { token: getAdminToken() }),
  adminResetLeaderboard: (includeParticipants = false) =>
    request('/api/admin/leaderboard/reset', {
      method: 'POST',
      body: { includeParticipants },
      token: getAdminToken(),
    }),
  adminExportCsv: () => request('/api/admin/export.csv', { token: getAdminToken(), isCsv: true }),
};
