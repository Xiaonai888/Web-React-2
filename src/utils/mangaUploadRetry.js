// Retry only the same signed PUT or the same idempotent finalize token.
// Never restart device processing or issue another init automatically.
const NETWORK_CODES = new Set([
  'MANGA_DIRECT_PUT_NETWORK_ERROR', 'MANGA_DIRECT_PUT_TIMEOUT',
  'MANGA_DIRECT_DEVICE-PARTS/FINALIZE_NETWORK_ERROR',
  'MANGA_DIRECT_DEVICE-PARTS/FINALIZE_TIMEOUT',
])
export function canRetryMangaStep(error, stage) {
  if (!['put', 'finalize'].includes(stage) || error?.name === 'AbortError' || error?.code === 'MANGA_DIRECT_ABORTED') return false
  if (['MANGA_DIRECT_INVALID_RESPONSE', 'MANGA_DIRECT_DISABLED', 'MANGA_DIRECT_UNAVAILABLE', 'MANGA_DEVICE_PARTS_DISABLED', 'MANGA_SERVER_PROCESSING_RETIRED'].includes(error?.code)) return false
  const status = Number(error?.status || 0)
  if (stage === 'finalize' && status === 409) return error?.code === 'MANGA_DEVICE_SESSION_PROCESSING'
  if (status === 0) return NETWORK_CODES.has(error?.code)
  return [408, 425, 429, 500, 502, 503, 504].includes(status)
}
function checkAbort(signal) {
  if (signal?.aborted) throw new DOMException('Manga upload canceled', 'AbortError')
}
function wait(ms, signal) {
  checkAbort(signal)
  return new Promise((resolve, reject) => {
    const abort = () => { clearTimeout(timer); signal?.removeEventListener('abort', abort); reject(new DOMException('Manga upload canceled', 'AbortError')) }
    const timer = setTimeout(() => { signal?.removeEventListener('abort', abort); resolve() }, ms)
    signal?.addEventListener('abort', abort, { once: true })
    if (signal?.aborted) abort()
  })
}
export async function retryMangaStep(operation, { stage, signal, onRetry, delays = [1500, 4000], sleep = wait } = {}) {
  for (let attempt = 0; ; attempt++) {
    checkAbort(signal)
    try {
      return await operation()
    } catch (error) {
      checkAbort(signal)
      if (attempt >= delays.length || !canRetryMangaStep(error, stage)) throw error
      try { onRetry?.({ stage, attempt: attempt + 2, maxAttempts: delays.length + 1, code: String(error?.code || ''), delayMs: delays[attempt] }) } catch {}
      await sleep(delays[attempt], signal)
    }
  }
}
