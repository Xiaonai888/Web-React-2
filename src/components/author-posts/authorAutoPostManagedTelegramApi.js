import { autoPostRequest } from './authorAutoPostApi.js'

const base = '/platforms/telegram/managed'
const post = (path, signal, body = {}) => autoPostRequest(`${base}/${path}`, { method: 'POST', body, signal })
export const TELEGRAM_CONNECTION_LIMIT = 2
const pendingKey = 'shadow.authorAutoPost.telegram.pending.v2'
export function readPendingTelegramConnection() {
  try {
    const value = JSON.parse(sessionStorage.getItem(pendingKey) || 'null')
    if (!value || typeof value.authorId !== 'string' || !['group','channel'].includes(value.kind) || !Number.isFinite(value.expires) || value.expires <= Date.now()) return null
    return value
  } catch { return null }
}
export function setPendingTelegramConnection(value) {
  try { if (value) sessionStorage.setItem(pendingKey, JSON.stringify(value)); else sessionStorage.removeItem(pendingKey) } catch { /* current tab can still complete the connection */ }
}
export function validateManagedTelegramLinks(result, kind = 'legacy') {
  const url = new URL(result?.authorizationUrl)
  const bot = url.pathname.slice(1)
  const group = kind === 'group'
  const key = group ? 'startgroup' : 'start'
  const challenge = url.searchParams.get(key)
  const keys = [...url.searchParams.keys()]
  if (url.origin !== 'https://t.me' || url.username || url.password || url.hash || !/^[A-Za-z0-9_]{5,32}$/.test(bot) || url.searchParams.getAll(key).length !== 1 || !/^[A-Za-z0-9_-]{43}$/.test(challenge || '') || (group ? keys.length !== 2 || url.searchParams.getAll('admin').length !== 1 || url.searchParams.get('admin') !== 'manage_chat' : keys.length !== 1)) throw new Error('Invalid Telegram connection link.')
  const appUrl = `tg://resolve?domain=${bot}&${key}=${challenge}${group?'&admin=manage_chat':''}`
  if (result.appUrl !== appUrl) throw new Error('Invalid Telegram connection link.')
  return { authorizationUrl: url.href, appUrl }
}
export const managedTelegramApi = {
  // Retain the legacy method for the old, unused connection sheet.
  start: async signal => { const result = await post('start', signal); return { ...result, ...validateManagedTelegramLinks(result) } },
  startFor: async (kind, signal) => {
    if (!['group','channel'].includes(kind)) throw new Error('Invalid Telegram destination type.')
    const result = await post('start', signal, {kind})
    if (result.phase !== 'pending' || !Number.isFinite(Date.parse(result.expiresAt))) throw new Error('Invalid Telegram connection session.')
    return { ...result, ...validateManagedTelegramLinks(result, kind) }
  },
  status: signal => autoPostRequest(`${base}/status`, { signal }),
  confirm: signal => post('confirm', signal),
  cancel: signal => post('cancel', signal),
}
