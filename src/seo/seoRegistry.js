// Default deny: only the canonical story detail route can be indexed in v1.
// The source adapter MUST verify publication/visibility/age policy independently.
import { SEO_LANGUAGES, SEO_LIMITS } from './seoConfig.js'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const STORY_ROUTE = /^\/story\/([0-9a-f-]{36})$/i
const CONTROL = /[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/u
export function normalizeStoryId(id) {
  return typeof id === 'string' && UUID.test(id) ? id.toLowerCase() : null
}
export function storyPath(id) {
  const normalized = normalizeStoryId(id)
  if (!normalized) throw new TypeError('Invalid story ID')
  return `/story/${normalized}`
}
export function classifySeoPath(pathname) {
  const match = typeof pathname === 'string' ? STORY_ROUTE.exec(pathname) : null
  const id = normalizeStoryId(match?.[1])
  return id && pathname === storyPath(id)
    ? Object.freeze({ type: 'story', id }) : Object.freeze({ type: 'excluded' })
}
// This accepts a trusted, explicitly eligible source record, NOT a raw public API
// response. Eligibility is server-side and is not inferred from the existence of an ID.
export function projectSeoStory(record) {
  if (!record || record.eligible !== true) return null
  const id = normalizeStoryId(record.id)
  if (!id || typeof record.title !== 'string' || CONTROL.test(record.title)) return null
  const title = record.title.trim()
  if (!title || [...title].length > SEO_LIMITS.maxTitleLength) return null
  const language = SEO_LANGUAGES.includes(record.language) ? record.language : null
  if (!language) return null
  // Strict allowlist: no cover, description, author, episode or private fields.
  return Object.freeze({ id, title, language })
}
