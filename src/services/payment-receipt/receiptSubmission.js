import { prepareReceiptImage } from './receiptImage.js'
import { scanReceiptLocally } from './receiptOcr.js'
// Future authenticated API adapter contract (not implemented by this batch):
// begin({conversationId, contentType, byteSize, submissionId}) -> {uploadUrl, objectKey, headers}
// finish({submissionId, objectKey, ocr}) -> server receipt status
// Server MUST bind ticket to user/conversation/campaign, validate R2 object metadata,
// prevent replay, and treat every OCR field as untrusted. No auto-approval here.
export async function submitPaymentReceipt({ file, conversationId, api, signal, onProgress, scan = true, submissionId = globalThis.crypto?.randomUUID?.() }) {
  if (!conversationId || !submissionId || typeof api?.begin !== 'function' || typeof api?.finish !== 'function') throw new Error('RECEIPT_API_NOT_READY')
  const notify = (stage, extra) => { try { onProgress?.({ stage, ...extra }) } catch {} }
  const ensure = () => { if (signal?.aborted) throw new Error('RECEIPT_CANCELLED') }
  ensure(); notify('preparing')
  const blob = await prepareReceiptImage(file)
  ensure(); notify('scanning')
  const ocr = scan ? await scanReceiptLocally(blob, { signal, onProgress: p => notify('scanning', { ocr: p }) }) : { fields: {}, warnings: ['OCR_SKIPPED'], status: 'needs_review', trusted: false, confidence: null }
  ensure(); notify('authorizing')
  const ticket = await api.begin({ conversationId, contentType: blob.type, byteSize: blob.size, submissionId })
  // Only accept a direct HTTPS R2 S3 endpoint. No backend proxy/fallback.
  const url = new URL(ticket.uploadUrl)
  if (url.protocol !== 'https:' || !/^[a-f0-9]{32}\.r2(?:\.(?:eu|fedramp))?\.cloudflarestorage\.com$/i.test(url.hostname) || url.username || url.password || url.port || !ticket.objectKey || !url.searchParams.has('X-Amz-Signature')) throw new Error('RECEIPT_INVALID_R2_TICKET')
  ensure(); notify('uploading')
  const headers = new Headers(ticket.headers || {})
  headers.set('Content-Type', blob.type)
  const res = await fetch(url.href, { method: 'PUT', body: blob, headers, signal, credentials: 'omit', redirect: 'error', cache: 'no-store' })
  if (!res.ok) throw new Error('RECEIPT_R2_UPLOAD_FAILED')
  ensure(); notify('submitting')
  // JSON metadata only. Never send blob, base64, raw OCR text, or signed URL to Render.
  const receipt = await api.finish({ submissionId, objectKey: ticket.objectKey, ocr: { fields: ocr.fields, warnings: ocr.warnings, status: ocr.status, confidence: ocr.confidence, trusted: false } })
  notify('submitted')
  return receipt
}
