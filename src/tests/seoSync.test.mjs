import test from 'node:test'
import assert from 'node:assert/strict'
import { createSeoSnapshotState } from '../seo/seoSnapshotState.js'
import { applyFullSeoSnapshot, applySeoChanges, changedSeoPrefixes } from '../seo/seoChangeSet.js'
import { invalidateSeoStory, runSeoInvalidation } from '../seo/seoInvalidation.js'
import { runSeoSync } from '../seo/seoSyncRunner.js'

const DAY = 86400000
const A = 'aa000000-0000-4000-8000-000000000001'
const B = 'bb000000-0000-4000-8000-000000000002'
const row = (id = A, title = 'Story') => ({ id, title, language: 'km', eligible: true, description: 'secret' })
const full = (records = [row()], through = 10) => applyFullSeoSnapshot(createSeoSnapshotState(), { through, records, complete: true, now: DAY })
const upsert = (revision, id = A, title = 'New title') => ({ revision, id, kind: 'upsert', record: row(id, title) })
const delta = (state, changes, through = 20) => applySeoChanges(state, { from: state.cursor, through, changes, complete: true, now: 8 * DAY })
function storeFor(state, { conflict = false } = {}) {
  let version = 1, locked = false
  const calls = []
  const store = {
    calls,
    read: async () => ({ state, version: String(version) }),
    withSyncLock: async fn => {
      if (locked) return { status: 'busy' }
      locked = true
      try { return await fn() } finally { locked = false }
    },
    publish: async input => {
      calls.push(input)
      if (conflict || input.expectedVersion !== String(version)) return false
      state = input.state; version++; return true
    },
  }
  return store
}

