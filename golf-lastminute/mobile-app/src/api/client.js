import axios from 'axios';
import * as SecureStore from 'expo-secure-store';

const BASE_URL = process.env.EXPO_PUBLIC_API_URL || 'http://localhost:3000/api/v1';

const api = axios.create({
  baseURL: BASE_URL,
  timeout: 15000,
  headers: { 'Content-Type': 'application/json' },
});

// ── Attach JWT ────────────────────────────────────────────────────────────
api.interceptors.request.use(async (config) => {
  try {
    const token = await SecureStore.getItemAsync('accessToken');
    if (token) config.headers.Authorization = `Bearer ${token}`;
  } catch {}
  return config;
});

// ── Auto-refresh on 401 ───────────────────────────────────────────────────
let refreshing = false;
let queue = [];

api.interceptors.response.use(
  (res) => res,
  async (error) => {
    const orig = error.config;
    if (error.response?.status !== 401 || orig._retry) {
      return Promise.reject(error);
    }
    if (refreshing) {
      return new Promise((resolve, reject) => queue.push({ resolve, reject }))
        .then((token) => { orig.headers.Authorization = `Bearer ${token}`; return api(orig); });
    }
    orig._retry = true;
    refreshing = true;
    try {
      const refreshToken = await SecureStore.getItemAsync('refreshToken');
      if (!refreshToken) throw new Error('No refresh token');
      const { data } = await axios.post(`${BASE_URL}/auth/refresh`, { refreshToken });
      await SecureStore.setItemAsync('accessToken', data.data.accessToken);
      await SecureStore.setItemAsync('refreshToken', data.data.refreshToken);
      queue.forEach((p) => p.resolve(data.data.accessToken));
      queue = [];
      orig.headers.Authorization = `Bearer ${data.data.accessToken}`;
      return api(orig);
    } catch (err) {
      queue.forEach((p) => p.reject(err));
      queue = [];
      await SecureStore.deleteItemAsync('accessToken').catch(() => {});
      await SecureStore.deleteItemAsync('refreshToken').catch(() => {});
      return Promise.reject(err);
    } finally {
      refreshing = false;
    }
  }
);

// ── Auth ──────────────────────────────────────────────────────────────────
export const authApi = {
  register: (data)             => api.post('/auth/register', data),
  login:    (email, password)  => api.post('/auth/login', { email, password }),
  logout:   (refreshToken)     => api.post('/auth/logout', { refreshToken }),
  forgotPassword: (email)      => api.post('/auth/forgot-password', { email }),
};

// ── Offers ────────────────────────────────────────────────────────────────
export const offersApi = {
  search: (params)  => api.get('/offers', { params }),
  getOne: (id)      => api.get(`/offers/${id}`),
  nearby: (lat, lng, radius = 20) =>
    api.get('/offers', { params: { lat, lng, radius, sort: 'distance', limit: 30 } }),
};

// ── Bookings ──────────────────────────────────────────────────────────────
export const bookingsApi = {
  create: (offerId, slotsBooked = 1) => api.post('/bookings', { offerId, slotsBooked }),
  getOne: (id)                        => api.get(`/bookings/${id}`),
  cancel: (id)                        => api.post(`/bookings/${id}/cancel`),
};

// ── User ──────────────────────────────────────────────────────────────────
export const userApi = {
  getProfile:      ()     => api.get('/users/me'),
  updateProfile:   (data) => api.patch('/users/me', data),
  updateLocation:  (lat, lng) =>
    api.post('/users/me/location', { lat, lng, locationConsent: true }),
  registerPushToken: (token, platform) =>
    api.post('/users/me/push-token', { token, platform }),
  getMyBookings:   (params) => api.get('/users/me/bookings', { params }),
  exportData:      ()     => api.get('/users/me/data-export'),
  deleteAccount:   ()     => api.delete('/users/me'),
};

// ── Clubs ─────────────────────────────────────────────────────────────────
export const clubsApi = {
  list:   (params) => api.get('/clubs', { params }),
  getOne: (id)     => api.get(`/clubs/${id}`),
};

export default api;
