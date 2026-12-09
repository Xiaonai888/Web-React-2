import { API_BASE_URL, getAuthToken } from '../config/api'
import { optimizeImageForUpload } from './imageUploadOptimizer'
import { isActiveReaderSession } from './readerActiveAccount'
import { validCharacterMedia } from './characterPrivateImage'
import { CHARACTER_POLICY } from './authorCharacterRules'
import { uploadMediaWithFallback } from './uploadMediaWithFallback'

const supported = new Set(['image/jpeg', 'image/png', 'image/webp'])
const abortIfNeeded = signal => { if (signal?.aborted) throw new DOMException('Canceled', 'AbortError') }

export async function prepareCharacterImage(file, kind, signal) {
  if (!supported.has(file?.type) || !file.size || file.size > 10 * 1024 * 1024) throw Object.assign(new Error('Choose a JPEG, PNG or WebP image under 10 MB.'), { code: 'CHARACTER_IMAGE_INPUT_INVALID' })
  if (!['profile', 'gallery'].includes(kind)) throw Object.assign(new Error('Invalid image type.'), { code: 'CHARACTER_IMAGE_KIND_INVALID' })
  const limit = kind === 'profile' ? CHARACTER_POLICY.profileBytes : CHARACTER_POLICY.galleryBytes
  const optimized = await optimizeImageForUpload(file, {
    preset: kind === 'profile' ? 'characterProfile' : 'characterGallery',
    force: true,
    requireWebp: true,
    maxSourceBytes: 10 * 1024 * 1024,
    signal,
  })
  abortIfNeeded(signal)
  if (optimized.file?.type !== 'image/webp' || optimized.file.size < 16 || optimized.file.size > limit) {
    throw Object.assign(new Error('Unable to compress this image within the storage limit.'), { code: 'CHARACTER_COMPRESSION_LIMIT' })
  }
  return optimized.file
}

// Owner image refresh stays authenticated; upload uses the shared direct uploader.
const ROOT = `${API_BASE_URL}/api/author-characters/media`
function active(token, signal) {
  abortIfNeeded(signal)
  if (!isActiveReaderSession(token)) throw Object.assign(new Error('Author session changed. Please sign in again.'), { code: 'CHARACTER_SESSION_CHANGED' })
}
async function privateRequest(path, body, { signal, token = getAuthToken() } = {}) {
  active(token, signal)
  const response = await fetch(`${ROOT}/${path}`, { method: 'POST', signal, cache: 'no-store', redirect: 'error', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
  const data = await response.json().catch(() => null)
  active(token, signal)
  if (!response.ok || data?.ok !== true) throw Object.assign(new Error(data?.message || 'Private character media is unavailable.'), { status: response.status, code: data?.code })
  return data
}
const REF = /^https:\/\/character-media\.invalid\/author-characters\/(profile|gallery)\/[A-Za-z0-9_-]{1,128}\/[0-9]{10,17}-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.webp$/
export async function refreshOwnerCharacterMedia(ref, kind, options = {}) {
  if (typeof ref !== 'string' || !ref.startsWith('https://') || ref.length > 2048 || !['profile','gallery'].includes(kind)) throw new Error('Invalid image reference.')
  const data = await privateRequest('grants', { refs: [ref] }, options)
  if (!Array.isArray(data.items) || data.items.length !== 1 || data.items[0].ref !== ref || !validCharacterMedia(data.items[0].media, kind)) throw new Error('Invalid image grant.')
  return data.items[0].media
}

// Stable codes only: never expose the signed URL, signature, token or object key.
function resultError(code) {
  throw Object.assign(new Error(code), { code })
}

export function verifyCharacterUploadResult(saved, kind) {
  if (typeof saved?.image_url !== 'string' || !saved.image_url) resultError('CHARACTER_IMAGE_REF_MISSING')
  const match = REF.exec(saved.image_url)
  if (!match) resultError('CHARACTER_IMAGE_REF_INVALID')
  if (match[1] !== kind) resultError('CHARACTER_IMAGE_KIND_MISMATCH')
  if (!saved.media || typeof saved.media.url !== 'string' || !saved.media.url) resultError('CHARACTER_READ_URL_MISSING')
  if (saved.media.expires_in !== 300) resultError('CHARACTER_READ_EXPIRY_INVALID')
  if (saved.media.url.length > 4096) resultError('CHARACTER_READ_URL_TOO_LONG')
  let url
  try { url = new URL(saved.media.url) } catch { resultError('CHARACTER_READ_URL_INVALID') }
  if (url.protocol !== 'https:' || !/^[a-z0-9-]+\.r2\.cloudflarestorage\.com$/i.test(url.hostname) || url.username || url.password || url.port || url.hash) resultError('CHARACTER_READ_DESTINATION_INVALID')
  if (url.searchParams.get('X-Amz-Algorithm') !== 'AWS4-HMAC-SHA256') resultError('CHARACTER_READ_ALGORITHM_INVALID')
  if (url.searchParams.get('X-Amz-Expires') !== '300') resultError('CHARACTER_READ_SIGNED_EXPIRY_INVALID')
  if (url.searchParams.getAll('X-Amz-Signature').length !== 1 || !/^[0-9a-f]{64}$/i.test(url.searchParams.get('X-Amz-Signature') || '')) resultError('CHARACTER_READ_SIGNATURE_INVALID')
  if (!url.pathname.startsWith('/shadow-character-private-media/')) resultError('CHARACTER_READ_BUCKET_MISMATCH')
  if (!url.pathname.endsWith(new URL(saved.image_url).pathname)) resultError('CHARACTER_OBJECT_PATH_MISMATCH')
  // Retain the original shared security validator; the checks above only explain failures.
  if (!validCharacterMedia(saved.media, kind)) resultError('CHARACTER_READ_GRANT_INVALID')
  return { ref: saved.image_url, media: saved.media }
}

export async function uploadCharacterImage(file, kind, { signal, onProgress, token = getAuthToken(), prepared = false } = {}) {
  onProgress?.(0, 'prepare-image')
  active(token, signal)
  // Prepared files come from the same device optimizer. Recheck format and size.
  const limit = kind === 'profile' ? CHARACTER_POLICY.profileBytes : CHARACTER_POLICY.galleryBytes
  const optimized = prepared && ['profile','gallery'].includes(kind) && file?.type === 'image/webp' && file.size >= 16 && file.size <= limit
    ? file : await prepareCharacterImage(file, kind, signal)
  active(token, signal)

  const saved = await uploadMediaWithFallback({
    file: optimized,
    category: kind === 'profile' ? 'author_character_profile' : 'author_character_gallery',
    token,
    apiBaseUrl: API_BASE_URL,
    signal,
    // Shared uploader's complete means its own response checks passed, not our private grant checks.
    onProgress: (percent, step) => {
      if (step !== 'complete') onProgress?.(percent, step)
    },
    assertActive: () => active(token, signal),
  })

  onProgress?.(99, 'verify-result')
  active(token, signal)
  const result = verifyCharacterUploadResult(saved, kind)
  onProgress?.(100, 'character-verified')
  return result
}
