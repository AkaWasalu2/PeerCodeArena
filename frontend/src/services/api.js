import axios from 'axios'

const api = axios.create({
  baseURL: '/api',
  timeout: 15000,
  headers: { 'Content-Type': 'application/json' },
})

// User API
export const userApi = {
  onboard: (nickname, codeforces_handle) =>
    api.post('/user/onboard', { nickname, codeforces_handle }),
  
  getProfile: (userId) =>
    api.get(`/user/profile/${userId}`),
  
  validateHandle: (handle) =>
    api.get(`/user/validate-handle/${handle}`),
}

// Session API
export const sessionApi = {
  create: (userId, durationMinutes, problemUrls) =>
    api.post('/session/create', {
      user_id: userId,
      duration_minutes: durationMinutes,
      problem_urls: problemUrls,
    }),
  
  join: (sessionId, userId) =>
    api.post(`/session/join/${sessionId}`, { user_id: userId }),
  
  start: (sessionId, userId) =>
    api.post(`/session/start/${sessionId}`, { user_id: userId }),
  
  leave: (sessionId, userId) =>
    api.post(`/session/leave/${sessionId}`, { user_id: userId }),
  
  get: (sessionId) =>
    api.get(`/session/${sessionId}`),
  
  getLeaderboard: (sessionId) =>
    api.get(`/session/${sessionId}/leaderboard`),
}

// Stats API
export const statsApi = {
  getUserStats: (userId, forceRefresh = false) =>
    api.get(`/stats/user/${userId}`, { params: { force_refresh: forceRefresh } }),
  
  getSessionHeatmap: (sessionId) =>
    api.get(`/stats/session/${sessionId}/heatmap`),
}

export default api
