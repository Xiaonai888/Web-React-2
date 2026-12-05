// Shared, pure configuration. The deployment adapter supplies VITE_SITE_URL.
// No requests, storage, environment secrets or browser side effects here.
const DEFAULT_SITE_URL = 'https://www.shadowerabook.site'
export const SEO_LIMITS = Object.freeze({
  incrementalSyncDays: 7,
  fullSyncDays: 30,
  syncBatchSize: 500,
  maxSitemapUrls: 10000,
  maxSitemapBytes: 10 * 1024 * 1024,
  maxConcurrentSyncs: 1,
  maxTitleLength: 500,
  cdnTtlSeconds: 7 * 86400,
})
export const SEO_LANGUAGES = Object.freeze(['km', 'en', 'zh', 'ko', 'ja'])
export const INDEX_ROBOTS = 'index,follow,nosnippet,noimageindex,max-image-preview:none,max-video-preview:0'
export const NOINDEX_ROBOTS = 'noindex,nofollow,nosnippet,noimageindex,max-image-preview:none,max-video-preview:0'

export function createSeoConfig({ siteUrl = DEFAULT_SITE_URL } = {}) {
  const url = new URL(siteUrl)
  if (url.protocol !== 'https:' || url.username || url.password || url.port ||
      url.pathname !== '/' || url.search || url.hash || !url.hostname.includes('.')) {
    throw new TypeError('SEO site URL must be an HTTPS origin without a path, credentials, port, query or fragment')
  }
  return Object.freeze({ siteOrigin: url.origin, siteName: 'Shadow', ...SEO_LIMITS })
}
export const DEFAULT_SEO_CONFIG = createSeoConfig()
