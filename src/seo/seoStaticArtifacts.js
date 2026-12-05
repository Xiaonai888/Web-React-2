import { DEFAULT_SEO_CONFIG, SEO_LIMITS } from './seoConfig.js'
import { projectSeoStory } from './seoRegistry.js'
import { escapeMarkup } from './seoEngine.js'
import { renderStorySitemap } from './seoCatalog.js'

// Bounded offline snapshot. Prefix shards allow direct lookup without loading the whole catalog.
// Limit is an explicit safety stop, never a silent truncation. Raise/repartition after capacity review.
export const MAX_SNAPSHOT_RECORDS = 100000
const XML_HEAD = '<?xml version="1.0" encoding="UTF-8"?>\n'
const XML_NS = 'http://www.sitemaps.org/schemas/sitemap/0.9'
export function renderSeoRobots(config = DEFAULT_SEO_CONFIG) {
  // Excluded HTML routes require noindex; robots.txt is not access control.
  // Keep pages crawlable so Google can read their noindex directives.
  return `User-agent: *\nDisallow:\nSitemap: ${config.siteOrigin}/sitemap.xml\n`
}
export function buildStaticSeoArtifacts(records, config = DEFAULT_SEO_CONFIG) {
  if (!Array.isArray(records) || records.length > MAX_SNAPSHOT_RECORDS) throw new RangeError('Snapshot exceeds offline limit')
  const shards = new Map()
  const ids = new Set()
  for (const raw of records) {
    const row = projectSeoStory(raw)
    if (!row || ids.has(row.id)) throw new TypeError('Invalid, ineligible or duplicate story')
    ids.add(row.id)
    const prefix = row.id.slice(0, 2)
    if (!shards.has(prefix)) shards.set(prefix, [])
    const rows = shards.get(prefix)
    if (rows.length >= SEO_LIMITS.maxSitemapUrls) throw new RangeError('SEO shard overflow; repartition required')
    rows.push(row)
  }
  const files = new Map()
  const prefixes = [...shards.keys()].sort()
  for (const prefix of prefixes) {
    const rows = shards.get(prefix).sort((a,b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0)
    // Stored rows contain only the three approved fields. The trusted builder adds eligibility
    // for the sitemap generator, which deliberately rejects raw unverified records.
    files.set(`catalog/${prefix}.json`, JSON.stringify(rows) + '\n')
    files.set(`sitemap-stories-${prefix}.xml`, renderStorySitemap(rows.map(row => ({ ...row, eligible: true })), config))
  }
  // Empty valid snapshot uses an empty URL set rather than an empty sitemap index.
  files.set('sitemap.xml', prefixes.length ? `${XML_HEAD}<sitemapindex xmlns="${XML_NS}">\n${prefixes.map(prefix => `  <sitemap><loc>${escapeMarkup(`${config.siteOrigin}/sitemap-stories-${prefix}.xml`)}</loc></sitemap>`).join('\n')}\n</sitemapindex>\n` : renderStorySitemap([], config))
  files.set('robots.txt', renderSeoRobots(config))
  files.set('catalog/manifest.json', JSON.stringify({ version: 1, siteOrigin: config.siteOrigin, count: ids.size, prefixes }) + '\n')
  return files
}
