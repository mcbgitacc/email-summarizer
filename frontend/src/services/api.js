import axios from 'axios'

const api = axios.create({ baseURL: 'http://localhost:8000' })

const dateParam = (d) => d ? `&from_date=${d}` : ''

export const getMe       = (userId)       => api.get(`/auth/me/${userId}`)
export const runPipeline = (userId, date, senderEmails) => {
  const senderParam = senderEmails && senderEmails.length ? `&sender_emails=${senderEmails.join(',')}` : ''
  return api.post(`/api/run?user_id=${userId}${dateParam(date)}${senderParam}`)
}
export const getSenders  = (userId, date) => api.get(`/api/senders?user_id=${userId}${dateParam(date)}`)
export const getStatus   = (userId)       => api.get(`/api/status?user_id=${userId}`)
export const getDigest   = (userId, date) => api.get(`/api/digest/today?user_id=${userId}${dateParam(date)}`)
export const getEmails   = (userId, date) => api.get(`/api/emails/today?user_id=${userId}${dateParam(date)}`)
export const getTopics   = (userId, date) => api.get(`/api/topics/today?user_id=${userId}${dateParam(date)}`)
export const getHistory  = (userId)       => api.get(`/api/digest/history?user_id=${userId}`)
