import test from 'node:test'
import assert from 'node:assert/strict'
import { canRetryMangaStep, retryMangaStep } from './mangaUploadRetry.js'
const failure = (status, code) => Object.assign(new Error(code), { status, code })
const noWait = async () => {}
test('retry identical operation, stop after success', async () => {
  let calls = 0, retries = 0
  const blob = new Blob(['same bytes'])
  const put = async (file) => { assert.equal(file, blob); if (++calls === 1) throw failure(0, 'MANGA_DIRECT_PUT_NETWORK_ERROR'); return 'ok' }
  assert.equal(await retryMangaStep(() => put(blob), { stage: 'put', sleep: noWait, onRetry: () => retries++ }), 'ok')
  assert.equal(calls, 2); assert.equal(retries, 1)
})
test('bounded retry, no endless loop', async () => {
  let calls = 0
  await assert.rejects(retryMangaStep(async () => { calls++; throw failure(503, 'HTTP_503') }, { stage: 'put', sleep: noWait }), { code: 'HTTP_503' })
  assert.equal(calls, 3)
})
test('never retry init, permission, expiry, validation or unknown network errors', () => {
  assert.equal(canRetryMangaStep(failure(503, 'HTTP_503'), 'init'), false)
  for (const status of [400, 401, 403, 404, 410, 413, 415, 422]) assert.equal(canRetryMangaStep(failure(status, 'HTTP_ERROR'), 'put'), false)
  assert.equal(canRetryMangaStep(failure(0, 'UNKNOWN'), 'put'), false)
  assert.equal(canRetryMangaStep(failure(503, 'MANGA_DIRECT_UNAVAILABLE'), 'finalize'), false)
})
test('finalize may retry the same token only for transient failure or processing conflict', async () => {
  let calls = 0
  const token = 'same-token'
  const finalize = async (value) => { assert.equal(value, token); if (++calls < 3) throw failure(409, 'MANGA_DEVICE_SESSION_PROCESSING'); return {status:'done'} }
  assert.deepEqual(await retryMangaStep(() => finalize(token), {stage:'finalize',sleep:noWait}), {status:'done'})
  assert.equal(calls, 3)
  assert.equal(canRetryMangaStep(failure(409, 'MANGA_DEVICE_SESSION_LEASE_LOST'), 'finalize'), false)
  assert.equal(canRetryMangaStep(failure(0, 'MANGA_DIRECT_DEVICE-PARTS/FINALIZE_NETWORK_ERROR'), 'finalize'), true)
})
test('cancel during delay does not run another request', async () => {
  const controller = new AbortController(); let calls = 0
  await assert.rejects(retryMangaStep(async () => {calls++; throw failure(408,'TIMEOUT')}, {stage:'put',signal:controller.signal,sleep:async () => controller.abort()}), {name:'AbortError'})
  assert.equal(calls, 1)
})
test('no retry after abort before operation', async () => {
  const controller = new AbortController(); controller.abort()
  await assert.rejects(retryMangaStep(() => assert.fail('unexpected request'), {stage:'put',signal:controller.signal}), {name:'AbortError'})
})
