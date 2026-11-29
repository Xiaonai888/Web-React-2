import { API_BASE_URL, getAuthToken } from '../../config/api'

const base = `${API_BASE_URL}/api/author/auto-post`
export async function autoPostRequest(path, { method = 'GET', body, signal } = {}) {
  const token = getAuthToken()
  if (!token) throw Object.assign(new Error('Please sign in again.'), { status: 401 })
  const response = await fetch(`${base}${path}`, {
    method, signal, cache: 'no-store', redirect: 'error',
    headers: { Accept: 'application/json', Authorization: `Bearer ${token}`, ...(body === undefined ? {} : { 'Content-Type': 'application/json' }) },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  })
  let data
  try { data = await response.json() } catch { throw Object.assign(new Error('Invalid server response.'), { status: response.status }) }
  if (!response.ok || data?.ok !== true) {
    const code = typeof data?.code === 'string' && /^AUTHOR_AUTO_POST_[A-Z0-9_]+$/.test(data.code) ? data.code : 'AUTHOR_AUTO_POST_REQUEST_FAILED'
    throw Object.assign(new Error(code), { code, status: response.status })
  }
  if (getAuthToken() !== token) throw Object.assign(new Error('Account changed. Open Auto Post again.'), { status: 401 })
  return data
}
const query = values => `?${new URLSearchParams(values)}`
const get = (path, signal) => autoPostRequest(path, { signal })
const post = (path, body) => autoPostRequest(path, { method: 'POST', body })
export const authorAutoPostApi = {
  overview: signal => get('/overview', signal),
  stories: (page, signal) => get(`/stories${query({ page })}`, signal),
  history: (page, filter, signal) => get(`/history${query({ page, filter })}`, signal),
  creditHistory: (page, kind, signal) => get(`/credit-history${query({ page, kind })}`, signal),
  save: (settings, expectedRevision) => autoPostRequest('/settings', { method: 'PUT', body: { settings, expectedRevision } }),
  startFacebook: () => post('/facebook/start', {}),
  completeFacebook: ({ state, code }) => post('/facebook/complete', { state, code }),
  selectFacebook: selection => post('/facebook/select', selection),
  startPlatform: platform => post(`/platforms/oauth/${encodeURIComponent(platform)}/start`, {}),
  completePlatform: (platform, value) => post(`/platforms/oauth/${encodeURIComponent(platform)}/complete`, value),
  selectInstagram: value => post('/platforms/instagram/select', value),
  connectTelegram: value => post('/platforms/telegram/connect', value),
  connectionAction: (id, action) => post(`/connections/${encodeURIComponent(id)}/action`, { action }),
  primary: id => post('/connections/primary', { connectionId: id }),
  readTikTokConsent: (groupId, signal) => get(`/platforms/tiktok/consent/group/${encodeURIComponent(groupId)}`, signal),
  submitTikTokConsent: value => post('/platforms/tiktok/consent/submit', value),
  pollTikTokConsent: id => post(`/platforms/tiktok/consent/${encodeURIComponent(id)}/poll`, {}),
  cancelTikTokConsent: id => post(`/platforms/tiktok/consent/${encodeURIComponent(id)}/cancel`, {}),
  purchase: purchase => post('/purchase', purchase),
}
