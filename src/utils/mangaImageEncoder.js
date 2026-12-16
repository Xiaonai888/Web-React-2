import { createMangaDeviceError } from './mangaDeviceFirstPolicy.js'

export const MANGA_OUTPUT_FORMATS = Object.freeze({
  'image/webp': 'webp',
  'image/jpeg': 'jpg',
  'image/png': 'png',
})

const capability = new Map()
const EXPORT_TIMEOUT_MS = 30000

function failure(code, message) {
  return createMangaDeviceError(code, message)
}

function abortError() {
  return new DOMException('Manga device processing was canceled', 'AbortError')
}

function checkAbort(signal) {
  if (signal?.aborted) throw abortError()
}

// Only a confirmed format mismatch is cached as unsupported. A null Blob,
// exception, or timeout does not prove the browser lacks the format.
export async function nativeMangaBlob(canvas, mimeType, quality, signal) {
  checkAbort(signal)
  if (!Object.hasOwn(MANGA_OUTPUT_FORMATS, mimeType)) {
    throw failure('MANGA_DEVICE_FORMAT_INVALID', 'Unsupported Manga output format')
  }
  if (typeof canvas.toBlob !== 'function') {
    throw failure('MANGA_DEVICE_FORMAT_UNSUPPORTED', 'Canvas image export is unavailable')
  }
  const blob = await new Promise((resolve, reject) => {
    let settled = false
    let timer
    const finish = (error, result) => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      signal?.removeEventListener('abort', onAbort)
      if (error) reject(error)
      else resolve(result)
    }
    const onAbort = () => finish(abortError())
    signal?.addEventListener('abort', onAbort, { once: true })
    if (signal?.aborted) return onAbort()
    timer = setTimeout(() => finish(failure('MANGA_DEVICE_ENCODE_TIMEOUT', 'Manga image encoding timed out. Retry this page.')), EXPORT_TIMEOUT_MS)
    try {
      canvas.toBlob((value) => finish(null, value), mimeType, quality)
    } catch {
      finish(failure('MANGA_DEVICE_ENCODE_RESOURCE', 'This device could not encode the Manga part'))
    }
  })
  checkAbort(signal)
  if (!blob || !blob.size) throw failure('MANGA_DEVICE_ENCODE_RESOURCE', 'Manga encoder returned no image')
  if (blob.type !== mimeType) {
    throw failure('MANGA_DEVICE_FORMAT_UNSUPPORTED', `This browser cannot export ${mimeType}`)
  }
  const bytes = new Uint8Array(await blob.slice(0, 16).arrayBuffer())
  checkAbort(signal)
  const ascii = (offset, length) => String.fromCharCode(...bytes.subarray(offset, offset + length))
  const valid = mimeType === 'image/webp'
    ? bytes.length >= 12 && ascii(0, 4) === 'RIFF' && ascii(8, 4) === 'WEBP'
    : mimeType === 'image/jpeg'
      ? bytes.length >= 3 && bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255
      : bytes.length >= 8 && [137, 80, 78, 71, 13, 10, 26, 10].every((v, i) => bytes[i] === v)
  if (!valid || blob.size < 32) {
    throw failure('MANGA_DEVICE_ENCODE_INVALID', 'Manga encoder returned an invalid image header')
  }
  return blob
}

export async function supportsMangaFormat(mimeType, signal) {
  checkAbort(signal)
  if (capability.has(mimeType)) return capability.get(mimeType)
  const canvas = document.createElement('canvas')
  canvas.width = 2
  canvas.height = 2
  try {
    const context = canvas.getContext('2d')
    if (!context) throw failure('MANGA_DEVICE_CANVAS_UNAVAILABLE', 'Canvas is not available on this device')
    context.fillStyle = '#ffffff'
    context.fillRect(0, 0, 2, 2)
    await nativeMangaBlob(canvas, mimeType, 0.9, signal)
    capability.set(mimeType, true)
    return true
  } catch (error) {
    if (error?.code !== 'MANGA_DEVICE_FORMAT_UNSUPPORTED') throw error
    capability.set(mimeType, false)
    return false
  } finally {
    canvas.width = 0
    canvas.height = 0
  }
}

// A source with a possible alpha channel is kept lossless if WebP is unavailable.
// Do not scan/decode the entire image a second time to classify transparency.
export async function mangaSourceMayHaveAlpha(file) {
  const bytes = new Uint8Array(await file.slice(0, 65536).arrayBuffer())
  const ascii = (offset, length) => String.fromCharCode(...bytes.subarray(offset, offset + length))
  if (bytes.length >= 3 && bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255) return false
  if (bytes.length >= 33 && [137, 80, 78, 71, 13, 10, 26, 10].every((v, i) => bytes[i] === v) && ascii(12, 4) === 'IHDR') {
    const color = bytes[25]
    if (color === 4 || color === 6) return true
    if (![0, 2, 3].includes(color)) return true
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
    for (let offset = 33; offset + 8 <= bytes.length;) {
      const length = view.getUint32(offset)
      const chunk = ascii(offset + 4, 4)
      if (chunk === 'tRNS') return true
      if (chunk === 'IDAT') return false // tRNS must precede IDAT
      const next = offset + 12 + length
      if (next > bytes.length) return true
      offset = next
    }
    return true
  }
  if (bytes.length >= 25 && ascii(0, 4) === 'RIFF' && ascii(8, 4) === 'WEBP') {
    const chunk = ascii(12, 4)
    if (chunk === 'VP8X') return Boolean(bytes[20] & 0x10)
    if (chunk === 'VP8 ') return false
    if (chunk === 'VP8L' && bytes[20] === 0x2f) return Boolean(bytes[24] & 0x10)
  }
  return true
}

export async function mangaFormatCandidates(file, signal) {
  checkAbort(signal)
  const alpha = await mangaSourceMayHaveAlpha(file)
  checkAbort(signal)
  return alpha ? ['image/webp', 'image/png'] : ['image/webp', 'image/jpeg', 'image/png']
}

// A specific format mismatch can invalidate a previously positive capability
// probe. Other errors must not change the selected format.
export function markMangaFormatUnsupported(mimeType) {
  // A full-size canvas mismatch may be size-specific. Re-probe on the next page.
  capability.delete(mimeType)
}

export function mangaQualities(mimeType, webpQualities) {
  if (mimeType === 'image/png') return [null]
  if (mimeType === 'image/jpeg') return [0.92, 0.88, 0.85]
  return webpQualities
}
