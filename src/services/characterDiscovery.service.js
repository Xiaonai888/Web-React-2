import { API_BASE_URL, getAuthToken } from '../config/api'
import { isActiveReaderSession } from '../utils/readerActiveAccount'
import { validCharacterMedia } from '../utils/characterPrivateImage'
import { CHARACTER_DISCOVERY_LIMIT, validCharacterDiscoveryId } from '../utils/characterDiscoveryRules'

const PUBLIC = `${API_BASE_URL}/api/character-discovery`
const OWNER = `${API_BASE_URL}/api/author-characters/me/story-choices`
function fail(message, status, code) { return Object.assign(new Error(message), { status, code }) }
async function request(url, { signal, token, method = 'GET', authenticated = false } = {}) {
  if (authenticated && !isActiveReaderSession(token)) throw fail('Please sign in again.', 401)
  const res = await fetch(url, { method, signal, cache:'no-store', headers: authenticated ? { Authorization:`Bearer ${token}` } : {} })
  const data = await res.json().catch(() => null)
  if (authenticated && !isActiveReaderSession(token)) throw fail('Account changed. Please retry.', 401)
  if (!res.ok || data?.ok !== true) throw fail(data?.message || 'Character request failed.', res.status, data?.code)
  return data
}
function idPath(id) { if (!validCharacterDiscoveryId(id)) throw fail('Invalid character ID.',400); return encodeURIComponent(id.toLowerCase()) }
function validViewCount(value) {
  return Number.isSafeInteger(value) && value >= 0
}

function isCard(x) {
  return (
    !!x &&
    validCharacterDiscoveryId(x.id) &&
    typeof x.name === 'string' &&
    validCharacterMedia(x.profile_media, 'profile') &&
    validViewCount(x.total_views) &&
    typeof x.story_title === 'string' &&
    Array.from(x.story_title).length <= 200
  )
}
export async function fetchTopCharacters({
  signal,
  token = getAuthToken()
} = {}) {
  const data = await request(`${PUBLIC}/top10`, {
    signal,
    token,
    authenticated: true
  })

  if (
    !Array.isArray(data.items) ||
    data.items.length > CHARACTER_DISCOVERY_LIMIT ||
    data.items.some(x =>
      !isCard(x) || !validViewCount(x.views_7d)
    ) ||
    new Set(
      data.items.map(x => x.id.toLowerCase())
    ).size !== data.items.length
  ) {
    throw fail('Invalid character list.')
  }

  return data.items
}
export async function fetchPublicCharacter(id, { signal, token = getAuthToken() } = {}) {
  const data = await request(`${PUBLIC}/${idPath(id)}`, { signal, token, authenticated:true })
  const c = data.character
  if (!isCard(c) || c.id.toLowerCase() !== id.toLowerCase() || !Array.isArray(c.gallery_media) || c.gallery_media.length > 4 || c.gallery_media.some(x=>!validCharacterMedia(x, 'gallery'))) throw fail('Invalid character detail.')
  return c
}
export async function recordCharacterView(
  id,
  { signal, token = getAuthToken() } = {}
) {
  if (!token) return { counted: false }

  const data = await request(
    `${PUBLIC}/${idPath(id)}/view`,
    {
      signal,
      token,
      method: 'POST',
      authenticated: true
    }
  )

  if (
    typeof data.counted !== 'boolean' ||
    !validViewCount(data.total_views)
  ) {
    throw fail('Invalid character view count.')
  }

  return {
    counted: data.counted,
    total_views: data.total_views
  }
}
export async function fetchCharacterStoryChoices({ search='', page=1, signal, token=getAuthToken() } = {}) {
  const params = new URLSearchParams({ search: String(search).trim().slice(0,100), page: String(page) })
  const data = await request(`${OWNER}?${params}`, { signal, token, authenticated:true })
  if (!Array.isArray(data.items) || data.items.length > 20 || typeof data.has_more !== 'boolean' || data.items.some(x=>!validCharacterDiscoveryId(x.story_id) || typeof x.title !== 'string')) throw fail('Invalid story list.')
  return data
}
