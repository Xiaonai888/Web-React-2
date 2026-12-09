import { API_BASE_URL, getAuthToken } from '../config/api'
import { optimizeImageForUpload } from '../utils/imageUploadOptimizer'
import { uploadMediaWithFallback } from '../utils/uploadMediaWithFallback'
import { preOrderCampaignPayload } from '../utils/authorPreOrderRules'
import { getReaderSessionIdentity, isSameReaderSession } from '../utils/readerActiveAccount'

const ROOT = `${API_BASE_URL}/api/author-store/me/pre-orders`
const MAX_IMAGE_BYTES = 5 * 1024 * 1024

// This is only for explicit page-access verification, never for menu visibility.
const ACCESS_CACHE_MS = 60 * 1000
const MENU_CACHE_PREFIX = 'shadow:author-preorder:v3:'
export const AUTHOR_PRE_ORDER_ACCESS_CHANGED = 'shadow:author-preorder-access-changed'
const accessFallback = new Map()
let accessCache = null
let accessPending = null

function menuCacheKey(userId, authorId) {
  return `${MENU_CACHE_PREFIX}${userId}:${authorId}`
}

// Keep the existing v3 storage format so previously verified accounts need no
// extra API call after deploying this fix. A boolean false is also a cache hit.
export function getRememberedAuthorPreOrderAccess(authorPageId, token = getAuthToken()) {
  const userId = getReaderSessionIdentity(token)?.userId
  const authorId = String(authorPageId || '')
  if (!userId || !authorId) return null
  const key = menuCacheKey(userId, authorId)
  let snapshot = accessFallback.get(key) || null
  if (!snapshot) {
    try { snapshot = JSON.parse(localStorage.getItem(key) || 'null') } catch {}
  }
  if (snapshot?.userId !== userId || snapshot?.authorId !== authorId || typeof snapshot.allowed !== 'boolean') return null
  return snapshot.allowed
}

function rememberMenuAccess(token, authorPageId, allowed, checkedAt = Date.now()) {
  const userId = getReaderSessionIdentity(token)?.userId
  const authorId = String(authorPageId || '')
  if (!userId || !authorId || !isSameReaderSession(token, getAuthToken())) return
  const key = menuCacheKey(userId, authorId)
  const before = getRememberedAuthorPreOrderAccess(authorId, token)
  const snapshot = { userId, authorId, allowed, checkedAt }
  try {
    localStorage.setItem(key, JSON.stringify(snapshot))
    accessFallback.delete(key)
  } catch {
    accessFallback.set(key, snapshot)
  }
  if (before !== allowed && typeof window !== 'undefined') {
    window.dispatchEvent(new Event(AUTHOR_PRE_ORDER_ACCESS_CHANGED))
  }
}

// A definitive server-side country/author denial supersedes older menu hints
// for this user only. Network failures never overwrite the saved decision.
function rememberAccountDenial(token, checkedAt = Date.now()) {
  const userId = getReaderSessionIdentity(token)?.userId
  if (!userId || !isSameReaderSession(token, getAuthToken())) return
  const prefix = `${MENU_CACHE_PREFIX}${userId}:`
  const keys = new Set(accessFallback.keys())
  try {
    for (let i = 0; i < localStorage.length; i += 1) {
      const key = localStorage.key(i)
      if (key?.startsWith(prefix)) keys.add(key)
    }
  } catch {}
  for (const key of keys) {
    if (key.startsWith(prefix)) rememberMenuAccess(token, key.slice(prefix.length), false, checkedAt)
  }
}

// The menu uses persistent access hints, with no expiry and no revalidation
// on refresh. It only asks the server if the current account/page is unknown.
export async function getAuthorPreOrderMenuAccess(authorPageId) {
  const token = getAuthToken()
  const authorId = String(authorPageId || '')
  if (!authorId || !getReaderSessionIdentity(token)?.userId) {
    throw Object.assign(new Error('Please sign in first.'), { code: 'LOGIN_REQUIRED' })
  }
  const remembered = getRememberedAuthorPreOrderAccess(authorId, token)
  if (remembered !== null) return remembered

  const result = await getAuthorPreOrderAccess()
  if (!isSameReaderSession(token, getAuthToken())) throw new Error('Account changed')
  const allowed = result.allowed === true && result.authorPageId === authorId
  rememberMenuAccess(token, authorId, allowed, result.checkedAt)
  return allowed
}

