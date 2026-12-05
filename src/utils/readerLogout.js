import { API_BASE_URL } from '../config/api'
import { getActiveReaderToken, getReaderSessionIdentity, isSameReaderSession } from './readerActiveAccount'

const TOKEN_KEY = 'shadow_reader_token'
const USER_KEY = 'shadow_reader_user'
const ACTIVATION_KEY = 'shadow_reader_activation_epoch_v1'
const INVALID_SESSION_CODES = new Set(['READER_SESSION_REVOKED', 'READER_SESSION_EXPIRED', 'TOKEN_EXPIRED', 'READER_SESSION_REQUIRED', 'TOKEN_INVALID'])
let pending = null

function clearMatchingSession(token) {
  for (const storage of [sessionStorage, localStorage]) {
    const current = storage.getItem(TOKEN_KEY)
    if (current && (current === token || isSameReaderSession(token, current))) {
      storage.removeItem(TOKEN_KEY)
      storage.removeItem(USER_KEY)
      storage.removeItem(ACTIVATION_KEY)
    }
  }
}

async function performLogout(token) {
  if (!token) return { ok: true, navigate: true }
  const identity = getReaderSessionIdentity(token)
  if (!identity) {
    // A legacy/invalid token cannot identify a managed server session.
    clearMatchingSession(token)
    return { ok: true, navigate: !getActiveReaderToken(), localOnly: true }
  }
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 12000)
  try {
    const response = await fetch(`${API_BASE_URL}/api/users/devices/logout`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ user_id: identity.userId, session_id: identity.sessionId, jwt_id: identity.jwtId }),
      cache: 'no-store',
      signal: controller.signal,
    })
    const result = await response.json().catch(() => null)
    const serverEnded = (response.ok && result?.ok === true) || (response.status === 401 && INVALID_SESSION_CODES.has(result?.code))
    if (!serverEnded) return { ok: false, navigate: false, code: result?.code || 'READER_LOGOUT_UNAVAILABLE' }
    clearMatchingSession(token)
    return { ok: true, navigate: !getActiveReaderToken() }
  } catch {
    return { ok: false, navigate: false, code: 'READER_LOGOUT_UNAVAILABLE' }
  } finally {
    clearTimeout(timer)
  }
}

export function logoutActiveReader() {
  const token = getActiveReaderToken()
  if (pending && (pending.token === token || isSameReaderSession(pending.token, token))) return pending.promise
  const task = { token, promise: null }
  task.promise = performLogout(token).finally(() => { if (pending === task) pending = null })
  pending = task
  return task.promise
}

const messages = {
  km: 'មិនអាចចាកចេញពីគណនីបានទេ។ សូមពិនិត្យអ៊ីនធឺណិត ហើយព្យាយាមម្តងទៀត។',
  en: 'Unable to log out. Check your connection and try again.',
  zh: '无法退出登录，请检查网络连接后重试。',
  ko: '로그아웃할 수 없습니다. 연결을 확인하고 다시 시도해 주세요.',
  ja: 'ログアウトできません。通信状況を確認して、もう一度お試しください。',
}
export function readerLogoutErrorMessage(language) {
  return messages[String(language || '').toLowerCase().split('-')[0]] || messages.en
}
