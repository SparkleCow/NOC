import axios from 'axios'

const api = axios.create({ baseURL: '/api/v1' })

export const errMsg = (e) => {
  const d = e.response?.data?.detail
  return typeof d === 'string' ? d : d ? JSON.stringify(d) : e.message
}

export default api