// Explicit entry to a protected Pre-order page retains the original live
// access check and in-flight deduplication. Client storage grants no rights.
export async function getAuthorPreOrderAccess() {
  const token = getAuthToken()

  if (!token) {
    accessCache = null
    accessPending = null

    throw Object.assign(
      new Error('Please sign in first.'),
      { code: 'LOGIN_REQUIRED' }
    )
  }

  if (
    isSameReaderSession(accessCache?.token, token) &&
    Date.now() < accessCache.expiresAt
  ) {
    return accessCache.result
  }

  if (isSameReaderSession(accessPending?.token, token)) {
    return accessPending.promise
  }

  const pending = { token, promise: null }

  pending.promise = (async () => {
    const data = await requestPreOrder('/access', {
      signal: AbortSignal.timeout(10000),
    })

    if (!isSameReaderSession(token, getAuthToken())) {
      throw new Error('Account changed')
    }

    if (data.ok !== true || typeof data.allowed !== 'boolean') {
      throw new Error('Invalid Pre-order access response')
    }

    if (
      data.allowed &&
      (typeof data.authorPageId !== 'string' || !data.authorPageId)
    ) {
      throw new Error('Missing author page ID')
    }

    const result = {
      allowed: data.allowed,
      authorPageId: data.authorPageId || null,
      checkedAt: Date.now(),
    }

    if (accessPending === pending) {
      accessCache = {
        token,
        result,
        expiresAt: result.checkedAt + ACCESS_CACHE_MS,
      }
      if (result.allowed) {
        rememberMenuAccess(token, result.authorPageId, true, result.checkedAt)
      } else {
        rememberAccountDenial(token, result.checkedAt)
      }
    }

    return result
  })()

  accessPending = pending

  try {
    return await pending.promise
  } finally {
    if (accessPending === pending) {
      accessPending = null
    }
  }
}

export async function verifyAuthorPreOrderAccess() {
  const access = await getAuthorPreOrderAccess()

  if (!access.allowed) {
    throw Object.assign(
      new Error('Pre-order access is not available.'),
      { code: 'PRE_ORDER_ACCESS_DENIED' }
    )
  }

  return true
}

async function requestPreOrder(path = '', { method = 'GET', body, signal } = {}) {
  const token = getAuthToken()
  if (!token) throw Object.assign(new Error('Please sign in first.'), { code: 'LOGIN_REQUIRED' })
  const response = await fetch(`${ROOT}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    ...(signal ? { signal } : {}),
    cache: 'no-store',
  })
  const data = await response.json().catch(() => ({}))
  if (!response.ok || data.ok === false) {
    const error = new Error(String(data.message || (response.status === 404 ? 'Pre-order service is not available yet.' : 'Pre-order request failed.')))
    error.status = response.status
    error.code = data.code || (response.status === 404 ? 'PRE_ORDER_NOT_READY' : 'PRE_ORDER_REQUEST_FAILED')
    if (response.status === 403 && ['PRE_ORDER_COUNTRY_DENIED', 'PRE_ORDER_AUTHOR_REQUIRED'].includes(error.code) && isSameReaderSession(token, getAuthToken())) {
      accessCache = null
      rememberAccountDenial(token)
    }
    throw error
  }
  return data
}

export async function fetchAuthorPreOrders({ status = 'all', search = '', page = 1, limit = 12, signal } = {}) {
  const params = new URLSearchParams({ page: String(Math.max(1, page)), limit: String(Math.max(1, Math.min(24, limit))) })
  if (status && status !== 'all') params.set('status', status)
  if (String(search || '').trim()) params.set('search', String(search).trim())
  const data = await requestPreOrder(`?${params.toString()}`, { signal })
  return {
    items: Array.isArray(data.campaigns) ? data.campaigns : [],
    total: Number.isFinite(Number(data.total)) ? Math.max(0, Number(data.total)) : null,
    hasMore: data.has_more === true,
    summary: data.summary && typeof data.summary === 'object' ? data.summary : null,
  }
}

export async function fetchAuthorPreOrder(id, { signal } = {}) {
  if (!id) throw new Error('Missing pre-order ID.')
  const data = await requestPreOrder(`/${encodeURIComponent(String(id))}`, { signal })
  if (!data.campaign) throw new Error('Pre-order response did not contain a campaign.')
  return data.campaign
}

export async function saveAuthorPreOrderDraft(campaign, { id, signal } = {}) {
  const url = id ? `/${encodeURIComponent(String(id))}` : ''
  const data = await requestPreOrder(url, {
    method: id ? 'PUT' : 'POST',
    body: { ...preOrderCampaignPayload(campaign), ...(id ? {} : { status: 'draft' }) },
    signal,
  })
  if (!data.campaign?.id) throw new Error('The server did not confirm that the draft was saved.')
  return data.campaign
}

export async function publishAuthorPreOrder(id, { signal } = {}) {
  if (!id) throw new Error('Save the draft before publishing.')
  const data = await requestPreOrder(`/${encodeURIComponent(String(id))}/publish`, { method: 'POST', signal })
  if (!data.campaign?.id) throw new Error('The server did not confirm publication.')
  return data.campaign
}

export async function uploadAuthorPreOrderImage(file, { slot = 'banner', signal, onProgress } = {}) {
  const token = getAuthToken()
  if (!token) throw new Error('Please sign in before uploading an image.')
  const optimized = await optimizeImageForUpload(file, {
    preset: slot === 'book' ? 'cover' : 'post',
    maxSourceBytes: MAX_IMAGE_BYTES,
    signal,
  })
  const category = slot === 'book' ? 'author_store_cover' : 'author_store_gallery'
  const data = await uploadMediaWithFallback({
    file: optimized.file,
    token,
    category,
    apiBaseUrl: API_BASE_URL,
    signal,
    onProgress,
  })
  const url = String(data.image_url || data.imageUrl || '').trim()
  if (!/^https:\/\/[^\s]+$/i.test(url)) throw new Error('Upload did not return a valid image URL.')
  return url
}