test('complete full sync stores only approved fields and bounded state', () => {
  const state = full([row(B), row(A)])
  assert.equal(state.cursor, 10)
  assert.deepEqual(state.records.map(x => x.id), [A, B])
  assert.deepEqual(Object.keys(state.records[0]), ['id', 'title', 'language'])
  assert.throws(() => full([row(), row()]), /Duplicate/)
  assert.throws(() => full([{ ...row(), eligible: false }]), /eligible/)
  assert.throws(() => applyFullSeoSnapshot(state, { through: 9, records: [], complete: true, now: 8 * DAY }), /stale/)
  assert.throws(() => createSeoSnapshotState({ records: [row()] }), /Full sync/)
})
test('weekly delta applies only ordered changed records and reports changed shards', () => {
  const before = full()
  const after = delta(before, [upsert(11), upsert(12, B)])
  assert.deepEqual(after.records.map(x => x.title), ['New title', 'New title'])
  assert.deepEqual(changedSeoPrefixes(before, after), ['aa', 'bb'])
  assert.deepEqual(changedSeoPrefixes(after, after), [])
  assert.equal(after.lastFull, DAY)
  assert.equal(after.lastIncremental, 8 * DAY)
  assert.throws(() => delta(before, [upsert(12), upsert(11)]), /Unordered/)
  assert.throws(() => delta(before, [{ ...upsert(11), id: B }]), /mismatch/)
  assert.throws(() => applySeoChanges(before, { from: 9, through: 20, changes: [], complete: true, now: 8 * DAY }), /stale/)
})
test('urgent removal suppresses older upsert and stale full snapshot', () => {
  const initial = full([row(A), row(B)])
  const removed = invalidateSeoStory(initial, { id: A, revision: 30, kind: 'private' }).state
  assert.equal(removed.cursor, 10)
  assert.deepEqual(removed.records.map(x => x.id), [B])
  assert.equal(invalidateSeoStory(removed, { id: A, revision: 30, kind: 'private' }).changed, false)
  const older = delta(removed, [upsert(11)], 20)
  assert.deepEqual(older.records.map(x => x.id), [B])
  const fresh = applyFullSeoSnapshot(removed, { through: 20, records: [row(A), row(B)], complete: true, now: 31 * DAY })
  assert.deepEqual(fresh.records.map(x => x.id), [B])
  assert.equal(fresh.pendingRemovals.length, 1)
  const caughtUp = delta(older, [{ revision: 30, id: A, kind: 'remove' }], 30)
  assert.equal(caughtUp.pendingRemovals.length, 0)
  assert.deepEqual(caughtUp.records.map(x => x.id), [B])
})
test('only a newer authoritative restore can reintroduce a removed title', () => {
  const removed = invalidateSeoStory(full(), { id: A, revision: 15, kind: 'delete' }).state
  const restored = delta(removed, [{ revision: 15, id: A, kind: 'remove' }, upsert(16)], 20)
  assert.equal(restored.records[0].title, 'New title')
  assert.equal(restored.pendingRemovals.length, 0)
  assert.equal(invalidateSeoStory(restored, { id: A, revision: 15, kind: 'delete' }).changed, false)
  assert.throws(() => invalidateSeoStory(restored, { id: A, revision: 21, kind: 'views' }), /Invalid SEO removal/)
})
test('scheduled run skips source entirely until due; reads 500 max, publishes once', async () => {
  const store = storeFor(full())
  let reads = 0
  const source = { readPage: async request => {
    reads++
    assert.equal(request.limit, 500)
    assert.equal(request.mode, 'incremental')
    assert.equal(request.from, 10)
    if (reads === 1) return { through: 20, items: [upsert(11)], complete: false, nextCursor: 'p2' }
    assert.equal(request.cursor, 'p2'); assert.equal(request.through, 20)
    return { through: 20, items: [upsert(12, B)], complete: true, nextCursor: null }
  } }
  assert.deepEqual(await runSeoSync({ store, source, now: 2 * DAY }), { status: 'skip' })
  assert.equal(reads, 0)
  const result = await runSeoSync({ store, source, now: 8 * DAY })
  assert.equal(result.status, 'published'); assert.equal(reads, 2); assert.equal(store.calls.length, 1)
  assert.deepEqual(result.affectedPrefixes, ['aa', 'bb'])
})
test('incomplete, inconsistent and oversized source pages never publish', async () => {
  for (const bad of [
    { through: 20, items: [], complete: false, nextCursor: 'p2' },
    { through: 20, items: Array(501).fill(upsert(11)), complete: true, nextCursor: null },
    { through: 20, items: [], complete: true, nextCursor: 'p2' },
  ]) {
    const store = storeFor(full())
    await assert.rejects(runSeoSync({ store, source: { readPage: async () => bad }, now: 8 * DAY }))
    assert.equal(store.calls.length, 0)
  }
  const store = storeFor(full()); let reads = 0
  await assert.rejects(runSeoSync({ store, source: { readPage: async () => ++reads === 1
    ? { through: 20, items: [upsert(11)], complete: false, nextCursor: 'p2' }
    : { through: 21, items: [], complete: true, nextCursor: null } }, now: 8 * DAY }))
  assert.equal(store.calls.length, 0)
})
test('monthly full sync uses authoritative snapshot and supports empty result', async () => {
  const store = storeFor(full())
  const result = await runSeoSync({ store, now: 31 * DAY, source: { readPage: async req => {
    assert.equal(req.mode, 'full'); return { through: 20, items: [], complete: true, nextCursor: null }
  } } })
  assert.equal(result.count, 0); assert.deepEqual(result.affectedPrefixes, ['aa'])
})
test('publication conflict does not overwrite newer state; urgent removal retry bounded', async () => {
  const store = storeFor(full(), { conflict: true })
  const result = await runSeoSync({ store, now: 8 * DAY, source: { readPage: async () => ({ through: 20, items: [], complete: true, nextCursor: null }) } })
  assert.equal(result.status, 'conflict')
  assert.equal((await store.read()).state.cursor, 10)
  await assert.rejects(runSeoInvalidation({ store, event: { id: A, revision: 15, kind: 'delete' } }), /durable retry/)
  assert.equal(store.calls.length, 4)
})
test('urgent removal publishes affected shard and repeated event is idempotent', async () => {
  const store = storeFor(full())
  const event = { id: A, revision: 15, kind: 'admin-disable' }
  assert.equal((await runSeoInvalidation({ store, event })).status, 'removed')
  assert.equal(store.calls[0].urgentRemoval, A)
  assert.deepEqual(store.calls[0].affectedPrefixes, ['aa'])
  assert.equal((await runSeoInvalidation({ store, event })).status, 'already-applied')
  assert.equal(store.calls.length, 1)
})
test('initial sync creates a full snapshot; concurrent scheduled job is skipped', async () => {
  const store = storeFor(createSeoSnapshotState())
  let release
  const wait = new Promise(resolve => { release = resolve })
  const first = runSeoSync({ store, now: DAY, source: { readPage: async req => {
    assert.equal(req.mode, 'full'); await wait; return { through: 10, items: [row()], complete: true, nextCursor: null }
  } } })
  assert.deepEqual(await runSeoSync({ store, now: DAY, source: {} }), { status: 'busy' })
  release(); assert.equal((await first).status, 'published')
})
