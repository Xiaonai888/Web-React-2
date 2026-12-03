import { optimizeImageForUpload } from './imageUploadOptimizer'

const MAX_BYTES = 5 * 1024 * 1024
const SOURCE_BYTES = 8 * 1024 * 1024

async function makeBackground(file, signal) {
  const optimized = await optimizeImageForUpload(file, { preset: 'post', maxSourceBytes: SOURCE_BYTES, signal })
  const url = URL.createObjectURL(optimized.file)
  const image = new Image()
  let canvas
  try {
    await new Promise((resolve, reject) => {
      const cleanup = () => { image.onload = null; image.onerror = null; signal.removeEventListener('abort', abort) }
      const abort = () => { cleanup(); image.src = ''; reject(new Error('Upload canceled')) }
      image.onload = () => { cleanup(); resolve() }
      image.onerror = () => { cleanup(); reject(new Error('Unable to read this image')) }
      signal.addEventListener('abort', abort, { once: true })
      if (signal.aborted) abort()
      else image.src = url
    })
    canvas = document.createElement('canvas')
    canvas.width = 1080
    canvas.height = 1920
    const context = canvas.getContext('2d')
    if (!context || !image.naturalWidth || !image.naturalHeight) throw new Error('Image compression is unavailable')
    const scale = Math.max(1080 / image.naturalWidth, 1920 / image.naturalHeight)
    const w = image.naturalWidth * scale
    const h = image.naturalHeight * scale
    context.drawImage(image, (1080 - w) / 2, (1920 - h) / 2, w, h)
    for (const quality of [0.82, 0.76, 0.70, 0.64, 0.58]) {
      if (signal.aborted) throw new Error('Upload canceled')
      const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/webp', quality))
      if (!blob || blob.type !== 'image/webp') throw new Error('WebP encoding is unavailable on this device')
      if (blob.size >= 32 && blob.size <= MAX_BYTES) return blob
    }
    throw new Error('Unable to compress background to 5 MB')
  } finally {
    URL.revokeObjectURL(url)
    if (canvas) { canvas.width = 0; canvas.height = 0 }
  }
}

export async function uploadShareProfileImage({ file, token, apiBaseUrl, imagePath = '/api/share-profile/custom-image', isCurrentSession = () => true }) {
  if (!file || file.size > SOURCE_BYTES || !token) throw new Error('Choose a valid image and sign in')
  const controller = new AbortController()
  const { signal } = controller
  const timer = setTimeout(() => controller.abort(), 180000)
  const check = () => {
    if (signal.aborted) throw new Error('Image upload timed out')
    if (!isCurrentSession()) throw new Error('Your account changed. Please try again.')
  }
  const endpoint = action => {
    const url = new URL(`${String(apiBaseUrl).replace(/\/+$/, '')}${imagePath}`)
    url.pathname = `${url.pathname.replace(/\/+$/, '')}/${action}`
    return url.toString()
  }
  const post = async (action, data) => {
    check()
    const response = await fetch(endpoint(action), {
      method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(data), signal,
    })
    const result = await response.json().catch(() => ({}))
    if (!response.ok || result.ok === false) throw new Error(result.message || 'Profile image upload failed')
    return result
  }
  try {
    check()
    const blob = await makeBackground(file, signal)
    const init = await post('init', { mime_type: 'image/webp', file_size: blob.size })
    let destination
    try { destination = new URL(init.upload_url) } catch { throw new Error('Invalid Cloudflare upload destination') }
    if (destination.protocol !== 'https:' || destination.username || destination.password || !destination.hostname.endsWith('.r2.cloudflarestorage.com') || !init.upload_token) throw new Error('Invalid Cloudflare upload session')
    check()
    const uploaded = await fetch(init.upload_url, { method: 'PUT', headers: { 'Content-Type': 'image/webp' }, body: blob, signal, redirect: 'error' })
    if (!uploaded.ok) throw new Error('Cloudflare rejected the image upload')
    const result = await post('finalize', { upload_token: init.upload_token })
    check()
    if (!result.image_url || !Number.isFinite(Date.parse(result.expires_at))) throw new Error('Profile image upload could not be verified')
    return result
  } finally { clearTimeout(timer) }
}
