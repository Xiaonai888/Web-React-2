import { normalizeStoryId, storyPath } from './seoRegistry.js'

// Only canonical story and episode paths are accepted from the public SEO entry.
// Existing non-SEO login flows keep their own validated navigation rules.
export function normalizeSeoReturnTo(value) {
  if (typeof value !== 'string' || value.length > 128) return null
  const match = /^\/story\/([0-9a-f-]{36})(?:\/episode\/([0-9a-f-]{36}))?$/.exec(value)
  if (!match) return null
  const id = normalizeStoryId(match[1])
  const episode = match[2] ? normalizeStoryId(match[2]) : null
  if (!id || (match[2] && !episode)) return null
  const path = storyPath(id) + (episode ? `/episode/${episode}` : '')
  return path === value ? path : null
}

export function readSeoReturnTo(search) {
  if (typeof search !== 'string' || search.length > 2048) return null
  const params = new URLSearchParams(search)
  const values = params.getAll('returnTo')
  return values.length === 1 ? normalizeSeoReturnTo(values[0]) : null
}

export function buildSeoAuthPath(kind, returnTo) {
  if (kind !== 'login' && kind !== 'register') throw new TypeError('Invalid auth route')
  const safePath = normalizeSeoReturnTo(returnTo)
  return `/${kind}${safePath ? `?returnTo=${encodeURIComponent(safePath)}` : ''}`
}

// Router state only, scoped to the newly registered reader.
export function buildSeoOnboardingState(search, readerId) {
  const id = normalizeStoryId(readerId)
  const path = readSeoReturnTo(search)

  return id && path
    ? {
        seoOnboardingReturn: {
          version: 1,
          readerId: id,
          path
        }
      }
    : null
}

export function seoOnboardingDestination(
  state,
  activeReaderId,
  reason
) {
  if (
    reason !== undefined &&
    reason !== 'continue' &&
    reason !== 'skip'
  ) return null

  const pending = state?.seoOnboardingReturn
  const id = normalizeStoryId(activeReaderId)

  if (
    !id ||
    pending?.version !== 1 ||
    pending.readerId !== id
  ) return null

  const path = normalizeSeoReturnTo(pending.path)

  return path ? { path, state: null } : null
}
