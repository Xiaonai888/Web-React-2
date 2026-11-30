import { AUTO_POST_PENDING_KEY, AUTO_POST_REDIRECT_TTL, AUTO_POST_STATE_PATTERN, connectionPolicy, validateAuthorizationUrl, normalizeConnectionResult } from './authorAutoPostConnectionPolicy.js'

function readPending(storage) {
  try { return JSON.parse(storage.getItem(AUTO_POST_PENDING_KEY) || 'null') } catch { return null }
}

function validPending(value, now) {
  return value && ['facebook','instagram','threads','tiktok'].includes(value.platform) && AUTO_POST_STATE_PATTERN.test(value.state || '') && Number.isFinite(value.expiresAt) && value.expiresAt > now && value.expiresAt <= now + AUTO_POST_REDIRECT_TTL
}

export function hasRedirectConnection(platform, storage, now = Date.now()) {
  const pending = readPending(storage)
  return Boolean(validPending(pending, now) && pending.platform === platform)
}

export async function beginRedirectConnection(platform, { api, getToken, storage, location, now = Date.now }) {
  if (!connectionPolicy(platform).oauth) throw new Error('Use Telegram bot setup instead.')
  const token = getToken()
  if (!token) throw new Error('Please sign in again.')
  const result = await (platform === 'facebook' ? api.startFacebook() : api.startPlatform(platform))
  if (getToken() !== token) throw new Error('Account changed. Open Auto Post again.')
  const { url, state } = validateAuthorizationUrl(platform, result?.authorizationUrl, location.origin)
  const pending = { platform, state, expiresAt: now() + AUTO_POST_REDIRECT_TTL }
  try {
    storage.setItem(AUTO_POST_PENDING_KEY, JSON.stringify(pending))
    location.assign(url)
  } catch {
    try { storage.removeItem(AUTO_POST_PENDING_KEY) } catch {}
    throw new Error('Unable to open authorization in this browser. Try a regular browser.')
  }
}

export async function finishRedirectConnection(platform, search, { api, getToken, storage, now = Date.now }) {
  const pending = readPending(storage)
  const params = new URLSearchParams(search)
  if (!validPending(pending, now()) || pending.platform !== platform || params.getAll('state').length !== 1 || params.get('state') !== pending.state) throw new Error('Connection session expired or does not match. Start again from Auto Post.')
  storage.removeItem(AUTO_POST_PENDING_KEY)
  if (params.has('error') || params.has('error_code')) throw new Error('Authorization was cancelled or denied.')
  const code = params.get('code')
  if (params.getAll('code').length !== 1 || typeof code !== 'string' || !code || code.length > 8192 || /\s/.test(code)) throw new Error('Invalid authorization response.')
  const token = getToken()
  if (!token) throw new Error('Please sign in again and reconnect.')
  const input = { state: pending.state, code }
  const result = await (platform === 'facebook' ? api.completeFacebook(input) : api.completePlatform(platform, input))
  if (getToken() !== token) throw new Error('Account changed. Open Auto Post again.')
  return { platform, selection: normalizeConnectionResult(platform, result) }
}
