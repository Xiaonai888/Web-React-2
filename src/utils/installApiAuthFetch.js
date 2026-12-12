import { getActiveReaderToken, getReaderSessionIdentity, isSameReaderSession } from './readerActiveAccount'
import { API_BASE_URL } from '../config/api'
import {
  acceptAuthorTutorialAccount,
} from '../components/author/creation-guide/authorTutorialAccount'

const API_ORIGIN = new URL(API_BASE_URL, window.location.origin).origin

const AUTH_REPORT_KEY = 'shadow_reader_auth_report_v1'
const AUTH_LOGIN_KEY = 'shadow_reader_login_diagnostic_v1'
const AUTH_CHANGE_KEY = 'shadow_reader_token_change_v1'
let lastLoginToken = ''
let lastShownReport = ''

const AUTH_POPUP_ENABLED = false

// Suppress only known background requests after a confirmed terminal 401.
// Exact-token matching keeps a newly logged-in or renewed token unaffected.
const TERMINAL_READER_AUTH_CODES = new Set([
  'READER_SESSION_EXPIRED',
  'READER_SESSION_REVOKED',
  'TOKEN_EXPIRED',
])

const READER_BACKGROUND_ROUTES = new Set([
  'GET /api/reader/offline-control',
  'GET /api/authors/me/page-notifications/unread-count',
  'GET /api/authors/me/page-notifications/stream',
  'GET /api/authors/me/49-day-event',
  'GET /api/authors/me/daily-80-event',
  'GET /api/authors/me/daily-50-event',
  'GET /api/authors/me/dashboard-badges',
  'POST /api/reader-presence/heartbeat',
  'GET /api/reading-progress',
  'GET /api/tasks/check-in',
  'GET /api/notifications/unread-count',
  'GET /api/purchase/premium/status',
  'GET /api/reader/subscriptions/unread-today-count',
  'GET /api/purchase/credit-notices/next',
])

const rejectedReaderTokens = new Map()
const MAX_REJECTED_READER_TOKENS = 8

function rememberRejectedReaderToken(token, code) {
  if (!getReaderSessionIdentity(token)) return
  if (!TERMINAL_READER_AUTH_CODES.has(code)) return
  if (rejectedReaderTokens.has(token)) return

  rejectedReaderTokens.set(token, {
    code,
    rejectedAt: new Date().toISOString(),
    blocked: 0,
  })

  while (rejectedReaderTokens.size > MAX_REJECTED_READER_TOKENS) {
    rejectedReaderTokens.delete(rejectedReaderTokens.keys().next().value)
  }
}

function blockRejectedReaderRequest(token, path, method, signal) {
  if (!token || !READER_BACKGROUND_ROUTES.has(`${method} ${path}`)) return null
  const rejected = rejectedReaderTokens.get(token)
  if (!rejected) return null

  if (signal?.aborted) {
    return Promise.reject(signal.reason || new DOMException('Request aborted', 'AbortError'))
  }

  rejected.blocked += 1
  if (rejected.blocked === 1 || rejected.blocked % 25 === 0) {
    writeDiagnostic('shadow_reader_request_guard_v1', {
      code: rejected.code,
      rejected_at: rejected.rejectedAt,
      last_blocked_at: new Date().toISOString(),
      last_route: `${method} ${path}`,
      blocked_requests: rejected.blocked,
    })
  }

  return Promise.resolve(new Response(JSON.stringify({
    ok: false,
    code: rejected.code,
    message: 'Reader session is invalid or expired',
  }), {
    status: 401,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store',
      'X-Shadow-Local-Guard': '1',
    },
  }))
}


function tokenStatus(token) {
  if (!token) return 'MISSING'
  try {
    const encoded = token.split('.')[1]
    const payload = JSON.parse(atob(encoded.replace(/-/g, '+').replace(/_/g, '/')))
    if (!payload.session_id || !payload.device_id || !payload.jwt_id) return 'SESSION_FIELDS_MISSING'
    if (payload.exp && payload.exp * 1000 <= Date.now()) return 'EXPIRED'
    return 'SESSION_FIELDS_PRESENT'
  } catch {
    return 'UNREADABLE'
  }
}


