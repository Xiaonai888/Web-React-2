import {
  MANGA_DEVICE_POLICY,
  createMangaDeviceError,
  inspectMangaDeviceEligibility,
} from './mangaDeviceFirstPolicy.js'
import { planMangaDeviceCuts } from './mangaDeviceCutPlanner.js'
import { normalizeMangaSourceFile, readMangaSource } from './mangaSourcePreparation.js'
import {
  MANGA_OUTPUT_FORMATS,
  mangaFormatCandidates,
  supportsMangaFormat,
  markMangaFormatUnsupported,
  mangaQualities,
  nativeMangaBlob,
} from './mangaImageEncoder.js'

function ensureNotCanceled(signal) {
  if (signal?.aborted) {
    const error = createMangaDeviceError('MANGA_DEVICE_ABORTED', 'Manga device processing was canceled')
    error.name = 'AbortError'
    throw error
  }
}

function readImage(file, signal) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const image = new Image()
    let settled = false
    let timer
    const finish = (error) => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      image.onload = null
      image.onerror = null
      signal?.removeEventListener('abort', onAbort)
      if (error) {
        image.src = ''
        URL.revokeObjectURL(url)
        reject(error)
      } else resolve({ image, url })
    }
    const onAbort = () => {
      const error = createMangaDeviceError('MANGA_DEVICE_ABORTED', 'Manga device processing was canceled')
      error.name = 'AbortError'
      finish(error)
    }
    image.onload = () => finish()
    image.onerror = () => finish(createMangaDeviceError('MANGA_DEVICE_DECODE_FAILED', 'Cannot decode this Manga image on the device'))
    signal?.addEventListener('abort', onAbort, { once: true })
    if (signal?.aborted) onAbort()
    else {
      timer = setTimeout(() => finish(createMangaDeviceError('MANGA_DEVICE_DECODE_TIMEOUT', 'Manga image decoding timed out')), 30000)
      image.src = url
    }
  })
}

function createCanvas(width, height, readFrequently = false) {
  const canvas = document.createElement('canvas')
  try {
    canvas.width = width
    canvas.height = height
    const context = canvas.getContext('2d', readFrequently ? { willReadFrequently: true } : undefined)
    if (!context) throw new Error('Canvas context unavailable')
    return { canvas, context }
  } catch {
    canvas.width = 0
    canvas.height = 0
    throw createMangaDeviceError('MANGA_DEVICE_ENCODE_RESOURCE', 'This device cannot allocate the Manga canvas')
  }
}

function analyzeImage(image, sourceWidth, sourceHeight, outputWidth, outputHeight) {
  const width = Math.min(220, outputWidth)
  const height = Math.max(1, Math.round(outputHeight * width / outputWidth))
  if (width * height > 2_000_000) return null
  let canvas
  try {
    const created = createCanvas(width, height, true)
    canvas = created.canvas
    const { context } = created
    context.drawImage(image, 0, 0, sourceWidth, sourceHeight, 0, 0, width, height)
    const rgba = context.getImageData(0, 0, width, height).data
    const pixels = new Uint8Array(width * height)
    for (let i = 0, j = 0; i < rgba.length; i += 4, j += 1) {
      pixels[j] = Math.round(rgba[i] * 0.299 + rgba[i + 1] * 0.587 + rgba[i + 2] * 0.114)
    }
    return { pixels, width, height }
  } catch {
    return null
  } finally {
    if (canvas) { canvas.width = 0; canvas.height = 0 }
  }
}

async function encodeSegment({ image, sourceWidth, sourceHeight, outputWidth, outputHeight, segment, mimeType, signal }) {
  ensureNotCanceled(signal)
  const { canvas, context } = createCanvas(outputWidth, segment.height)
  try {
    const sourceTop = segment.top * sourceHeight / outputHeight
    const sourceBottom = (segment.top + segment.height) * sourceHeight / outputHeight
    try {
      context.drawImage(image, 0, sourceTop, sourceWidth,
        Math.min(sourceHeight, sourceBottom) - sourceTop,
        0, 0, outputWidth, segment.height)
    } catch {
      throw createMangaDeviceError('MANGA_DEVICE_ENCODE_RESOURCE', 'This device could not draw the Manga part')
    }
    for (const quality of mangaQualities(mimeType, MANGA_DEVICE_POLICY.qualities)) {
      ensureNotCanceled(signal)
      const blob = await nativeMangaBlob(canvas, mimeType, quality ?? undefined, signal)
      if (blob.size <= MANGA_DEVICE_POLICY.maximumPartBytes) return { blob, quality }
    }
    return null
  } finally {
    canvas.width = 0
    canvas.height = 0
  }
}

