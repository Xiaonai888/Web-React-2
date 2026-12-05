import { DEFAULT_SEO_CONFIG, NOINDEX_ROBOTS } from './seoConfig.js'
import { buildSeoMetadata } from './seoEngine.js'

// The React application is member content. The guest HTML is generated separately.
// Explicit public mode is reserved for a verified title-only view, never a full story page.
export function resolveSeoDocumentMetadata({ pathname, record = null, publicTitleOnly = false, config = DEFAULT_SEO_CONFIG } = {}) {
  if (publicTitleOnly === true) return buildSeoMetadata({ pathname, record, config })
  return Object.freeze({ title: config.siteName, robots: NOINDEX_ROBOTS, canonical: null, language: null })
}

function replaceSingle(head, doc, selector, tag, attributes) {
  const existing = [...head.querySelectorAll(selector)]
  if (!attributes) {
    existing.forEach(node => node.remove())
    return
  }
  const node = existing.shift() || doc.createElement(tag)
  for (const duplicate of existing) duplicate.remove()
  for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value)
  if (!node.parentNode) head.appendChild(node)
}

// Use once at the app's SEO boundary, not in multiple competing page hooks.
// Does not touch global theme, viewport, language or unrelated page metadata.
export function applySeoDocumentHead(doc, options = {}) {
  if (!doc?.head || typeof doc.createElement !== 'function') return null
  const metadata = resolveSeoDocumentMetadata(options)
  doc.title = metadata.title
  replaceSingle(doc.head, doc, 'meta[name="robots"]', 'meta', { name: 'robots', content: metadata.robots })
  replaceSingle(doc.head, doc, 'link[rel="canonical"]', 'link', metadata.canonical ? { rel: 'canonical', href: metadata.canonical } : null)
  // Crawler-specific directives must not override this title-only/noindex policy.
  for (const node of doc.head.querySelectorAll('meta[name="googlebot"], meta[name="bingbot"]')) node.remove()
  return metadata
}
