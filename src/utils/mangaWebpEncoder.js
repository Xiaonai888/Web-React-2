// Native first. The WASM codec is loaded only when native WebP fails.
const loadWebpCodec = async () => (await import('@jsquash/webp/encode.js')).default

function checkAbort(signal) {
  if (signal?.aborted) {
    throw new DOMException('Manga device processing was canceled', 'AbortError')
  }
}

function nativeBlob(canvas, quality) {
  return new Promise((resolve) => {
    if (typeof canvas.toBlob !== 'function') return resolve(null)
    try {
      canvas.toBlob(resolve, 'image/webp', quality)
    } catch {
      resolve(null)
    }
  })
}

function hasWebpHeader(buffer) {
  const bytes = new Uint8Array(buffer)
  return bytes.length >= 16 &&
    bytes[0] === 82 && bytes[1] === 73 && bytes[2] === 70 && bytes[3] === 70 &&
    bytes[8] === 87 && bytes[9] === 69 && bytes[10] === 66 && bytes[11] === 80
}

export function createMangaWebpEncoder({ loadEncoder = loadWebpCodec } = {}) {
  let nativeUnsupported = false
  let encoderPromise
  // Serialize only software encoding to avoid multiple large RGBA buffers.
  let wasmTail = Promise.resolve()

  function getEncoder() {
    if (!encoderPromise) {
      encoderPromise = Promise.resolve().then(loadEncoder).catch((error) => {
        encoderPromise = undefined
        throw error
      })
    }
    return encoderPromise
  }

  return async function encodeMangaWebp(canvas, quality, signal) {
    checkAbort(signal)

    if (!nativeUnsupported) {
      if (typeof canvas.toBlob !== 'function') {
        nativeUnsupported = true
      } else {
        const blob = await nativeBlob(canvas, quality)
        checkAbort(signal)
        if (blob?.type === 'image/webp' && blob.size >= 16) return blob
        // PNG instead of WebP is definitive format fallback. A null/empty
        // blob can be a transient canvas failure, so do not cache that case.
        if (blob?.size > 0 && blob.type === 'image/png') nativeUnsupported = true
      }
    }

    const job = wasmTail.then(async () => {
      checkAbort(signal)
      try {
        const encode = await getEncoder()
        checkAbort(signal)
        const context = canvas.getContext('2d')
        if (!context) throw new Error('Canvas context unavailable')
        const pixels = context.getImageData(0, 0, canvas.width, canvas.height)
        const buffer = await encode(pixels, {
          quality: Math.max(0, Math.min(100, Math.round(quality * 100))),
          method: 3,
        })
        checkAbort(signal)
        if (!hasWebpHeader(buffer)) throw new Error('Invalid WebP output')
        return new Blob([buffer], { type: 'image/webp' })
      } catch (cause) {
        checkAbort(signal)
        if (cause?.name === 'AbortError') throw cause
        const error = new Error('This device could not export Manga WebP parts using the compatibility encoder', { cause })
        error.code = 'MANGA_DEVICE_WEBP_WASM_FAILED'
        error.stage = 'device_process'
        error.fallbackSafe = false
        throw error
      }
    })
    // A failed or canceled job must not poison the next job.
    wasmTail = job.catch(() => {})
    return job
  }
}

export const encodeMangaWebp = createMangaWebpEncoder()
