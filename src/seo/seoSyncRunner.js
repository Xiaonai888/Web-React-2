import { SEO_LIMITS } from './seoConfig.js'
import { MAX_SNAPSHOT_RECORDS } from './seoStaticArtifacts.js'
import { planSeoSync } from './seoSyncPolicy.js'
import { createSeoSnapshotState, seoRevision } from './seoSnapshotState.js'
import { applyFullSeoSnapshot, applySeoChanges, changedSeoPrefixes } from './seoChangeSet.js'

const MAX_PAGES = Math.ceil(MAX_SNAPSHOT_RECORDS / SEO_LIMITS.syncBatchSize) + 1

// Private scheduled job only. Never use this in a web request or expose its source to guests.
// Adapter contract: fixed as-of revision for all pages, bounded cursor pagination,
// explicit completion, and no missing records/events. Each invocation has one active lock.
async function collect(source, mode, from) {
  let cursor = null, through = null
  const seen = new Set(), items = []
  for (let pageNo = 0; pageNo < MAX_PAGES; pageNo++) {
    const page = await source.readPage({ mode, from, through, cursor, limit: SEO_LIMITS.syncBatchSize })
    if (!page || seoRevision(page.through) < from || (through !== null && page.through !== through) || !Array.isArray(page.items) || page.items.length > SEO_LIMITS.syncBatchSize) throw new TypeError('Invalid SEO source page')
    through = page.through
    if (items.length + page.items.length > MAX_SNAPSHOT_RECORDS) throw new RangeError('SEO source exceeds snapshot capacity')
    items.push(...page.items)
    if (page.complete === true && page.nextCursor === null) return { through, items }
    if (page.complete !== false || !page.items.length || typeof page.nextCursor !== 'string' || !page.nextCursor || page.nextCursor.length > 512 || seen.has(page.nextCursor)) throw new TypeError('Incomplete or looping SEO pagination')
    cursor = page.nextCursor
    seen.add(cursor)
  }
  throw new RangeError('SEO page budget exhausted')
}

// store.withSyncLock(callback) must serialize scheduled syncs across instances, and return
// {status:'busy'} if unavailable. store.publish is atomic compare-and-swap: false means
// version conflict, true means the complete snapshot/artifacts were published successfully.
// No retries, network credentials, DB access, or timers are created by this module itself.
export async function runSeoSync({ store, source, now }) {
  return store.withSyncLock(async () => {
    const current = await store.read()
    if (!current || typeof current.version !== 'string' || !current.version) throw new TypeError('Invalid stored version')
    const before = createSeoSnapshotState(current.state)
    const mode = planSeoSync({ now, lastFull: before.lastFull, lastIncremental: before.lastIncremental })
    if (mode === 'skip') return { status: 'skip' }
    const { through, items } = await collect(source, mode, before.cursor)
    const state = mode === 'full'
      ? applyFullSeoSnapshot(before, { through, records: items, complete: true, now })
      : applySeoChanges(before, { from: before.cursor, through, changes: items, complete: true, now })
    const affectedPrefixes = changedSeoPrefixes(before, state)
    const result = await store.publish({ expectedVersion: current.version, state, affectedPrefixes, mode })
    if (result === false) return { status: 'conflict', mode }
    if (result !== true) throw new Error('SEO publisher returned no confirmation')
    return { status: 'published', mode, count: state.records.length, affectedPrefixes }
  })
}
