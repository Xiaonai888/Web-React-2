const SHADOW_HOSTS = new Set(['shadowerabook.site', 'www.shadowerabook.site'])

/** Resolve a CMS slide/banner link without handing an absolute URL to React Router. */
export function resolveSlideBannerLink(value, currentHref = window.location.href) {
  if (typeof value !== 'string' || !value.trim()) return null
  const raw = value.trim()
  try {
    const current = new URL(currentHref)
    const base = /^[?#]/.test(raw) ? current.href : `${current.origin}/`
    const url = new URL(raw, base)
    if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) return null

    const internal = url.origin === current.origin ||
      (!url.port && SHADOW_HOSTS.has(url.hostname))
    if (internal) {
      // A path beginning with // must never be passed to the router as a URL.
      if (url.pathname.startsWith('//')) return null
      return { type: 'internal', to: `${url.pathname}${url.search}${url.hash}`, pathname: url.pathname }
    }
    return { type: 'external', to: url.href }
  } catch {
    return null
  }
}

export function navigateSlideBanner(value, navigate, { beforeInternal } = {}) {
  const destination = resolveSlideBannerLink(value)
  if (!destination) return false
  if (destination.type === 'internal') {
    if (destination.pathname !== window.location.pathname) beforeInternal?.()
    navigate(destination.to)
  } else {
    window.open(destination.to, '_blank', 'noopener,noreferrer')
  }
  return true
}
