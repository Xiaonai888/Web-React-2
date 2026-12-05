import { DEFAULT_SEO_CONFIG, INDEX_ROBOTS, NOINDEX_ROBOTS } from './seoConfig.js'
import { classifySeoPath, projectSeoStory, storyPath } from './seoRegistry.js'

export function escapeMarkup(value) {
  return String(value).replace(/[&<>"']/g, char => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[char])
}
export function canonicalStoryUrl(id, config = DEFAULT_SEO_CONFIG) {
  return `${config.siteOrigin}${storyPath(id)}`
}
// Both anonymous human and crawler use the same metadata. Do not pass member data.
// Null or mismatching records fail closed; there is no canonical URL on excluded pages.
export function buildSeoMetadata({ pathname, record = null, config = DEFAULT_SEO_CONFIG } = {}) {
  const route = classifySeoPath(pathname)
  const story = route.type === 'story' ? projectSeoStory(record) : null
  if (!story || story.id !== route.id) {
    return Object.freeze({ title: config.siteName, robots: NOINDEX_ROBOTS, canonical: null, language: null })
  }
  return Object.freeze({
    title: `${story.title} | ${config.siteName}`,
    robots: INDEX_ROBOTS,
    canonical: canonicalStoryUrl(story.id, config),
    language: story.language,
  })
}
// For server/static HTML rendering later; deliberately excludes description and images.
export function renderSeoHead(metadata) {
  const lines = [
    `<title>${escapeMarkup(metadata.title)}</title>`,
    `<meta name="robots" content="${escapeMarkup(metadata.robots)}">`,
  ]
  if (metadata.canonical) lines.push(`<link rel="canonical" href="${escapeMarkup(metadata.canonical)}">`)
  return lines.join('\n')
}
