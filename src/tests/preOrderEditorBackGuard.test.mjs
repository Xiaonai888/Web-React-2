import test from 'node:test'
import assert from 'node:assert/strict'
import { createPreOrderBackGuard } from '../utils/preOrderEditorBackGuard.js'
function browser() {
  const entries = [{idx: 1}, {idx: 2, key: 'editor'}]
  let index = 1
  const listeners = new Set()
  const win = { location: {href: 'https://example.test/editor'}, history: {
    get state() { return entries[index] },
    pushState(s) { entries.splice(index + 1); entries.push(s); index++ },
    back() { if (index > 0) { index--; for (const fn of listeners) fn() } },
  }, addEventListener(type, fn) { listeners.add(fn) }, removeEventListener(type, fn) { listeners.delete(fn) } }
  return { win, entries, listeners }
}
test('one sentinel, cancel preserves it, release removes it', () => {
  const {win, entries} = browser(); let calls = 0; let released = 0
  const guard = createPreOrderBackGuard(win, ({arm}) => { calls++; arm() })
  guard.arm(); guard.arm(); assert.equal(entries.length, 3)
  assert.equal(win.history.state.idx, 3)
  win.history.back(); assert.equal(calls, 1); assert.equal(win.history.state.idx, 3)
  guard.release(() => released++); assert.equal(released, 1)
  assert.equal(win.history.state.idx, 2); assert.equal(calls, 1)
  guard.dispose()
})
test('clean book back can close without reinserting sentinel', () => {
  const {win} = browser(); let closed = 0
  const guard = createPreOrderBackGuard(win, () => closed++)
  guard.arm(); win.history.back(); assert.equal(closed, 1); assert.equal(win.history.state.idx, 2)
  guard.dispose()
})
test('unarmed release does not navigate back', () => {
  const {win} = browser(); let done = false
  const guard = createPreOrderBackGuard(win, () => assert.fail())
  guard.release(() => done = true); assert.equal(done, true); assert.equal(win.history.state.idx, 2)
  guard.dispose()
})
test('unrelated traversal not intercepted', () => {
  const {win,listeners} = browser(); let calls = 0
  const guard = createPreOrderBackGuard(win, () => calls++)
  guard.arm(); win.location.href = 'https://example.test/other'; win.history.back()
  assert.equal(calls, 0); guard.dispose(); assert.equal(listeners.size, 0)
})
