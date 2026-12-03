import { parseReceiptText } from './receiptParser.js'
let active = false
const terminate = worker => Promise.resolve().then(() => worker?.terminate()).catch(() => {})
const empty = (reason) => ({ ...parseReceiptText(''), status: 'needs_review', warnings: [reason], confidence: null })
// Called only after a reader selects an image. No image network requests.
export async function scanReceiptLocally(blob, { languages = ['eng', 'khm'], timeoutMs = 15000, onProgress, signal } = {}) {
  if (typeof window === 'undefined' || typeof Worker === 'undefined' || typeof WebAssembly === 'undefined') return empty('OCR_UNAVAILABLE')
  if (active) return empty('OCR_BUSY')
  if (signal?.aborted) return empty('OCR_CANCELLED')
  active = true
  let worker, stopped = false, timer, abortHandler
  const job = (async () => {
    const { createWorker } = await import('tesseract.js')
    if (stopped) return empty('OCR_CANCELLED')
    worker = await createWorker(languages, 1, { logger: m => {
      if (!stopped) { try { onProgress?.({ stage: m.status, progress: m.progress }) } catch {} }
    }, errorHandler: () => {} })
    if (stopped) return empty('OCR_CANCELLED')
    const { data } = await worker.recognize(blob)
    const result = parseReceiptText(data.text)
    const confidence = Number.isFinite(data.confidence) ? data.confidence : null
    // Confidence is an OCR heuristic only, not a payment verification score.
    if (confidence == null || confidence < 80) {
      result.status = 'needs_review'
      result.warnings.push('OCR_LOW_CONFIDENCE')
    }
    return { ...result, confidence }
  })().catch(() => empty('OCR_FAILED')).finally(async () => {
    await terminate(worker)
    active = false
  })
  const deadline = new Promise(resolve => {
    const stop = reason => {
      stopped = true
      // If worker creation is still pending, the job cleans it up on arrival.
      void terminate(worker)
      resolve(empty(reason))
    }
    timer = setTimeout(() => stop('OCR_TIMEOUT'), Math.max(1000, Math.min(60000, timeoutMs)))
    abortHandler = () => stop('OCR_CANCELLED')
    signal?.addEventListener('abort', abortHandler, { once: true })
    if (signal?.aborted) abortHandler()
  })
  try { return await Promise.race([job, deadline]) }
  finally { clearTimeout(timer); signal?.removeEventListener('abort', abortHandler) }
}
