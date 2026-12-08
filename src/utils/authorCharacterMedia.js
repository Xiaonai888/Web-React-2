import { API_BASE_URL, getAuthToken } from '../config/api'
import { optimizeImageForUpload } from './imageUploadOptimizer'
import { isActiveReaderSession } from './readerActiveAccount'
import { validCharacterMedia } from './characterPrivateImage'
import { CHARACTER_POLICY } from './authorCharacterRules'
import { uploadMediaWithFallback } from './uploadMediaWithFallback'

const supported = new Set(['image/jpeg', 'image/png', 'image/webp'])
const abortIfNeeded = signal => { if (signal?.aborted) throw new DOMException('Canceled', 'AbortError') }

export async function prepareCharacterImage(file, kind, signal) {
  if (!supported.has(file?.type) || !file.size || file.size > 10 * 1024 * 1024) throw new Error('Choose a JPEG, PNG or WebP image under 10 MB.')
  if (!['profile', 'gallery'].includes(kind)) throw new Error('Invalid image type.')
  const limit = kind === 'profile' ? CHARACTER_POLICY.profileBytes : CHARACTER_POLICY.galleryBytes
  const maxSide = kind === 'profile' ? 768 : 1600
  const optimized = await optimizeImageForUpload(file, { preset: kind === 'profile' ? 'avatar' : 'gallery', force: true, maxSourceBytes: 10 * 1024 * 1024, signal })
  abortIfNeeded(signal)
  const bitmap = await createImageBitmap(optimized.file)
  const canvas = document.createElement('canvas')
  try {
    for (const scale of [1, .85, .7, .55, .4, .3]) {
      abortIfNeeded(signal)
      const ratio = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height)) * scale
      canvas.width = Math.max(1, Math.round(bitmap.width * ratio))
      canvas.height = Math.max(1, Math.round(bitmap.height * ratio))
      const ctx = canvas.getContext('2d')
      if (!ctx) throw new Error('Image compression is unavailable.')
      ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
      for (const quality of [.9, .8, .7, .6, .5]) {
        const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/webp', quality))
        abortIfNeeded(signal)
        if (blob?.type === 'image/webp' && blob.size >= 16 && blob.size <= limit) return new File([blob], 'character.webp', { type: 'image/webp' })
      }
    }
    throw new Error('Unable to compress this image within the storage limit.')
  } finally { bitmap.close(); canvas.width = 0; canvas.height = 0 }
}

// Owner image refresh stays authenticated; upload uses the shared direct uploader.
const ROOT = `${API_BASE_URL}/api/author-characters/media`
function active(token, signal) {
  abortIfNeeded(signal)
  if (!isActiveReaderSession(token)) throw new Error('Author session changed. Please sign in again.')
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

  active(token, signal)
  const match = REF.exec(saved.image_url || '')
  if (!match || match[1] !== kind || !validCharacterMedia(saved.media, kind) ||
      !new URL(saved.media.url).pathname.endsWith(new URL(saved.image_url).pathname)) {
    throw new Error('Unable to upload photo. Please try again.')
  }

  return { ref: saved.image_url, media: saved.media }
}
