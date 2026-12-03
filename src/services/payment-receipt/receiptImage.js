export const RECEIPT_MAX_BYTES = 3 * 1024 * 1024
const INPUT_MAX = 20 * 1024 * 1024
const MAX_PIXELS = 24_000_000
const TYPES = new Set(['image/jpeg', 'image/png', 'image/webp'])
const ascii = (b, i, s) => [...s].every((c, j) => b[i + j] === c.charCodeAt(0))
export async function validateReceiptImage(file) {
  if (!(file instanceof Blob) || !TYPES.has(file.type) || file.size < 16 || file.size > INPUT_MAX) throw new Error('RECEIPT_INVALID_IMAGE')
  const b = new Uint8Array(await file.slice(0, 16).arrayBuffer())
  const valid = file.type === 'image/jpeg' ? b[0] === 255 && b[1] === 216 && b[2] === 255 : file.type === 'image/png' ? [137,80,78,71,13,10,26,10].every((v,i) => b[i] === v) : ascii(b,0,'RIFF') && ascii(b,8,'WEBP')
  if (!valid) throw new Error('RECEIPT_INVALID_IMAGE')
}
const encode = (canvas, type, quality) => new Promise((resolve, reject) => canvas.toBlob(b => b ? resolve(b) : reject(new Error('RECEIPT_ENCODE_FAILED')), type, quality))
async function decode(file) {
  if (typeof createImageBitmap === 'function') {
    try { const image = await createImageBitmap(file); return { image, release: () => image.close() } } catch {}
  }
  const url = URL.createObjectURL(file)
  try {
    const image = new Image()
    await new Promise((resolve, reject) => { image.onload = resolve; image.onerror = () => reject(new Error('RECEIPT_DECODE_FAILED')); image.src = url })
    return { image, release: () => URL.revokeObjectURL(url) }
  } catch (e) { URL.revokeObjectURL(url); throw e }
}
// Local re-encode strips embedded metadata and caps dimensions/size.
// No original-image fallback, no network, no server processing.
export async function prepareReceiptImage(file) {
  await validateReceiptImage(file)
  const { image, release } = await decode(file)
  const canvas = document.createElement('canvas')
  try {
    const width = image.naturalWidth || image.width, height = image.naturalHeight || image.height
    if (!width || !height || width * height > MAX_PIXELS) throw new Error('RECEIPT_IMAGE_TOO_LARGE')
    const ctx = canvas.getContext('2d', { alpha: false })
    if (!ctx) throw new Error('RECEIPT_CANVAS_UNAVAILABLE')
    // Preserve small print where possible. Scale down only as necessary.
    for (const limit of [2400, 2000, 1600, 1280]) {
      const ratio = Math.min(1, limit / Math.max(width, height))
      canvas.width = Math.max(1, Math.round(width * ratio)); canvas.height = Math.max(1, Math.round(height * ratio))
      ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, canvas.width, canvas.height)
      ctx.drawImage(image, 0, 0, canvas.width, canvas.height)
      for (const quality of [0.94, 0.86, 0.76]) {
        const blob = await encode(canvas, 'image/jpeg', quality)
        if (blob.size <= RECEIPT_MAX_BYTES && blob.type === 'image/jpeg') return blob
      }
    }
    throw new Error('RECEIPT_COMPRESSION_FAILED')
  } finally { canvas.width = canvas.height = 1; release() }
}
