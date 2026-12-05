import { projectSeoStory, normalizeStoryId } from './seoRegistry.js'
import { MAX_SNAPSHOT_RECORDS } from './seoStaticArtifacts.js'

export function seoRevision(value) {
  if (!Number.isSafeInteger(value) || value < 0) throw new TypeError('Invalid SEO revision')
  return value
}
export function seoTimestamp(value) {
  if (value === null) return null
  if (!Number.isSafeInteger(value) || value < 0) throw new TypeError('Invalid SEO timestamp')
  return value
}
const byId = (a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0

// Private snapshot state, not an API payload. Stored rows have already passed source eligibility.
// A pending removal is retained until the authoritative source cursor has caught up.
export function createSeoSnapshotState({ cursor = 0, records = [], pendingRemovals = [], lastFull = null, lastIncremental = null } = {}) {
  seoRevision(cursor)
  seoTimestamp(lastFull)
  seoTimestamp(lastIncremental)
  if (lastFull === null && (cursor !== 0 || lastIncremental !== null || records.length)) throw new TypeError('Full sync required first')
  if (!Array.isArray(records) || !Array.isArray(pendingRemovals) || records.length > MAX_SNAPSHOT_RECORDS || pendingRemovals.length > MAX_SNAPSHOT_RECORDS) throw new RangeError('Invalid snapshot bounds')
  const removed = new Map()
  for (const entry of pendingRemovals) {
    const id = normalizeStoryId(entry?.id)
    const revision = seoRevision(entry?.revision)
    if (!id || revision <= cursor || removed.has(id)) throw new TypeError('Invalid pending removal')
    removed.set(id, Object.freeze({ id, revision }))
  }
  const rows = new Map()
  for (const entry of records) {
    const row = projectSeoStory({ ...entry, eligible: true })
    if (!row || rows.has(row.id) || removed.has(row.id)) throw new TypeError('Invalid or removed snapshot record')
    rows.set(row.id, row)
  }
  return Object.freeze({ cursor, lastFull, lastIncremental,
    records: Object.freeze([...rows.values()].sort(byId)),
    pendingRemovals: Object.freeze([...removed.values()].sort(byId)) })
}

export function trustedSourceRow(record) {
  const row = projectSeoStory(record)
  if (!row) throw new TypeError('Source did not supply an eligible SEO record')
  return row
}
