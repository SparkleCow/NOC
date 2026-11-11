import axios from 'axios'

// X-Requested-With: el backend rechaza escrituras sin esta cabecera (protección CSRF)
const api = axios.create({ baseURL: '/api/v1', withCredentials: true, headers: { 'X-Requested-With': 'NOC' } })

// Sesión vencida o ausente: avisa a App para volver al login (el propio login/me manejan su 401)
api.interceptors.response.use(
  (r) => r,
  (e) => {
    const url = e.config?.url || ''
    if (e.response?.status === 401 && !url.startsWith('/auth/')) {
      window.dispatchEvent(new Event('noc:unauthorized'))
    }
    return Promise.reject(e)
  },
)

export const errMsg = (e) => {
  const d = e.response?.data?.detail
  return typeof d === 'string' ? d : d ? JSON.stringify(d) : e.message
}

export default api
