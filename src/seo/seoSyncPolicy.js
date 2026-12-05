import { SEO_LIMITS } from './seoConfig.js'
const DAY = 86400000
function timestamp(value, name) {
  if (!Number.isSafeInteger(value) || value < 0) throw new TypeError(`Invalid ${name}`)
  return value
}
// Pure planner; timestamps are advanced only after successful snapshot publication.
// A caller must hold a distributed/scheduler lock; this function does not acquire one.
export function planSeoSync({ now, lastFull = null, lastIncremental = null, running = false } = {}) {
  timestamp(now, 'now')
  if (typeof running !== 'boolean') throw new TypeError('Invalid running flag')
  for (const [name, value] of [['lastFull', lastFull], ['lastIncremental', lastIncremental]]) {
    if (value !== null && timestamp(value, name) > now) throw new RangeError('Future sync timestamp')
  }
  if (running) return 'skip'
  if (lastFull === null || now - lastFull >= SEO_LIMITS.fullSyncDays * DAY) return 'full'
  if (now - Math.max(lastFull, lastIncremental ?? 0) >= SEO_LIMITS.incrementalSyncDays * DAY) return 'incremental'
  return 'skip'
}
// No ordinary episode or engagement change causes SEO refresh. Security removals
// bypass the normal schedule and must be executed by a durable invalidation adapter.
export function seoMutationPriority(kind) {
  if (['delete', 'private', 'admin-disable', 'eligibility-revoked'].includes(kind)) return 'immediate-remove'
  if (['publish', 'title-change', 'language-change', 'restore'].includes(kind)) return 'next-sync'
  if (['episode', 'views', 'likes', 'cover', 'description', 'completed'].includes(kind)) return 'ignore'
  throw new TypeError('Unknown SEO mutation kind')
}
