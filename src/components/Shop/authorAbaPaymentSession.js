// UI-only dismissal. Never use this marker as evidence that ABA was unpaid.
const DISMISS_KEY = 'shadow_author_aba_popup_dismissed_v1'
const WINDOW_MS = 15 * 60 * 1000

export function getAbaPopupDeadline(order) {
  const created = Date.parse(order?.created_at || '')
  const expires = Date.parse(order?.expires_at || '')
  return Math.min(Number.isFinite(created) ? created + WINDOW_MS : Infinity,
    Number.isFinite(expires) ? expires : Infinity)
}

function getDismissed(storage) {
  try {
    const value = JSON.parse(storage.getItem(DISMISS_KEY) || '[]')
    return Array.isArray(value) ? value.filter(id => typeof id === 'string') : []
  } catch { return [] }
}

export function isAbaPopupDismissed(orderId, storage = globalThis.localStorage) {
  return Boolean(orderId && getDismissed(storage).includes(String(orderId)))
}

export function setAbaPopupDismissed(orderId, dismissed, storage = globalThis.localStorage) {
  if (!orderId) return
  const id = String(orderId)
  try {
    const ids = getDismissed(storage).filter(value => value !== id)
    if (dismissed) ids.push(id)
    storage.setItem(DISMISS_KEY, JSON.stringify(ids.slice(-100)))
  } catch { /* UI still dismisses in memory if browser storage is unavailable. */ }
}

export function isAbaPopupExpired(order, now = Date.now()) {
  const end = getAbaPopupDeadline(order)
  return Number.isFinite(end) && end <= now
}