function tokenSessionId(token) {
  try {
    const encoded = String(token || '').split('.')[1]
    const payload = JSON.parse(atob(encoded.replace(/-/g, '+').replace(/_/g, '/')))
    return String(payload.session_id || '').slice(0, 8) || 'MISSING'
  } catch {
    return 'INVALID'
  }
}


function readDiagnostic(key) {
  try { return JSON.parse(sessionStorage.getItem(key) || 'null') } catch { return null }
}

function writeDiagnostic(key, value) {
  try { sessionStorage.setItem(key, JSON.stringify(value)) } catch {}
}

function diagnosticCallsite() {
  return String(new Error().stack || '').split('\n').slice(3, 7).map((line) => {
    const fn = line.match(/\bat\s+([^\s(]+)\s*\(/)?.[1] || 'anonymous'
    const position = line.match(/([^/?()\s]+\.(?:js|jsx)):(\d+):(\d+)/)
    return position ? `${fn} ${position[1]}:${position[2]}:${position[3]}` : fn
  }).join(' | ').slice(0, 250)
}

function showAuthReport(report) {
  if (!document.body) {
    document.addEventListener('DOMContentLoaded', () => showAuthReport(report), { once: true })
    return
  }
  let panel = document.getElementById('shadow-auth-diagnostic-panel')
  if (!panel) {
    panel = document.createElement('section')
    panel.id = 'shadow-auth-diagnostic-panel'
    panel.style.cssText = 'position:fixed;z-index:2147483647;top:12px;left:12px;right:12px;max-width:660px;max-height:85vh;overflow:auto;margin:auto;padding:16px;background:#fff;color:#171717;border:2px solid #b91c1c;border-radius:12px;box-shadow:0 8px 36px #0005;font:13px/1.5 monospace;white-space:pre-wrap;overflow-wrap:anywhere'
    const heading = document.createElement('div')
    heading.textContent = 'Shadow: Login / Task Center Diagnostic'
    heading.style.cssText = 'font-weight:bold;font-size:15px;margin-bottom:8px'
    const details = document.createElement('pre')
    details.id = 'shadow-auth-diagnostic-details'
    details.style.cssText = 'white-space:pre-wrap;overflow-wrap:anywhere;margin:0 0 12px'
    const close = document.createElement('button')
    close.type = 'button'
    close.textContent = 'Close / បិទ'
    close.style.cssText = 'padding:8px 14px;border:0;border-radius:8px;background:#991b1b;color:white;cursor:pointer'
    close.addEventListener('click', () => {
      panel.remove()
      try { sessionStorage.removeItem(AUTH_REPORT_KEY) } catch {}
    })
    panel.append(heading, details, close)
    document.body.appendChild(panel)
  }
  panel.querySelector('#shadow-auth-diagnostic-details').textContent = JSON.stringify(report, null, 2)
}

function reportAuthFailure(reason, details) {
  const report = { time: new Date().toISOString(), reason, ...details }
  writeDiagnostic(AUTH_REPORT_KEY, report)
  const signature = `${reason}:${details.path || ''}:${details.code || ''}:${details.tokenChange?.time || ''}`
  if (signature !== lastShownReport) {
    lastShownReport = signature
    console.warn('SHADOW_AUTH_DIAGNOSTIC', report)
    if (AUTH_POPUP_ENABLED) showAuthReport(report)
  }
}

function installTokenChangeWatch() {
  if (window.__shadowReaderTokenChangeWatchInstalled) return
  window.__shadowReaderTokenChangeWatchInstalled = true
  for (const method of ['setItem', 'removeItem', 'clear']) {
    const original = Storage.prototype[method]
    Storage.prototype[method] = function (...args) {
      if (this !== localStorage && this !== sessionStorage) return original.apply(this, args)
      if (method !== 'clear' && args[0] !== 'shadow_reader_token') return original.apply(this, args)
      const before = this.getItem('shadow_reader_token') || ''
      if (method === 'setItem' && tokenStatus(String(args[1] || '')) !== 'SESSION_FIELDS_PRESENT' &&
        [sessionStorage, localStorage].some((storage) => tokenStatus(storage.getItem('shadow_reader_token') || '') === 'SESSION_FIELDS_PRESENT')) {
        const change = {
          time: new Date().toISOString(),
          method,
          storage: this === localStorage ? 'localStorage' : 'sessionStorage',
          before: tokenStatus(before),
          attempted: tokenStatus(String(args[1] || '')),
          blocked: true,
          callsite: diagnosticCallsite(),
        }
        writeDiagnostic(AUTH_CHANGE_KEY, change)
        reportAuthFailure('INVALID_TOKEN_OVERWRITE_BLOCKED', { tokenChange: change, lastLogin: readDiagnostic(AUTH_LOGIN_KEY) })
        return undefined
      }
      const result = original.apply(this, args)
      const after = this.getItem('shadow_reader_token') || ''
      if (before !== after) {
        const change = {
          time: new Date().toISOString(),
          method,
          storage: this === localStorage ? 'localStorage' : 'sessionStorage',
          before: tokenStatus(before),
          after: tokenStatus(after),
          callsite: diagnosticCallsite(),
        }
        writeDiagnostic(AUTH_CHANGE_KEY, change)
        if (before && !after && !localStorage.getItem('shadow_reader_token') && !sessionStorage.getItem('shadow_reader_token')) {
          reportAuthFailure('ALL_LOGIN_TOKENS_REMOVED', { tokenChange: change })
        }
      }
      return result
    }
  }
}

function discardSessionlessReaderTokens() {
  let discarded = false
  for (const storage of [sessionStorage, localStorage]) {
    const token = storage.getItem('shadow_reader_token')
    if (!token) continue
    try {
      const payload = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')))
      if (payload?.type !== 'reader' || (payload.session_id && payload.device_id && payload.jwt_id)) continue
      storage.removeItem('shadow_reader_token')
      storage.removeItem('shadow_reader_user')
      discarded = true
    } catch {}
  }
  return discarded
}

function inspectLoginResponse(response) {
  if (!response.ok) return
  response.clone().json().then((data) => {
    if (!data?.token) return
    lastLoginToken = data.token
    const login = { time: new Date().toISOString(), http: response.status, token: tokenStatus(data.token), sessionId: tokenSessionId(data.token) }
    writeDiagnostic(AUTH_LOGIN_KEY, login)
    setTimeout(() => {
      const local = localStorage.getItem('shadow_reader_token') || ''
      const session = sessionStorage.getItem('shadow_reader_token') || ''
      writeDiagnostic(AUTH_LOGIN_KEY, {
        ...login,
        localToken: tokenStatus(local),
        sessionToken: tokenStatus(session),
        localMatchesLogin: !!local && local === data.token,
        localSessionId: tokenSessionId(local),
        localMatchesLoginSession: isSameReaderSession(local, data.token),
        sessionMatchesLogin: !!session && session === data.token,
        sessionSessionId: tokenSessionId(session),
        sessionMatchesLoginSession: isSameReaderSession(session, data.token),
      })
    }, 600)
  }).catch(() => {})
}


function alignReaderAuthorization(headers, activeToken, path) {
  const authorization = headers.get('Authorization') || ''
  if (!authorization.startsWith('Bearer ')) return
  const suppliedToken = authorization.slice(7)
  if (!suppliedToken || suppliedToken === activeToken) return
  const supplied = getReaderSessionIdentity(suppliedToken)
  const active = getReaderSessionIdentity(activeToken)
  if (!supplied || !active || supplied.userId !== active.userId) return
  headers.set('Authorization', `Bearer ${activeToken}`)
  writeDiagnostic('shadow_reader_request_alignment_v1', {
    time: new Date().toISOString(),
    path,
    fromSession: supplied.sessionId.slice(0, 8),
    toSession: active.sessionId.slice(0, 8),
  })
}


function inspectAuthResponse(response, requestToken, path) {
  if (response.status !== 401 && response.status !== 403) return
  return response.clone().json().then((data) => {
    const code = String(data?.code || '')
    if (response.status === 401 && TERMINAL_READER_AUTH_CODES.has(code)) {
      rememberRejectedReaderToken(requestToken, code)
    }
    if (![
      'TOKEN_REQUIRED',
      'TOKEN_INVALID',
      'TOKEN_EXPIRED',
      'WRONG_TOKEN_TYPE',
      'READER_SESSION_REQUIRED',
      'READER_SESSION_REVOKED',
      'READER_SESSION_EXPIRED',
    ].includes(code)) return

    const local = localStorage.getItem('shadow_reader_token') || ''
    const session = sessionStorage.getItem('shadow_reader_token') || ''
    reportAuthFailure('API_AUTH_REJECTED', {
      path,
      http: response.status,
      code,
      
      requestToken: tokenStatus(requestToken),
      requestSessionId: tokenSessionId(requestToken),
      activeSessionId: tokenSessionId(getActiveReaderToken()),
      requestMatchesActiveSession: isSameReaderSession(requestToken, getActiveReaderToken()),
      requestMatchesLocal: Boolean(requestToken && requestToken === local),
      requestMatchesSession: Boolean(requestToken && requestToken === session),
      requestMatchesLatestLogin: Boolean(requestToken && requestToken === lastLoginToken),
      requestMatchesLatestLoginSession: isSameReaderSession(requestToken, lastLoginToken),
      localToken: tokenStatus(local),
      localSessionId: tokenSessionId(local),
      sessionToken: tokenStatus(session),
      sessionSessionId: tokenSessionId(session),
      lastLogin: readDiagnostic(AUTH_LOGIN_KEY),
      tokenChange: readDiagnostic(AUTH_CHANGE_KEY),
    })

  }).catch(() => {})
}


function handleReaderSessionResponse(fetchPromise, requestToken, path) {
  return fetchPromise.then(async (response) => {
    if (path === '/api/users/login' || path === '/api/users/login/verify') inspectLoginResponse(response)
    await inspectAuthResponse(response, requestToken, path)
    if (
  response.ok &&
  (
    path === '/api/users/me' ||
    path === '/api/users/me/summary'
  )
) {
  void response.clone().json()
    .then(data => {
      acceptAuthorTutorialAccount(
        data?.user,
        requestToken
      )
    })
    .catch(() => {})
}
    const renewedToken = response.headers.get('X-Reader-Token')
    if (renewedToken && (tokenStatus(renewedToken) !== 'SESSION_FIELDS_PRESENT' || !isSameReaderSession(requestToken, renewedToken))) {
      reportAuthFailure('INVALID_RENEWAL_TOKEN_RECEIVED', {
        path,
        http: response.status,
        requestSessionId: tokenSessionId(requestToken),
        renewalSessionId: tokenSessionId(renewedToken),
        renewalToken: tokenStatus(renewedToken),
      })
      return response
    }
    const currentToken = getActiveReaderToken()
    if (renewedToken && requestToken && currentToken === requestToken) {
      if (sessionStorage.getItem('shadow_reader_token') === requestToken) {
        sessionStorage.setItem('shadow_reader_token', renewedToken)
      }
      if (localStorage.getItem('shadow_reader_token') === requestToken) {
        localStorage.setItem('shadow_reader_token', renewedToken)
      }
    }
    return response
  })
}

// Attribution is attached only to requests that already require a CORS
// preflight (authorization, non-safelisted content type, or unsafe method).
// Attaching a custom header to otherwise-simple public GET requests would
// unnecessarily increase OPTIONS traffic on the Render backend.
function pageAttributionValue() {
  const path = String(window.location.pathname || '/')
    .replace(/[^a-z0-9_/:.-]/gi, '_')
    .slice(0, 160)
  return `WEB:${path.startsWith('/') ? path : `/${path}`}`
}

function alreadyRequiresPreflight(method, headers) {
  if (!['GET', 'HEAD', 'POST'].includes(method)) return true
  const contentType = String(headers.get('Content-Type') || '').split(';')[0].trim().toLowerCase()
  if (contentType && !['text/plain', 'multipart/form-data', 'application/x-www-form-urlencoded'].includes(contentType)) return true
  const safelistedHeaders = new Set(['accept', 'accept-language', 'content-language', 'content-type', 'range'])
  for (const header of headers.keys()) {
    if (!safelistedHeaders.has(header.toLowerCase())) return true
  }
  return false
}

export function installApiAuthFetch() {
  if (window.__shadowApiAuthFetchInstalled) return
  window.__shadowApiAuthFetchInstalled = true
  installTokenChangeWatch()
  const previousReport = readDiagnostic(AUTH_REPORT_KEY)
  if (AUTH_POPUP_ENABLED && previousReport && Date.now() - Date.parse(previousReport.time || '') < 10 * 60 * 1000) showAuthReport(previousReport)
  const discarded = discardSessionlessReaderTokens()
  if (discarded && !sessionStorage.getItem('shadow_reader_token') && !localStorage.getItem('shadow_reader_token') && !['/login', '/register'].includes(window.location.pathname)) {
    window.location.replace('/login')
    return
  }
  const nativeFetch = window.fetch.bind(window)
  window.fetch = (input, init = {}) => {
    const requestUrl = input instanceof Request ? input.url : String(input)
    const url = new URL(requestUrl, window.location.origin)
    const method = String(init.method || (input instanceof Request ? input.method : 'GET')).toUpperCase()

    if (
      url.origin !== API_ORIGIN ||
      !url.pathname.startsWith('/api/') ||
            (method === 'GET' && [
        '/health/maintenance',
        '/api/advertisements/public',
        '/api/public/content-versions',
        '/api/events',
        '/api/seller/runtime'
      ].includes(url.pathname))
    ) return nativeFetch(input, init)

    const token = getActiveReaderToken()
    if (!token) {
      const originalHeaders = new Headers(input instanceof Request ? input.headers : undefined)
      new Headers(init.headers || {}).forEach((value, key) => originalHeaders.set(key, value))
      const authorization = originalHeaders.get('Authorization') || ''
      const explicitToken = authorization.startsWith('Bearer ') ? authorization.slice(7) : ''

      const blockedResponse = blockRejectedReaderRequest(
        explicitToken,
        url.pathname,
        method,
        init.signal || (input instanceof Request ? input.signal : undefined)
      )
      if (blockedResponse) return blockedResponse

      if (url.pathname.startsWith('/api/') && alreadyRequiresPreflight(method, originalHeaders)) {
        if (!originalHeaders.has('X-Shadow-Page')) originalHeaders.set('X-Shadow-Page', pageAttributionValue())
        if (!originalHeaders.has('X-Shadow-Visibility')) originalHeaders.set('X-Shadow-Visibility', document.visibilityState)
        const taggedInput = input instanceof Request ? new Request(input, { ...init, headers: originalHeaders }) : input
        return handleReaderSessionResponse(nativeFetch(taggedInput, input instanceof Request ? undefined : { ...init, headers: originalHeaders }), explicitToken, url.pathname)
      }
      return handleReaderSessionResponse(nativeFetch(input, init), explicitToken, url.pathname)
    }
    const headers = new Headers(input instanceof Request ? input.headers : undefined)
    new Headers(init.headers || {}).forEach((value, key) => headers.set(key, value))

    if (!headers.has('Authorization')) {
      headers.set('Authorization', `Bearer ${token}`)
    } else if (!['/api/users/login', '/api/users/login/verify'].includes(url.pathname)) {
      alignReaderAuthorization(headers, token, url.pathname)
    }
    if (!headers.has('X-Shadow-Page') && url.pathname.startsWith('/api/')) {
  headers.set('X-Shadow-Page', pageAttributionValue())
}

if (!headers.has('X-Shadow-Visibility') && url.pathname.startsWith('/api/')) {
  headers.set('X-Shadow-Visibility', document.visibilityState)
}

const authorization = headers.get('Authorization') || ''
    const requestToken = authorization.startsWith('Bearer ') ? authorization.slice(7) : ''

    const blockedResponse = blockRejectedReaderRequest(
      requestToken,
      url.pathname,
      method,
      init.signal || (input instanceof Request ? input.signal : undefined)
    )
    if (blockedResponse) return blockedResponse

    if (input instanceof Request) {
      return handleReaderSessionResponse(nativeFetch(new Request(input, { ...init, headers })), requestToken, url.pathname)
    }
    return handleReaderSessionResponse(nativeFetch(input, { ...init, headers }), requestToken, url.pathname)
  }
}
