import { normalizeStoryId } from './seoRegistry.js'
import { createSeoSnapshotState, seoRevision } from './seoSnapshotState.js'
import { seoMutationPriority } from './seoSyncPolicy.js'

// Urgent removals never advance the normal source cursor. Retain a tombstone so an older
// export or delayed publish cannot resurrect a removed title before the cursor catches up.
export function invalidateSeoStory(previous, event) {
  const state = createSeoSnapshotState(previous)
  const id = normalizeStoryId(event?.id)
  const revision = seoRevision(event?.revision)
  if (!id || seoMutationPriority(event.kind) !== 'immediate-remove') throw new TypeError('Invalid SEO removal event')
  if (revision <= state.cursor) return { changed: false, state, id }
  const pending = new Map(state.pendingRemovals.map(row => [row.id, row]))
  if ((pending.get(id)?.revision ?? -1) >= revision) return { changed: false, state, id }
  pending.set(id, { id, revision })
  const next = createSeoSnapshotState({ ...state,
    records: state.records.filter(row => row.id !== id), pendingRemovals: [...pending.values()] })
  return { changed: true, state: next, id }
}

// Only a trusted mutation producer may invoke this. Adapter must durably remove the public
// page, update the affected catalog/sitemap and revoke/purge all relevant cached variants.
// CAS protects against a simultaneous scheduled sync. A failed purge is NOT success.
export async function runSeoInvalidation({ store, event }) {
  for (let attempt = 0; attempt < 3; attempt++) {
    const current = await store.read()
    if (!current || typeof current.version !== 'string' || !current.version) throw new TypeError('Invalid stored version')
    const result = invalidateSeoStory(current.state, event)
    if (!result.changed) return { status: 'already-applied', id: result.id }
    const published = await store.publish({ expectedVersion: current.version, state: result.state,
      affectedPrefixes: [result.id.slice(0, 2)], urgentRemoval: result.id })
    if (published === true) return { status: 'removed', id: result.id }
    if (published !== false) throw new Error('SEO publisher returned no confirmation')
  }
  throw new Error('SEO removal conflict; durable retry required')
}
