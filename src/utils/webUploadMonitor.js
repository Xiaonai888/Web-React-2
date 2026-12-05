// Browser transport defense in depth; does not replace server authorization.
// Only numeric, tab-local counters. No timers, uploads, telemetry, or persistence.
const KEY = Symbol.for('shadow.web.upload.monitor.v1')
const initial = () => Object.freeze({ installed: false, xhrGuard: false, attempted: 0, active: 0, succeeded: 0, failed: 0, blocked: 0, acceptedBytes: 0, blockedBytes: 0 })
const fallback = initial()
function stateFor(realm) {
  if (!realm[KEY]) Object.defineProperty(realm, KEY, { value: { snapshot: initial() } })
  return realm[KEY]
}
function change(store, patch) { store.snapshot = Object.freeze({ ...store.snapshot, ...patch }) }
export function getWebUploadSnapshot(realm = typeof window === 'undefined' ? null : window) {
  return realm ? stateFor(realm).snapshot : fallback
}
export function inspectUploadBody(body, realm = globalThis) {
  if (body == null || typeof body === 'string') return null
  if (realm.Blob && body instanceof realm.Blob) return { kind: 'binary', bytes: body.size }
  if (realm.FormData && body instanceof realm.FormData) {
    let bytes = 0, found = false
    for (const value of body.values()) {
      if (typeof value !== 'string') { found = true; bytes += Number(value.size) || 0 }
    }
    return found ? { kind: 'multipart', bytes } : null
  }
  if (realm.ArrayBuffer && (body instanceof realm.ArrayBuffer || realm.ArrayBuffer.isView(body))) return { kind: 'binary', bytes: body.byteLength }
  if (realm.ReadableStream && body instanceof realm.ReadableStream) return { kind: 'opaque', bytes: 0 }
  return null
}
export function isSignedR2Put(value, method, base) {
  try {
    const url = new URL(value, base)
    return String(method).toUpperCase() === 'PUT' && url.protocol === 'https:' && !url.username && !url.password && !url.port && !url.hash && /^[a-z0-9-]+\.r2\.cloudflarestorage\.com$/i.test(url.hostname) && url.searchParams.getAll('X-Amz-Signature').length === 1 && /^[a-f0-9]{64}$/i.test(url.searchParams.get('X-Amz-Signature') || '')
  } catch { return false }
}
function rejectUpload(store, info) {
  const s = store.snapshot
  change(store, { blocked: s.blocked + 1, blockedBytes: s.blockedBytes + info.bytes })
  return Object.assign(new Error('File upload blocked. Use Cloudflare R2 Direct Upload.'), { code: 'WEB_UPLOAD_DESTINATION_BLOCKED' })
}
function startUpload(store, info) {
  const s = store.snapshot
  change(store, { attempted: s.attempted + 1, active: s.active + 1 })
  let finished = false
  return ok => {
    if (finished) return
    finished = true
    const current = store.snapshot
    change(store, { active: Math.max(0, current.active - 1), succeeded: current.succeeded + Number(ok), failed: current.failed + Number(!ok), acceptedBytes: current.acceptedBytes + (ok ? info.bytes : 0) })
  }
}
function isTextMetadata(headers) {
  const mime = (headers.get('Content-Type') || '').split(';')[0].trim().toLowerCase()
  return /^(?:application\/(?:json|x-www-form-urlencoded|[a-z0-9!#$&^_.+-]+\+json)|text\/plain)$/.test(mime)
}
export function installWebUploadMonitor(realm = window) {
  const store = stateFor(realm)
  if (store.snapshot.installed) return true
  if (typeof realm.fetch !== 'function' || typeof realm.Headers !== 'function') return false
  const nativeFetch = realm.fetch.bind(realm)
  realm.fetch = function monitoredFetch(input, init) {
    const request = realm.Request && input instanceof realm.Request ? input : null
    const method = String(init?.method || request?.method || 'GET').toUpperCase()
    let info = inspectUploadBody(init?.body, realm)
    // Request.body is opaque. Do not consume or clone the stream for diagnostics.
    if (!info && init?.body == null && request?.body) {
      const headers = new realm.Headers(init?.headers ?? request.headers)
      if (!isTextMetadata(headers)) info = { kind: 'opaque', bytes: 0 }
    }
    if (!info) return nativeFetch(input, init)
    const url = request ? request.url : String(input)
    const headers = new realm.Headers(init?.headers ?? request?.headers)
    if (info.kind !== 'binary' || headers.has('Authorization') || !isSignedR2Put(url, method, realm.location?.href)) return Promise.reject(rejectUpload(store, info))
    const finish = startUpload(store, info)
    return Promise.resolve().then(() => nativeFetch(input, { ...init, credentials: 'omit', redirect: 'error', referrerPolicy: 'no-referrer' })).then(response => { finish(Boolean(response.ok)); return response }, error => { finish(false); throw error })
  }
  let xhrGuard = false
  const proto = realm.XMLHttpRequest?.prototype
  if (proto && typeof proto.open === 'function' && typeof proto.send === 'function' && typeof proto.setRequestHeader === 'function') {
    const open = proto.open, send = proto.send, setHeader = proto.setRequestHeader
    const requests = new WeakMap()
    proto.open = function(method, url, ...args) {
      const result = open.call(this, method, url, ...args)
      // Reopening an XHR resets its request headers. Previous requests may not
      // produce loadend; settle the old monitoring state without changing XHR.
      requests.get(this)?.cancelMonitor?.()
      requests.set(this, { method: String(method), url: String(url), authorization: false })
      return result
    }
    proto.setRequestHeader = function(name, value) {
      const result = setHeader.call(this, name, value)
      if (String(name).toLowerCase() === 'authorization' && requests.has(this)) requests.get(this).authorization = true
      return result
    }
    proto.send = function(body) {
      const info = inspectUploadBody(body, realm)
      if (!info) return send.call(this, body)
      const req = requests.get(this)
      if (info.kind !== 'binary' || !req || req.authorization || this.withCredentials || !isSignedR2Put(req.url, req.method, realm.location?.href)) throw rejectUpload(store, info)
      // Preserve native behavior for an accidental second send while active.
      if (req.cancelMonitor) return send.call(this, body)
      const finish = startUpload(store, info)
      const settle = ok => {
        this.removeEventListener('loadend', done)
        req.cancelMonitor = null
        finish(ok)
      }
      const done = () => {
        let sameOrigin = false
        try { sameOrigin = new URL(this.responseURL).origin === new URL(req.url, realm.location?.href).origin } catch {}
        settle(sameOrigin && this.status >= 200 && this.status < 300)
      }
      req.cancelMonitor = () => settle(false)
      this.addEventListener('loadend', done, { once: true })
      try { return send.call(this, body) } catch (error) { settle(false); throw error }
    }
    xhrGuard = true
  }
  change(store, { installed: true, xhrGuard })
  return true
}
// Import first in main.jsx so existing auth/cache/diagnostics wrappers delegate
// through this guard. No sendBeacon changes: existing text telemetry is preserved.
if (typeof window !== 'undefined') installWebUploadMonitor(window)
