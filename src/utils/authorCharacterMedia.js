import { API_BASE_URL, getAuthToken } from '../config/api'
import { optimizeImageForUpload } from './imageUploadOptimizer'
import { uploadMediaWithFallback } from './uploadMediaWithFallback'
import { CHARACTER_POLICY } from './authorCharacterRules'

const supported = new Set(['image/jpeg', 'image/png', 'image/webp'])
const noFallback = () => { throw new Error('Cloudflare direct upload is unavailable. No Render upload was attempted.') }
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

export async function uploadCharacterImage(file, kind, { signal, onProgress, token = getAuthToken() } = {}) {
  if (!token || token !== getAuthToken()) throw new Error('Author session changed. Please reopen the page.')
  const optimized = await prepareCharacterImage(file, kind, signal)
  if (token !== getAuthToken()) throw new Error('Author session changed.')
  const result = await uploadMediaWithFallback({ file: optimized, category: kind === 'profile' ? 'author_character_profile' : 'author_character_gallery', token, apiBaseUrl: API_BASE_URL, signal, onProgress, legacyUpload: noFallback })
  const url = String(result.image_url || result.imageUrl || '')
  if (!/^https:\/\/[^\s]+$/i.test(url)) throw new Error('Invalid image URL from Cloudflare upload.')
  return url
}
