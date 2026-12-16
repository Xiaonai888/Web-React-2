import { MANGA_DEVICE_POLICY, createMangaDeviceError } from './mangaDeviceFirstPolicy.js'

const MAX_HEIC_INTERMEDIATE_BYTES = 24 * 1024 * 1024
const HEIC_BRANDS = new Set(['heic', 'heix', 'hevc', 'hevx', 'heim', 'heis', 'hevm', 'hevs'])
const HEIF_BRANDS = new Set(['mif1', 'msf1'])
const HEIC_TYPES = new Set(['image/heic', 'image/heif'])
const fail = (code, message) => createMangaDeviceError(code, message)

function checkAbort(signal) {
  if (signal?.aborted) throw new DOMException('Manga device processing was canceled', 'AbortError')
}

function sourceType(bytes, file) {
  const ascii = (offset, count) => String.fromCharCode(...bytes.subarray(offset, offset + count))
  if (bytes.length >= 3 && bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255) return 'image/jpeg'
  if (bytes.length >= 8 && [137, 80, 78, 71, 13, 10, 26, 10].every((value, i) => bytes[i] === value)) return 'image/png'
  if (bytes.length >= 12 && ascii(0, 4) === 'RIFF' && ascii(8, 4) === 'WEBP') return 'image/webp'
  if (bytes.length >= 16 && ascii(4, 4) === 'ftyp') {
    const length = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength).getUint32(0)
    if (length >= 16) {
      const brands = [ascii(8, 4)]
      for (let offset = 16; offset + 4 <= Math.min(length, bytes.length); offset += 4) brands.push(ascii(offset, 4))
      if (brands.some(brand => HEIC_BRANDS.has(brand))) return 'image/heic'
      // mif1/msf1 alone is generic HEIF; only accept when explicitly identified.
      const declared = String(file.type || '').toLowerCase()
      if (!brands.some(brand => brand === 'avif' || brand === 'avis') &&
          brands.some(brand => HEIF_BRANDS.has(brand)) &&
          (HEIC_TYPES.has(declared) || /\.hei[cf]$/i.test(file.name || ''))) return 'image/heif'
    }
  }
  return ''
}

// Standard images are never decoded, resized or re-encoded here. Correct only
// missing/incorrect MIME metadata using the actual bytes selected by the author.
export async function normalizeMangaSourceFile(file, signal) {
  checkAbort(signal)
  if (!(file instanceof Blob) || file.size < 16 || file.size > MANGA_DEVICE_POLICY.inputMaxBytes) {
    throw fail('DEVICE_INPUT_SIZE_UNSUPPORTED', 'Manga source image must be 5 MB or smaller')
  }
  const bytes = new Uint8Array(await file.slice(0, 256).arrayBuffer())
  checkAbort(signal)
  const mimeType = sourceType(bytes, file)
  if (!mimeType) throw fail('DEVICE_INPUT_FORMAT_UNSUPPORTED', 'Choose a valid JPEG, PNG, WebP, HEIC or HEIF image')
  if (file instanceof File && file.type === mimeType) return file
  const extension = {'image/jpeg':'jpg', 'image/png':'png', 'image/webp':'webp', 'image/heic':'heic', 'image/heif':'heif'}[mimeType]
  const name = String(file.name || 'manga-page').replace(/\.[^.]+$/, '')
  return new File([file], `${name}.${extension}`, { type: mimeType, lastModified: file.lastModified || Date.now() })
}

const loadHeicConverter = async () => (await import('heic-to')).heicTo

// Use the native image decoder first, including Safari's native HEIC support.
// Only a confirmed HEIC decode failure can invoke the existing local converter.
// The intermediate is not uploaded and is not subjected to the 5 MB source cap.
export async function readMangaSource(file, readImage, signal, { loadConverter = loadHeicConverter } = {}) {
  checkAbort(signal)
  try {
    return { loaded: await readImage(file, signal), encodingSource: file }
  } catch (error) {
    checkAbort(signal)
    if (!HEIC_TYPES.has(file.type) || error?.code !== 'MANGA_DEVICE_DECODE_FAILED') throw error
  }
  let converted
  try {
    const convert = await loadConverter()
    checkAbort(signal)
    // Preserve the previous HEIC compatibility behavior (JPEG intermediate).
    // The actual Manga output is still encoded only by the single part encoder.
    const blob = await convert({ blob: file, type: 'image/jpeg', quality: 0.9 })
    checkAbort(signal)
    if (!(blob instanceof Blob) || blob.size < 16 || blob.size > MAX_HEIC_INTERMEDIATE_BYTES) {
      throw fail('MANGA_DEVICE_HEIC_INTERMEDIATE_INVALID', 'Converted HEIC exceeds the device preparation budget or is empty')
    }
    const bytes = new Uint8Array(await blob.slice(0, 3).arrayBuffer())
    checkAbort(signal)
    if (bytes[0] !== 255 || bytes[1] !== 216 || bytes[2] !== 255) {
      throw fail('MANGA_DEVICE_HEIC_INTERMEDIATE_INVALID', 'HEIC conversion did not produce a JPEG image')
    }
    converted = new File([blob], 'manga-heic-source.jpg', { type: 'image/jpeg', lastModified: file.lastModified || Date.now() })
  } catch (error) {
    checkAbort(signal)
    if (error?.name === 'AbortError' || error?.code === 'MANGA_DEVICE_HEIC_INTERMEDIATE_INVALID') throw error
    throw fail('HEIC_CONVERSION_FAILED', 'This HEIC/HEIF image could not be converted on this device. Choose JPEG or PNG and retry.')
  }
  return { loaded: await readImage(converted, signal), encodingSource: converted }
}
