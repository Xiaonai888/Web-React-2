import test from 'node:test'
import assert from 'node:assert/strict'

import {
  selectStories,
} from '../src/services/smartDistribution/ranking.js'

const now = Date.UTC(2026, 11, 23)

const pool = Array.from(
  { length: 100 },
  (_, i) => ({
    id: String(i + 1),
    main_genre: 'romance',
    tags: ['drama'],
    story_type: 'novel',
  })
)

test('Ranking respects requested limit', () => {
  const result = selectStories({
    pool,
    limit: 10,
    now,
  })

  assert.equal(result.length, 10)
})

test('Ranking never returns duplicate stories', () => {
  const result = selectStories({
    pool: [...pool, ...pool],
    limit: 48,
    now,
  })

  assert.equal(
    new Set(result.map(s => s.id)).size,
    result.length
  )
})

test('Ranking excludes reserved stories', () => {
  const result = selectStories({
    pool,
    reserved: new Set(['1', '2', '3']),
    limit: 48,
    now,
  })

  assert.ok(
    result.every(
      s => !['1', '2', '3'].includes(s.id)
    )
  )
})

test('Ranking respects maximum response size', () => {
  const result = selectStories({
    pool,
    limit: 1000,
    now,
  })

  assert.equal(result.length, 48)
})

test('Ranking excludes active cooling stories', () => {
  const result = selectStories({
    pool: [pool[0]],
    states: {
      '1': {
        status: 'cooling',
        nextTestAt: now + 86400000,
      },
    },
    now,
  })

  assert.equal(result.length, 0)
})

test('Expired cooling allows retesting', () => {
  const result = selectStories({
    pool: [pool[0]],
    states: {
      '1': {
        status: 'cooling',
        nextTestAt: now - 1000,
      },
    },
    now,
  })

  assert.equal(result.length, 1)
})

test('Repeated impressions trigger reader cooling', () => {
  const result = selectStories({
    pool: [pool[0]],
    seen: {
      '1': {
        at: now,
        events: ['a', 'b', 'c'],
      },
    },
    now,
  })

  assert.equal(result.length, 0)
})

test('Reader cooling expires after seven days', () => {
  const result = selectStories({
    pool: [pool[0]],
    seen: {
      '1': {
        at: now - 8 * 86400000,
        events: ['a', 'b', 'c'],
      },
    },
    now,
  })

  assert.equal(result.length, 1)
})

test('Ranking is stable within the same rotation slot', () => {
  const first = selectStories({ pool, now })
  const second = selectStories({ pool, now })

  assert.deepEqual(first, second)
})

test('Empty pool returns an empty result', () => {
  assert.deepEqual(
    selectStories({ pool: [], now }),
    []
  )
})
