import { getStoryLanguageLabel } from '../../utils/storyLanguage.js'

const TTL = 120000
const cache = new Map()
const pending = new Map()
const TYPES = new Set(['', 'novel', 'manga', 'chat_story'])
const BASE = (import.meta.env?.VITE_API_URL || (['localhost','127.0.0.1'].includes(window.location.hostname) ? 'http://localhost:5000' : 'https://shadow-backend-kucw.onrender.com')).replace(/\/$/, '')

// Anonymous catalog only: restricted content stays restricted. No view writes.
export async function fetchDistributionPool({ storyType = '', limit = 72 } = {}) {
  if (!TYPES.has(storyType) || !Number.isInteger(limit) || limit < 1 || limit > 100) throw new TypeError('INVALID_DISTRIBUTION_SCOPE')
  const language = getStoryLanguageLabel()
  const key = `${language}:${storyType}:${limit}`
  const hit = cache.get(key)
  if (hit && hit.expires > Date.now()) return hit.rows
  if (pending.has(key)) return pending.get(key)
  const query = new URLSearchParams({language, limit: String(limit), story_type: storyType || 'all'})
  const request = (async () => {
    const response = await fetch(`${BASE}/api/public/stories/distribution-pool?${query}`, {cache:'no-store', credentials:'omit'})
    const body = await response.json()
    if (!response.ok || body.ok !== true || !Array.isArray(body.stories)) throw new Error(body.code || `DISTRIBUTION_HTTP_${response.status}`)
    const ids = new Set()
    const rows = body.stories.filter(row => {
      if (!row?.id || ids.has(String(row.id)) || (storyType && row.story_type !== storyType)) return false
      ids.add(String(row.id)); return true
    }).slice(0, limit)
    if (cache.size >= 20) cache.delete(cache.keys().next().value)
    cache.set(key, {rows, expires: Date.now() + TTL})
    return rows
  })().finally(() => pending.delete(key))
  pending.set(key, request)
  return request
}
