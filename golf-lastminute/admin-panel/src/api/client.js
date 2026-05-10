import axios from 'axios';

const BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000/api/v1';

const api = axios.create({
  baseURL: BASE_URL,
  headers: { 'Content-Type': 'application/json' },
});

// ── Request: attach JWT ──────────────────────────────────────────────────
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('accessToken');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// ── Response: handle 401 / token refresh ────────────────────────────────
let isRefreshing = false;
let failedQueue = [];

const processQueue = (error, token = null) => {
  failedQueue.forEach((p) => (error ? p.reject(error) : p.resolve(token)));
  failedQueue = [];
};

api.interceptors.response.use(
  (res) => res,
  async (error) => {
    const original = error.config;
    if (error.response?.status === 401 && !original._retry) {
      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          failedQueue.push({ resolve, reject });
        }).then((token) => {
          original.headers.Authorization = `Bearer ${token}`;
          return api(original);
        });
      }
      original._retry = true;
      isRefreshing = true;
      const refreshToken = localStorage.getItem('refreshToken');
      if (!refreshToken) {
        window.location.href = '/login';
        return Promise.reject(error);
      }
      try {
        const { data } = await axios.post(`${BASE_URL}/club/auth/refresh`, { refreshToken });
        localStorage.setItem('accessToken', data.data.accessToken);
        localStorage.setItem('refreshToken', data.data.refreshToken);
        processQueue(null, data.data.accessToken);
        original.headers.Authorization = `Bearer ${data.data.accessToken}`;
        return api(original);
      } catch (err) {
        processQueue(err, null);
        localStorage.clear();
        window.location.href = '/login';
        return Promise.reject(err);
      } finally {
        isRefreshing = false;
      }
    }
    return Promise.reject(error);
  }
);

// ── Auth ─────────────────────────────────────────────────────────────────
export const authApi = {
  login: (email, password) => api.post('/club/auth/login', { email, password }),
  logout: (refreshToken) => api.post('/club/auth/logout', { refreshToken }),
  register: (data) => api.post('/club/auth/register', data),
};

// ── Club ──────────────────────────────────────────────────────────────────
export const clubApi = {
  getProfile:      () => api.get('/club/profile'),
  updateProfile:   (data) => api.patch('/club/profile', data),
  regenerateApiKey: () => api.post('/club/profile/regenerate-api-key'),
};

// ── Offers ────────────────────────────────────────────────────────────────
export const offersApi = {
  list:   (params) => api.get('/club/offers', { params }),
  create: (data)   => api.post('/club/offers', data),
  update: (id, data) => api.patch(`/club/offers/${id}`, data),
};

// ── Bookings ──────────────────────────────────────────────────────────────
export const bookingsApi = {
  list: (params) => api.get('/club/bookings', { params }),
};

// ── Rules ─────────────────────────────────────────────────────────────────
export const rulesApi = {
  list:   () => api.get('/club/rules'),
  create: (data) => api.post('/club/rules', data),
  update: (id, data) => api.put(`/club/rules/${id}`, data),
  delete: (id) => api.delete(`/club/rules/${id}`),
};

export default api;
