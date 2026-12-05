import test from 'node:test'
import assert from 'node:assert/strict'
import { isIOSBrowser, isPublicRecoveryUrl, isVisibleRecoveryTarget, getRetryDelay } from '../utils/imageRecoveryPolicy.js'
import { createImageRecoveryQueue } from '../utils/imageRecoveryQueue.js'

const phone = { userAgent: 'iPhone Safari', platform: 'iPhone', maxTouchPoints: 5 }
const media = () => ({ matches: false })
const host = 'https://media.example.com'

test('only iOS browsers; preserve desktop, Android, installed apps and unknown mode', () => {
  assert.equal(isIOSBrowser(phone, media), true)
  assert.equal(isIOSBrowser({ userAgent: 'iPad' }, media), true)
  assert.equal(isIOSBrowser({ platform: 'MacIntel', maxTouchPoints: 5 }, media), true)
  assert.equal(isIOSBrowser({ ...phone, standalone: true }, media), false)
  assert.equal(isIOSBrowser(phone, () => ({ matches: true })), false)
  assert.equal(isIOSBrowser(phone), false)
  assert.equal(isIOSBrowser({ userAgent: 'Android Chrome' }, media), false)
  assert.equal(isIOSBrowser({ platform: 'MacIntel', maxTouchPoints: 0 }, media), false)
})
test('only approved unsigned R2 URLs; reject private, signed, insecure and unrelated URLs', () => {
  assert.equal(isPublicRecoveryUrl(`${host}/covers/1.webp`, host), true)
  assert.equal(isPublicRecoveryUrl('https://pub-abc.r2.dev/cover.jpg', ''), true)
  for (const url of [`${host}/a?signature=x`, `${host}/a#x`, `${host}/episode-content/1/manga/a`, `${host}/private/a`, 'http://media.example.com/a', 'https://media.example.com.evil.test/a', 'https://x.r2.cloudflarestorage.com/a', '/assets/a.png', 'blob:abc', 'https://user@media.example.com/a']) assert.equal(isPublicRecoveryUrl(url, host), false, url)
})
test('visible connected nonempty image only; two retry delays', () => {
  const node = { isConnected: true, getBoundingClientRect: () => ({ top: 10, left: 10, right: 100, bottom: 100, width: 90, height: 90 }) }
  assert.equal(isVisibleRecoveryTarget(node, { innerHeight: 600, innerWidth: 320 }), true)
  assert.equal(isVisibleRecoveryTarget(node, { innerHeight: 5, innerWidth: 320 }), false)
  assert.equal(isVisibleRecoveryTarget({ ...node, isConnected: false }, { innerHeight: 600, innerWidth: 320 }), false)
  assert.deepEqual([1, 2, 3].map(getRetryDelay), [1000, 2500, null])
})
function clock() {
  let time = 0; let id = 0; const timers = new Map()
  const setTimer = (fn, ms) => { timers.set(++id, { fn, at: time + ms }); return id }
  const clearTimer = (key) => timers.delete(key)
  const tick = (ms) => { const end = time + ms; while (true) { const next = [...timers].filter(([, v]) => v.at <= end).sort((a,b) => a[1].at - b[1].at)[0]; if (!next) break; timers.delete(next[0]); time = next[1].at; next[1].fn() } time = end }
  return { now: () => time, setTimer, clearTimer, tick }
}
test('queue holds at most three leases and releases on completion or timeout', () => {
  const c = clock(); const q = createImageRecoveryQueue(c); const active = []
  for (let i=0;i<5;i++) q.enqueue({ delay: 1000, canStart: () => true, start: (done) => active.push(done) })
  c.tick(999); assert.equal(active.length, 0)
  c.tick(1); assert.equal(active.length, 3)
  active[0](); assert.equal(active.length, 4)
  c.tick(15000); assert.equal(active.length, 5)
})
test('cancelled jobs, invisible/offline jobs and excess pending jobs do not start', () => {
  const c = clock(); const q = createImageRecoveryQueue(c); let starts=0; let skipped=0
  const job = { delay: 1000, canStart: () => false, start: () => starts++, onSkip: () => skipped++ }
  const cancel = q.enqueue(job); cancel()
  for (let i=0;i<10;i++) assert.equal(typeof q.enqueue(job), 'function')
  assert.equal(q.enqueue(job), null)
  c.tick(1000); assert.equal(starts, 0); assert.equal(skipped, 10)
})
test('rolling budget allows only ten retry starts per minute and resets after expiry', () => {
  const c = clock(); const q = createImageRecoveryQueue(c); let starts=0; let skipped=0
  const job = { delay: 0, canStart: () => true, start: (done) => { starts++; done() }, onSkip: () => skipped++ }
  for (let i=0;i<11;i++) { q.enqueue(job); c.tick(0) }
  assert.equal(starts, 10); assert.equal(skipped, 1)
  c.tick(60000); q.enqueue(job); c.tick(0); assert.equal(starts, 11)
})
