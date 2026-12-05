import { normalizeStoryId } from './seoRegistry.js'
import { MAX_SNAPSHOT_RECORDS } from './seoStaticArtifacts.js'
import { createSeoSnapshotState, seoRevision, seoTimestamp, trustedSourceRow } from './seoSnapshotState.js'

function checkTime(state, now) {
  if (seoTimestamp(now) === null || now < Math.max(state.lastFull ?? 0, state.lastIncremental ?? 0)) throw new RangeError('Invalid sync time')
}

// The source must provide a complete, consistent as-of revision export. Never use a partial public feed.
export function applyFullSeoSnapshot(previous, { through, records, complete, now }) {
  const state = createSeoSnapshotState(previous)
  checkTime(state, now)
  if (complete !== true || seoRevision(through) < state.cursor || !Array.isArray(records) || records.length > MAX_SNAPSHOT_RECORDS) throw new TypeError('Incomplete or stale full snapshot')
  const pending = state.pendingRemovals.filter(row => row.revision > through)
  const blocked = new Set(pending.map(row => row.id))
  const seen = new Set()
  const next = []
  for (const raw of records) {
    const row = trustedSourceRow(raw)
    if (seen.has(row.id)) throw new TypeError('Duplicate source story')
    seen.add(row.id)
    if (!blocked.has(row.id)) next.push(row)
  }
  return createSeoSnapshotState({ cursor: through, records: next, pendingRemovals: pending, lastFull: now, lastIncremental: now })
}

// Events are authoritative, ordered committed revisions. Gaps are allowed only because the
// source certifies the complete interval (non-SEO mutations may consume revisions).
export function applySeoChanges(previous, { from, through, changes, complete, now }) {
  const state = createSeoSnapshotState(previous)
  checkTime(state, now)
  if (state.lastFull === null || complete !== true || seoRevision(from) !== state.cursor || seoRevision(through) < from || !Array.isArray(changes) || changes.length > MAX_SNAPSHOT_RECORDS) throw new TypeError('Incomplete or stale change interval')
  const rows = new Map(state.records.map(row => [row.id, row]))
  const pending = new Map(state.pendingRemovals.map(row => [row.id, row.revision]))
  let last = from
  for (const event of changes) {
    const rev = seoRevision(event?.revision)
    const id = normalizeStoryId(event?.id)
    if (!id || rev <= last || rev > through) throw new TypeError('Unordered or invalid SEO event')
    last = rev
    if (event.kind === 'upsert') {
      const row = trustedSourceRow(event.record)
      if (row.id !== id) throw new TypeError('SEO event ID mismatch')
      if ((pending.get(id) ?? -1) < rev) rows.set(id, row)
    } else if (event.kind === 'remove') {
      rows.delete(id)
    } else throw new TypeError('Unknown SEO event')
    if (rows.size > MAX_SNAPSHOT_RECORDS) throw new RangeError('Snapshot capacity exceeded')
  }
  return createSeoSnapshotState({ cursor: through, records: [...rows.values()],
    pendingRemovals: state.pendingRemovals.filter(row => row.revision > through),
    lastFull: state.lastFull, lastIncremental: now })
}

// The publisher can rewrite only changed prefix shards and update the index if necessary.
export function changedSeoPrefixes(before, after) {
  const oldRows = new Map(before.records.map(row => [row.id, row]))
  const affected = new Set()
  for (const row of after.records) {
    const old = oldRows.get(row.id)
    if (!old || old.title !== row.title || old.language !== row.language) affected.add(row.id.slice(0, 2))
    oldRows.delete(row.id)
  }
  for (const id of oldRows.keys()) affected.add(id.slice(0, 2))
  return [...affected].sort()
}
