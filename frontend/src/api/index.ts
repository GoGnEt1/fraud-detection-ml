import axios, { AxiosResponse } from 'axios'
import type {
  AuthResponse, RegisterResponse, Transaction, TransactionRequest,
  Alert, DashboardStats, ShapExplanation, Page, ManagedUser
} from '../types'

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:8080',
  headers: { 'Content-Type': 'application/json' },
})

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('jwt_token')
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

api.interceptors.response.use(
  (res) => res,
  (err) => {
    const isAuthRequest = err.config?.url?.includes('/api/auth/')
    if (err.response?.status === 401 && !isAuthRequest) {
      let wasDemo = false
      try { wasDemo = JSON.parse(localStorage.getItem('user_info') ?? '{}').username === 'demo' } catch { /* ignore */ }
      localStorage.removeItem('jwt_token')
      localStorage.removeItem('user_info')
      if (wasDemo) {
        // Mode démo : on repart de la racine, AuthProvider rouvre une session démo.
        window.location.href = '/'
      } else {
        sessionStorage.setItem('session_expired', '1')   // message affiché sur /login
        window.location.href = '/login'
      }
    }
    return Promise.reject(err)
  }
)

export const authApi = {
  login:    (data: { username: string; password: string }) =>
              api.post<AuthResponse>('/api/auth/login', data),
  // Mode démo : session sans identifiants (404 si DEMO_MODE=false côté backend)
  demo:     () => api.post<AuthResponse>('/api/auth/demo'),
  // Le rôle n'est plus envoyé : tout nouveau compte est VIEWER + inactif,
  // seul un SUPER_ADMIN peut ensuite l'activer et changer son rôle.
  register: (data: { username: string; password: string }) =>
              api.post<RegisterResponse>('/api/auth/register', data),
}

export const usersApi = {
  // Profil personnel — accessible à tout compte authentifié
  me:             () => api.get<ManagedUser>('/api/users/me'),
  changePassword: (data: { currentPassword: string; newPassword: string }) =>
                    api.patch<void>('/api/users/me/password', data),

  // Administration — réservé SUPER_ADMIN (contrôlé côté backend)
  getAll:    (params?: Record<string, unknown>) =>
               api.get<Page<ManagedUser>>('/api/users', { params }),
  setActive: (id: number, active: boolean) =>
               api.patch<ManagedUser>(`/api/users/${id}/active`, { active }),
  setRole:   (id: number, role: string) =>
               api.patch<ManagedUser>(`/api/users/${id}/role`, { role }),
}

export const dashboardApi = {
  getStats: (): Promise<AxiosResponse<DashboardStats>> =>
    api.get('/api/dashboard/stats'),
}

export const transactionsApi = {
  getAll:   (params?: Record<string, unknown>) =>
              api.get<Page<Transaction>>('/api/transactions', { params }),
  getById:  (id: number) =>
              api.get<Transaction>(`/api/transactions/${id}`),
  getFraud: (params?: Record<string, unknown>) =>
              api.get<Page<Transaction>>('/api/transactions/fraud', { params }),
  analyze:  (data: TransactionRequest) =>
              api.post<Transaction>('/api/transactions/analyze', data),
  explain:  (id: number) =>
              api.get<ShapExplanation>(`/api/transactions/${id}/explain`),
}

export const alertsApi = {
  getAll:  (params?: Record<string, unknown>) =>
             api.get<Page<Alert>>('/api/alerts', { params }),
  resolve: (id: number) =>
             api.patch<Alert>(`/api/alerts/${id}/resolve`),
}

export default api
