// Opt-in public-cover recovery only; never use for private or paid episode media.
export const IMAGE_RECOVERY_LIMITS = Object.freeze({
  maxRetries: 2,
  maxConcurrent: 3,
  maxStartsPerMinute: 10,
  maxPending: 10,
  windowMs: 60_000,
  leaseMs: 15_000,
  delaysMs: Object.freeze([1000, 2500]),
})

export function isIOSBrowser(nav, matchMedia) {
  if (!nav) return false
  const ios = /iPhone|iPad|iPod/i.test(String(nav.userAgent || '')) ||
    (nav.platform === 'MacIntel' && Number(nav.maxTouchPoints) > 1)
  if (!ios || nav.standalone === true || typeof matchMedia !== 'function') return false
  try {
    return !matchMedia('(display-mode: standalone)').matches &&
      !matchMedia('(display-mode: fullscreen)').matches
  } catch { return false }
}

export function isPublicRecoveryUrl(value, configuredR2Url) {
  try {
    if (typeof value !== 'string' || !value.startsWith('https://')) return false
    const url = new URL(value)
    // Do not touch signed, parameterized, or private media URLs.
    if (url.protocol !== 'https:' || url.username || url.password || url.port || url.search || url.hash) return false
    if (/\/(?:episode-content|episode-content-v1|private|receipts?|support-chat)(?:\/|$)/i.test(url.pathname)) return false
    let configuredOrigin = ''
    try {
      const configured = new URL(configuredR2Url)
      if (configured.protocol === 'https:' && !configured.username && !configured.password && !configured.port) configuredOrigin = configured.origin
    } catch {}
    return url.hostname.endsWith('.r2.dev') || Boolean(configuredOrigin && url.origin === configuredOrigin)
  } catch { return false }
}

export function isVisibleRecoveryTarget(node, viewport) {
  if (!node?.isConnected || typeof node.getBoundingClientRect !== 'function' || !viewport) return false
  const { top, left, right, bottom, width, height } = node.getBoundingClientRect()
  return width > 0 && height > 0 && right > 0 && bottom > 0 &&
    top < viewport.innerHeight && left < viewport.innerWidth
}

export function getRetryDelay(attempt) {
  return IMAGE_RECOVERY_LIMITS.delaysMs[attempt - 1] ?? null
}
