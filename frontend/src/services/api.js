import axios from 'axios'

const BASE_URL = '/api/v1'

const api = axios.create({ baseURL: BASE_URL })

// Attach JWT token on every request
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('access_token')
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

// Auto-refresh on 401
api.interceptors.response.use(
  (res) => res,
  async (err) => {
    if (err.response?.status === 401) {
      const refresh = localStorage.getItem('refresh_token')
      if (refresh) {
        try {
          const res = await axios.post(`${BASE_URL}/auth/refresh`, null, {
            params: { refresh_token: refresh },
          })
          localStorage.setItem('access_token', res.data.access_token)
          err.config.headers.Authorization = `Bearer ${res.data.access_token}`
          return api.request(err.config)
        } catch {
          localStorage.clear()
          window.location.href = '/login'
        }
      }
    }
    return Promise.reject(err)
  }
)

// ── Auth ──────────────────────────────────────────────────────────────────
export const authApi = {
  login: (email, password) =>
    api.post('/auth/login', { email, password }),
  register: (data) => api.post('/auth/register', data),
  demoToken: () => api.get('/auth/demo-token'),
}

// ── Dashboard ─────────────────────────────────────────────────────────────
export const dashboardApi = {
  summary: () => api.get('/analytics/dashboard'),
  esg: (period = 'monthly') => api.get('/analytics/esg', { params: { period } }),
  compliance: () => api.get('/analytics/compliance'),
}

// ── Sensors ───────────────────────────────────────────────────────────────
export const sensorApi = {
  getReadings: (plant_id, limit = 100) =>
    api.get('/sensors/readings', { params: { plant_id, limit } }),
  ingestReading: (data) => api.post('/sensors/readings', data),
}

// ── Alerts ────────────────────────────────────────────────────────────────
export const alertApi = {
  list: (params = {}) => api.get('/alerts/', { params }),
  resolve: (id) => api.patch(`/alerts/${id}/resolve`),
  stats: () => api.get('/alerts/stats'),
}

// ── Forecast ─────────────────────────────────────────────────────────────
export const forecastApi = {
  run: (plant_id, parameter, horizon_hours = 24) =>
    api.post('/forecast/', { plant_id, parameter, horizon_hours }),
  models: () => api.get('/forecast/models'),
}

// ── Digital Twin ─────────────────────────────────────────────────────────
export const twinApi = {
  simulate: (data) => api.post('/digital-twin/simulate', data),
}

export default api

// ── Vision / Camera ───────────────────────────────────────────────────────
export const visionApi = {
  upload: (file, sensorId, plantId) => {
    const form = new FormData()
    form.append('file', file)
    form.append('sensor_id', sensorId)
    form.append('plant_id', plantId)
    return api.post('/vision/upload', form, { headers: { 'Content-Type': 'multipart/form-data' } })
  },
  rtspSnapshot: (rtspUrl, sensorId, plantId) => {
    const form = new FormData()
    form.append('rtsp_url', rtspUrl)
    form.append('sensor_id', sensorId)
    form.append('plant_id', plantId)
    return api.post('/vision/rtsp/snapshot', form, { headers: { 'Content-Type': 'multipart/form-data' } })
  },
  rtspStatus: (rtspUrl) => api.get('/vision/rtsp/status', { params: { rtsp_url: rtspUrl } }),
  history: (plant_id, source, limit = 50) => api.get('/vision/history', { params: { plant_id, source, limit } }),
  getAnalysis: (id) => api.get(`/vision/history/${id}`),
}
