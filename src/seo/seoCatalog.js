import { DEFAULT_SEO_CONFIG, SEO_LIMITS } from './seoConfig.js'
import { projectSeoStory, normalizeStoryId } from './seoRegistry.js'
import { canonicalStoryUrl, escapeMarkup } from './seoEngine.js'

const XML_HEADER = '<?xml version="1.0" encoding="UTF-8"?>\n'
const XML_NS = 'http://www.sitemaps.org/schemas/sitemap/0.9'
// Work on bounded shards; a failed or partial source read must never replace a live snapshot.
// Source adapters supply trusted eligibility and ordered mutation events in a later stage.
export function buildCatalogShard(records) {
  if (!Array.isArray(records) || records.length > SEO_LIMITS.maxSitemapUrls) throw new RangeError('Invalid catalog shard size')
  const seen = new Set()
  const result = []
  for (const record of records) {
    const row = projectSeoStory(record)
    if (!row) throw new TypeError('Invalid or ineligible SEO source record')
    if (seen.has(row.id)) throw new TypeError('Duplicate SEO story ID')
    seen.add(row.id)
    result.push(row)
  }
  return Object.freeze(result.sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
}
// Pure removal helper; does not purge CDN or storage until wired to the deployment adapter.
export function removeCatalogStory(snapshot, id) {
  const normalized = normalizeStoryId(id)
  if (!normalized || !Array.isArray(snapshot) || snapshot.length > SEO_LIMITS.maxSitemapUrls) throw new TypeError('Invalid removal')
  return Object.freeze(snapshot.filter(row => row.id !== normalized))
}
export function renderStorySitemap(records, config = DEFAULT_SEO_CONFIG) {
  // Accept only a complete shard of eligible source records, never arbitrary client input.
  const rows = buildCatalogShard(records)
  const xml = `${XML_HEADER}<urlset xmlns="${XML_NS}">\n${rows.map(row =>
    `  <url><loc>${escapeMarkup(canonicalStoryUrl(row.id, config))}</loc></url>`
  ).join('\n')}\n</urlset>\n`
  if (new TextEncoder().encode(xml).length > SEO_LIMITS.maxSitemapBytes) throw new RangeError('Sitemap too large')
  return xml
}