async function encodePage({ initialSegments, mimeType, signal, onProgress, ...dimensions }) {
  const queue = initialSegments.map(segment => ({ ...segment }))
  const parts = []
  let totalBytes = 0
  while (queue.length) {
    ensureNotCanceled(signal)
    if (parts.length + queue.length > MANGA_DEVICE_POLICY.maximumParts) {
      throw createMangaDeviceError('MANGA_DEVICE_TOO_MANY_PARTS', 'Manga device output contains too many parts')
    }
    const segment = queue.shift()
    let encoded
    try {
      encoded = await encodeSegment({ ...dimensions, segment, mimeType, signal })
    } catch (error) {
      // Only allocation/draw/empty-output errors may request smaller parts.
      // Timeout, cancellation, invalid bytes, or format mismatch do not loop.
      if (error?.code !== 'MANGA_DEVICE_ENCODE_RESOURCE') throw error
    }
    if (!encoded) {
      if (segment.height < MANGA_DEVICE_POLICY.minimumSplitHeight * 2 + MANGA_DEVICE_POLICY.partOverlap) {
        throw createMangaDeviceError('MANGA_DEVICE_COMPRESSION_FAILED', 'The device cannot compress this Manga part within the size and memory limits')
      }
      const firstHeight = Math.floor(segment.height / 2)
      queue.unshift({ top: segment.top, height: firstHeight }, {
        top: segment.top + firstHeight - MANGA_DEVICE_POLICY.partOverlap,
        height: segment.height - firstHeight + MANGA_DEVICE_POLICY.partOverlap,
      })
      continue
    }
    totalBytes += encoded.blob.size
    if (totalBytes > MANGA_DEVICE_POLICY.maximumOutputBytes) {
      throw createMangaDeviceError('MANGA_DEVICE_OUTPUT_TOO_LARGE', 'Manga device output exceeds the upload budget')
    }
    const partIndex = parts.length
    parts.push({
      partIndex,
      file: new File([encoded.blob], `manga-part-${String(partIndex).padStart(3, '0')}.${MANGA_OUTPUT_FORMATS[mimeType]}`, {
        type: mimeType, lastModified: Date.now(),
      }),
      top: segment.top,
      width: dimensions.outputWidth,
      height: segment.height,
      size: encoded.blob.size,
      quality: encoded.quality,
      mimeType,
    })
    onProgress?.({ stage: 'device_process', processedParts: parts.length, remainingParts: queue.length, mimeType })
  }
  return { parts, totalBytes }
}

export async function prepareMangaDeviceParts(file, { signal, onProgress } = {}) {
  ensureNotCanceled(signal)
  file = await normalizeMangaSourceFile(file, signal)
  const preliminary = inspectMangaDeviceEligibility(file)
  if (!preliminary.eligible) throw createMangaDeviceError(preliminary.reason, 'This Manga image cannot be processed within the device limits')
  if (typeof document === 'undefined' || typeof Image === 'undefined' ||
      typeof URL?.createObjectURL !== 'function' || typeof File === 'undefined') {
    throw createMangaDeviceError('MANGA_DEVICE_BROWSER_UNSUPPORTED', 'This browser cannot process Manga parts')
  }
  const { loaded, encodingSource } = await readMangaSource(file, readImage, signal)
  try {
    ensureNotCanceled(signal)
    const sourceWidth = Number(loaded.image.naturalWidth || 0)
    const sourceHeight = Number(loaded.image.naturalHeight || 0)
    const check = inspectMangaDeviceEligibility(file, sourceWidth, sourceHeight)
    if (!check.eligible) throw createMangaDeviceError(check.reason, 'This Manga image cannot be processed within the device limits')
    const outputWidth = Math.min(MANGA_DEVICE_POLICY.outputWidth, sourceWidth)
    const outputHeight = Math.max(1, Math.round(sourceHeight * outputWidth / sourceWidth))
    const analysis = analyzeImage(loaded.image, sourceWidth, sourceHeight, outputWidth, outputHeight)
    // Preserve the previous safe-cut rule: do not blindly cut through long panels.
    if (!analysis && outputHeight > MANGA_DEVICE_POLICY.maximumPartHeight) {
      throw createMangaDeviceError('MANGA_DEVICE_CUT_ANALYSIS_UNAVAILABLE', 'Safe Manga cuts cannot be determined on this device')
    }
    const initialSegments = planMangaDeviceCuts({ width: outputWidth, height: outputHeight, analysis })
    for (const mimeType of await mangaFormatCandidates(encodingSource, signal)) {
      ensureNotCanceled(signal)
      if (!(await supportsMangaFormat(mimeType, signal))) continue
      try {
        const { parts, totalBytes } = await encodePage({ initialSegments, mimeType, signal, onProgress,
          image: loaded.image, sourceWidth, sourceHeight, outputWidth, outputHeight })
        return { processedBy: 'device', sourceWidth, sourceHeight,
          width: outputWidth, height: outputHeight, fileSize: totalBytes,
          mimeType, partCount: parts.length, parts }
      } catch (error) {
        // No network requests have started. A confirmed unsupported format can
        // restart this page once per candidate; never mix formats in a page.
        if (error?.code !== 'MANGA_DEVICE_FORMAT_UNSUPPORTED') throw error
        markMangaFormatUnsupported(mimeType)
        onProgress?.({ stage: 'device_process', processedParts: 0, remainingParts: initialSegments.length, mimeType, formatFallback: true })
      }
    }
    throw createMangaDeviceError('MANGA_DEVICE_OUTPUT_FORMAT_UNAVAILABLE', 'This device cannot export a supported Manga image format')
  } finally {
    URL.revokeObjectURL(loaded.url)
    loaded.image.src = ''
  }
}
