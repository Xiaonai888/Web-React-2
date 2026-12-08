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
export async function uploadCharacterImage(file, kind, { signal, onProgress, token = getAuthToken() } = {}) {
  onProgress?.(0, 'prepare-image')
  active(token, signal)
  const optimized = await prepareCharacterImage(file, kind, signal)
  active(token, signal)

  const saved = await uploadMediaWithFallback({
    file: optimized,
    category: kind === 'profile' ? 'author_character_profile' : 'author_character_gallery',
    token,
    apiBaseUrl: API_BASE_URL,
    signal,
    onProgress,
    assertActive: () => active(token, signal),
  })

  onProgress?.(99, 'verify-result')
  active(token, signal)
  const match = REF.exec(saved.image_url || '')
  if (!match || match[1] !== kind || !validCharacterMedia(saved.media, kind) ||
      !new URL(saved.media.url).pathname.endsWith(new URL(saved.image_url).pathname)) {
    throw Object.assign(new Error('Unable to upload photo. Please try again.'), { code: 'CHARACTER_UPLOAD_RESULT_INVALID' })
  }

  return { ref: saved.image_url, media: saved.media }
}
