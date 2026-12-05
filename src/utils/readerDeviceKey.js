const DEVICE_KEY_STORAGE = 'shadow_reader_device_key'
const DEVICE_KEY_COOKIE = 'shadow_reader_device_key'
const DEVICE_KEY_RE = /^[a-f0-9]{64}$/
const DEVICE_DB = 'shadow_reader_device_identity_v1'
const DEVICE_STORE = 'identity'
const DEVICE_RECORD = 'device_key'
const DB_TIMEOUT_MS = 1800
const LOCK_NAME = 'shadow_reader_device_identity_v1'

let pendingKey = null
let memoryKey = ''

function normalizeKey(value) {
  const key = String(value || '').toLowerCase()
  return DEVICE_KEY_RE.test(key) ? key : ''
}

function readCookie() {
  const prefix = `${DEVICE_KEY_COOKIE}=`
  const item = document.cookie.split(';').map((value) => value.trim()).find((value) => value.startsWith(prefix))
  return item ? decodeURIComponent(item.slice(prefix.length)) : ''
}

function readMirrors() {
  // A tab-scoped value can be stale, so prefer persistent stores.
  for (const read of [
    () => localStorage.getItem(DEVICE_KEY_STORAGE),
    () => readCookie(),
    () => sessionStorage.getItem(DEVICE_KEY_STORAGE),
    () => memoryKey,
  ]) {
    try {
      const key = normalizeKey(read())
      if (key) return key
    } catch {}
  }
  return ''
}

function saveEverywhere(value) {
  const key = normalizeKey(value)
  if (!key) return ''
  memoryKey = key
  try { localStorage.setItem(DEVICE_KEY_STORAGE, key) } catch {}
  try { sessionStorage.setItem(DEVICE_KEY_STORAGE, key) } catch {}
  try {
    document.cookie = `${DEVICE_KEY_COOKIE}=${encodeURIComponent(key)}; Max-Age=315360000; Path=/; SameSite=Lax; Secure`
  } catch {}
  return key
}

function bytesToHex(buffer) {
  return Array.from(new Uint8Array(buffer), (byte) => byte.toString(16).padStart(2, '0')).join('')
}

// Preserve the existing migration away from predictable legacy fingerprints.
// Once the random key is in IndexedDB it is never derived from device attributes.
function getLegacyFingerprintSource() {
  const ua = String(navigator.userAgent || '')
  const android = ua.match(/Android[^;]*;\s*([^;)]+?)(?:\s+Build\/[^;)]+)?[;)]/i)
  const model = android?.[1]
    ? android[1].replace(/\s+/g, ' ').trim().toLowerCase()
    : /iPhone/i.test(ua) ? 'iphone'
      : /iPad/i.test(ua) ? 'ipad' : String(navigator.platform || 'unknown').toLowerCase()
  const size = [Number(window.screen?.width || 0), Number(window.screen?.height || 0)]
    .sort((a, b) => a - b).join('x')
  return [model, String(navigator.platform || '').toLowerCase(),
    String(navigator.maxTouchPoints || 0), String(navigator.hardwareConcurrency || 0),
    String(navigator.deviceMemory || 0), size, String(window.screen?.colorDepth || 0)].join('|')
}

async function getLegacyKey() {
  try {
    return bytesToHex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(getLegacyFingerprintSource())))
  } catch { return '' }
}

function chooseCandidate(legacyKey) {
  const existing = readMirrors()
  if (existing && existing !== legacyKey) return existing
  return bytesToHex(crypto.getRandomValues(new Uint8Array(32)))
}

// One read-write transaction serializes first-login initialization across tabs.
// No database/network request is sent to Shadow or Supabase.
function resolveIndexedKey(candidate) {
  return new Promise((resolve) => {
    let db = null
    let tx = null
    let done = false
    let chosen = ''
    let timer
    const finish = (key = '') => {
      if (done) return
      done = true
      clearTimeout(timer)
      try { db?.close() } catch {}
      resolve(key)
    }
    timer = setTimeout(() => {
      try { tx?.abort() } catch {}
      finish()
    }, DB_TIMEOUT_MS)
    try {
      if (!globalThis.indexedDB) return finish()
      const open = globalThis.indexedDB.open(DEVICE_DB, 1)
      open.onupgradeneeded = () => {
        if (done) {
          try { open.transaction?.abort() } catch {}
          return
        }
        const database = open.result
        if (!database.objectStoreNames.contains(DEVICE_STORE)) database.createObjectStore(DEVICE_STORE)
      }
      open.onerror = () => finish()
      open.onblocked = () => finish()
      open.onsuccess = () => {
        db = open.result
        if (done) { db.close(); return }
        try {
          tx = db.transaction(DEVICE_STORE, 'readwrite')
          tx.onabort = () => finish()
          tx.onerror = () => finish()
          tx.oncomplete = () => finish(chosen)
          const store = tx.objectStore(DEVICE_STORE)
          const read = store.get(DEVICE_RECORD)
          read.onsuccess = () => {
            if (done) return
            try {
              const stored = normalizeKey(read.result)
              chosen = stored || candidate
              if (!stored) store.put(chosen, DEVICE_RECORD)
            } catch {
              try { tx.abort() } catch {}
              finish()
            }
          }
        } catch { finish() }
      }
    } catch { finish() }
  })
}

async function initializeKey() {
  const legacyKey = readMirrors() ? await getLegacyKey() : ''
  const candidate = chooseCandidate(legacyKey)
  const indexedKey = await resolveIndexedKey(candidate)
  // Re-read mirrors after the asynchronous operation in case another tab wrote one.
  const mirror = readMirrors()
  return saveEverywhere(indexedKey || (mirror && mirror !== legacyKey ? mirror : candidate))
}

async function initializeWithLock() {
  // Web Locks also coordinate the mirror-only fallback when IndexedDB is unavailable.
  let locks
  try { locks = navigator.locks } catch {}
  if (locks?.request) {
    try { return await locks.request(LOCK_NAME, initializeKey) } catch {}
  }
  return initializeKey()
}

export function getReaderDeviceKey() {
  if (pendingKey) return pendingKey
  pendingKey = initializeWithLock().finally(() => { pendingKey = null })
  return pendingKey
}

export function persistReaderDeviceKey(value) {
  const key = normalizeKey(value)
  if (!key) return ''
  // The API echoes the key supplied by getReaderDeviceKey. Do not replace an
  // initialized identity with a different key from a stale login response.
  const current = memoryKey || readMirrors()
  if (current && current !== key) return current
  return saveEverywhere(key)
}
