import test from 'node:test'
import assert from 'node:assert/strict'
import { matchesReaderTrackingTarget as matches } from '../src/utils/readerTrackingTarget.js'

const storyA = { id: 'A' }
const storyB = { id: 'B' }
const first = { id: 'A1', story_id: 'A' }
const next = { id: 'B1', story_id: 'B' }

test('navigation never pairs the new story route with the previous active episode', () => {
  assert.equal(matches('A', 'A1', storyA, first), true)
  assert.equal(matches('B', 'A1', storyA, first), false)
  assert.equal(matches('B', 'B1', storyA, first), false)
  assert.equal(matches('B', 'B1', storyB, next), true)
})

test('a mixed response cannot attribute a view or progress to a different story', () => {
  assert.equal(matches('B', 'A1', storyB, first), false)
  assert.equal(matches('B', 'B1', storyA, next), false)
})

test('continuous scrolling uses the active episode, even when the initial URL was for A1', () => {
  assert.equal(matches('A', 'A2', storyA, first), false)
  assert.equal(matches('A', 'A2', storyA, { id: 'A2', story_id: 'A' }), true)
})

test('cached entries must identify the story on at least one side', () => {
  assert.equal(matches('A', 'A1', storyA, { id: 'A1' }), true)
  assert.equal(matches('A', 'A1', null, first), true)
  assert.equal(matches('A', 'A1', null, { id: 'A1' }), false)
  assert.equal(matches('B', 'A1', storyA, { id: 'A1' }), false)
})

test('numeric and legacy IDs are compatible', () => {
  assert.equal(matches('17', '22', { story_id: 17 }, { episode_id: 22 }), true)
  assert.equal(matches('17', '22', { id: 17 }, { id: 22, story_id: 18 }), false)
})

test('do not track while data is missing', () => {
  assert.equal(matches('', 'A1', storyA, first), false)
  assert.equal(matches('A', null, storyA, first), false)
  assert.equal(matches('A', 'A1', storyA, null), false)
  assert.equal(matches('A', 'A1', storyA, {}), false)
})
