import { API_BASE_URL, getAuthToken } from '../config/api'
import { optimizeImageForUpload } from './imageUploadOptimizer'
import { isActiveReaderSession } from './readerActiveAccount'
import { validCharacterMedia } from './characterPrivateImage'
import { CHARACTER_POLICY } from './authorCharacterRules'
import { isSignedR2Put } from './webUploadMonitor'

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

// Only character images use this dedicated private transport. Never fall back to public storage.
const ROOT = `${API_BASE_URL}/api/author-characters/media`
function active(token, signal) {
  abortIfNeeded(signal)
  if (!isActiveReaderSession(token)) throw new Error('Author session changed. Please sign in again.')
}
async function privateRequest(path, body, { signal, token = getAuthToken() } = {}) {
  active(token, signal)
  const response = await fetch(`${ROOT}/${path}`, { method: 'POST', signal, cache: 'no-store', redirect: 'error', headers: { Authorization: `Bearer ${getAuthToken()}`, 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
  const data = await response.json().catch(() => null)
  active(token, signal)
  if (!response.ok || data?.ok !== true) throw Object.assign(new Error(data?.message || 'Private character media is unavailable.'), { status: response.status, code: data?.code })
  return data
}
const REF = /^https:\/\/character-media\.invalid\/author-characters\/(profile|gallery)\/[A-Za-z0-9_-]{1,128}\/[0-9]{10,17}-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.webp$/
function uploadDestination(value) {
  if (typeof value !== 'string' || !isSignedR2Put(value, 'PUT')) {
    throw Object.assign(
      new Error('Unable to upload photo. Please try again.'),
      { code: 'CHARACTER_UPLOAD_DESTINATION_INVALID' }
    )
  }

  return value
}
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
  const options = { signal, token }
  const init = await privateRequest('init', { kind, file_size: optimized.size, mime_type: 'image/webp' }, options)
  const url = uploadDestination(init.upload_url)
  if (typeof init.upload_token !== 'string' || !init.upload_token || init.expires_in_seconds !== 300 || init.required_headers?.['Content-Type'] !== 'image/webp' || init.required_headers?.['Cache-Control'] !== 'private, no-store') throw new Error('Invalid private upload session.')
  // Browser uploads bytes directly to R2. No reader Authorization on the presigned PUT.
  onProgress?.(0)
  const result = await fetch(url, { method: 'PUT', body: optimized, signal, credentials: 'omit', redirect: 'error', referrerPolicy: 'no-referrer', headers: { 'Content-Type': 'image/webp', 'Cache-Control': 'private, no-store' } })
  active(token, signal)
  if (!result.ok) throw new Error('Private image upload failed. Please retry.')
  const saved = await privateRequest('finalize', { upload_token: init.upload_token }, options)
  const match = REF.exec(saved.image_url || '')
  if (!match || match[1] !== kind || !validCharacterMedia(saved.media, kind) || new URL(saved.media.url).pathname !== '/character-media' + new URL(saved.image_url).pathname) throw new Error('Invalid private image reference.')
  onProgress?.(100)
  return { ref: saved.image_url, media: saved.media }
}
