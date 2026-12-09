import { API_BASE_URL } from '../config/api'
import { isSignedR2Put } from './webUploadMonitor'
const MB = 1024 * 1024

const DIRECT_IMAGE_LIMITS = Object.freeze({
  reader_story_image: 5 * MB,
  reader_post_image: 5 * MB,
  reader_avatar: 2 * MB,
  seller_store_avatar: 2 * MB,
  fast_thumbnail: 300 * 1024,
  story_cover: 5 * MB,
  story_landscape_thumbnail: 5 * MB,
  story_slide: 5 * MB,
  episode_cover: 5 * MB,
  episode_content: 5 * MB,
  chat_story_character: 2 * MB,
  chat_story_episode: 5 * MB,
  author_post_image: 5 * MB,
  author_character_profile: 200 * 1024,
  author_character_gallery: 500 * 1024,
  author_payment_qr: 2 * MB,
  author_store_cover: 5 * MB,
  author_store_gallery: 5 * MB,
  author_store_delivery_logo: 2 * MB,
  author_page_cover: 5 * MB,
  author_page_slide: 5 * MB,
  author_page_avatar: 2 * MB,
})

const DIRECT_ONLY_IMAGE_MIME_TYPES = new Set(['image/jpeg', 'image/webp'])
const DIRECT_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp'])
const DEFAULT_API_URL = API_BASE_URL

function uploadError(message, status = 0, code = '') {
  const error = new Error(message)
  error.status = status
  error.code = code
  return error
}

function reportProgress(onProgress, percent, stage) {
  if (typeof onProgress === 'function') {
    try { onProgress(percent, stage) } catch {}
  }
}

function isCanceled(error, signal) {
  return signal?.aborted || error?.name === 'AbortError' || error?.code === 'DIRECT_UPLOAD_CANCELED'
}

async function withRequestTimeout(operation, signal, timeoutMs, name, code) {
  if (signal?.aborted) throw uploadError('Upload was canceled', 0, 'DIRECT_UPLOAD_CANCELED')
  const controller = new AbortController()
  let timedOut = false
  const abort = () => controller.abort()
  signal?.addEventListener('abort', abort, { once: true })
  if (signal?.aborted) controller.abort()
  const timer = setTimeout(() => {
    timedOut = true
    controller.abort()
  }, timeoutMs)
  try {
    const result = await operation(controller.signal)
    if (signal?.aborted) throw uploadError('Upload was canceled', 0, 'DIRECT_UPLOAD_CANCELED')
    if (timedOut) throw uploadError(`${name} timed out`, 408, code)
    return result
  } catch (error) {
    if (signal?.aborted) throw uploadError('Upload was canceled', 0, 'DIRECT_UPLOAD_CANCELED')
    if (timedOut) throw uploadError(`${name} timed out`, 408, code)
    throw error
  } finally {
    clearTimeout(timer)
    signal?.removeEventListener('abort', abort)
  }
}

async function postJson(url, token, data, signal) {
  try {
    return await withRequestTimeout(async (requestSignal) => {
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(data),
        signal: requestSignal,
      })
      const result = await response.json().catch(() => ({}))
      if (!response.ok || result.ok === false) {
        const error = uploadError(result.message || 'Direct upload failed', response.status || 503, result.code || '')
        if (typeof result.stage === 'string') error.stage = result.stage
        throw error
      }
      return result
    }, signal, 60000, 'Direct upload server', 'DIRECT_UPLOAD_TIMEOUT')
  } catch (error) {
    if (isCanceled(error, signal) || error?.status) throw error
    throw uploadError('Direct upload server could not be reached', 0, 'DIRECT_UPLOAD_NETWORK_ERROR')
  }
}

function putFile(
  url,
  file,
  onProgress,
  signal,
  headers = { 'Content-Type': file.type }
) {
  if (typeof XMLHttpRequest === 'undefined') {
    return withRequestTimeout(async (requestSignal) => {
      const response = await fetch(url, {
        method: 'PUT',
        headers,
        credentials: 'omit',
        redirect: 'error',
        referrerPolicy: 'no-referrer',
        body: file,
        signal: requestSignal,
      })
      if (!response.ok) throw uploadError('Cloudflare R2 rejected the upload', response.status)
    }, signal, 180000, 'Cloudflare R2 upload', 'DIRECT_UPLOAD_TIMEOUT').catch((error) => {
      if (isCanceled(error, signal) || error?.status || error?.code) throw error
      throw uploadError('Cloudflare R2 could not be reached', 0, 'DIRECT_UPLOAD_NETWORK_ERROR')
    })
  }

  return new Promise((resolve, reject) => {
    const request = new XMLHttpRequest()
    let settled = false

    const finish = (error) => {
      if (settled) return
      settled = true
      signal?.removeEventListener('abort', abort)
      if (error) reject(error)
      else resolve()
    }

    const abort = () => request.abort()
    if (signal?.aborted) {
      finish(uploadError('Upload was canceled', 0, 'DIRECT_UPLOAD_CANCELED'))
      return
    }

    try {
      request.open('PUT', url)
      request.withCredentials = false

      for (const [name, value] of Object.entries(headers)) {
        request.setRequestHeader(name, value)
      }
      request.timeout = 180000
      request.upload.onprogress = (event) => {
        if (event.lengthComputable && event.total > 0) {
          reportProgress(onProgress, Math.min(94, Math.round(event.loaded / event.total * 94)), 'uploading')
        }
      }
      request.onload = () => {
        if (request.status >= 200 && request.status < 300) {
          if (!request.responseURL || new URL(request.responseURL).origin !== new URL(url).origin) {
            finish(uploadError('Invalid upload response', 503, 'DIRECT_UPLOAD_UNAVAILABLE'))
          } else finish()
        } else {
          const raw = /<Code>([A-Za-z][A-Za-z0-9_]{1,63})<\/Code>/.exec(request.responseText || '')?.[1]
          const code = raw ? `R2_${raw.replace(/([a-z0-9])([A-Z])/g, '$1_$2').toUpperCase()}` : 'DIRECT_UPLOAD_PUT_REJECTED'
          finish(uploadError('Cloudflare R2 rejected the upload', request.status, code))
        }
      }
      request.onerror = () => finish(uploadError('Cloudflare R2 could not be reached', 0, 'DIRECT_UPLOAD_NETWORK_ERROR'))
      request.ontimeout = () => finish(uploadError('Cloudflare R2 upload timed out', 408))
      request.onabort = () => finish(uploadError('Upload was canceled', 0, 'DIRECT_UPLOAD_CANCELED'))
      signal?.addEventListener('abort', abort, { once: true })
      if (signal?.aborted) {
        abort()
        return
      }
      request.send(file)
    } catch (error) {
      finish(error?.code === 'WEB_UPLOAD_DESTINATION_BLOCKED' ? error : uploadError('Cloudflare R2 could not be reached', 0, 'DIRECT_UPLOAD_NETWORK_ERROR'))
    }
  })
}

// Compatibility name retained for existing imports. All transfers are Cloudflare R2 only.
export async function uploadMediaWithFallback({
  file,
  category,
  token,
  apiBaseUrl = DEFAULT_API_URL,
  onProgress = null,
  signal = null,
  assertActive = null,
}) {
  if (!file || !Number.isSafeInteger(file.size) || file.size <= 0) {
    throw uploadError('Please select a valid image file')
  }

  if (!token) {
    throw uploadError('Please sign in before uploading', 401)
  }

  if (signal?.aborted) {
    throw uploadError(
      'Upload was canceled',
      0,
      'DIRECT_UPLOAD_CANCELED'
    )
  }

  if (!Object.hasOwn(DIRECT_IMAGE_LIMITS, category)) {
    throw uploadError(
      'This category does not support direct upload',
      403,
      'DIRECT_UPLOAD_CATEGORY_DENIED'
    )
  }

  if (
    !DIRECT_MIME_TYPES.has(file.type) ||
    (['author_character_profile', 'author_character_gallery'].includes(category) && file.type !== 'image/webp') ||
    (
      category === 'author_store_delivery_logo' &&
      !DIRECT_ONLY_IMAGE_MIME_TYPES.has(file.type)
    )
  ) {
    throw uploadError(
      'Direct upload requires a supported image format',
      415,
      'DIRECT_UPLOAD_UNSUPPORTED'
    )
  }

  if (file.size < 16 || file.size > DIRECT_IMAGE_LIMITS[category]) {
    throw uploadError(
      'Image size is invalid or exceeds its limit',
      413,
      'DIRECT_UPLOAD_SIZE_INVALID'
    )
  }

  const base = String(apiBaseUrl).replace(/\/+$/, '')

  const characterKind = category === 'author_character_profile'
    ? 'profile'
    : category === 'author_character_gallery' ? 'gallery' : null
  const uploadRoot = `${base}/api/media-direct/user`

  assertActive?.()
  reportProgress(onProgress, 0, 'preparing')

  const init = await postJson(
    `${uploadRoot}/init`,
    token,
    {
      category,
      mime_type: file.type,
      file_size: file.size,
    },
    signal
  )

  assertActive?.()

  if (characterKind) reportProgress(onProgress, 0, 'validate-destination')

  if (typeof init?.upload_url !== 'string' || !init.upload_url) {
    throw uploadError(
      'Upload URL is missing',
      503,
      'DIRECT_UPLOAD_URL_MISSING'
    )
  }

  if (typeof init.upload_token !== 'string' || !init.upload_token) {
    throw uploadError(
      'Upload token is missing',
      503,
      'DIRECT_UPLOAD_TOKEN_MISSING'
    )
  }

  if (!isSignedR2Put(init.upload_url, 'PUT')) {
    throw uploadError(
      'Invalid Cloudflare R2 signed URL',
      503,
      'DIRECT_UPLOAD_SIGNED_URL_INVALID'
    )
  }

  if (characterKind) {
    if (init.expires_in_seconds !== 300) {
      throw uploadError(
        'Invalid upload URL expiration',
        503,
        'CHARACTER_UPLOAD_EXPIRY_INVALID'
      )
    }

    if (init.required_headers?.['Content-Type'] !== 'image/webp') {
      throw uploadError(
        'Invalid upload content type',
        503,
        'CHARACTER_UPLOAD_HEADER_INVALID'
      )
    }
  }

  if (characterKind) reportProgress(onProgress, 0, 'uploading')
  await putFile(init.upload_url, file, onProgress, signal, { 'Content-Type': file.type })

  assertActive?.()

  reportProgress(onProgress, 95, 'finalizing')

  const result = await postJson(
    `${uploadRoot}/finalize`,
    token,
    {
      upload_token: init.upload_token,
    },
    signal
  )

  assertActive?.()

  if (characterKind) reportProgress(onProgress, 99, 'verify-result')

  if (!/^https?:\/\//i.test(
    String(result.image_url || result.imageUrl || '')
  )) {
    throw uploadError(
      'Direct upload response did not include an image URL',
      422,
      'DIRECT_UPLOAD_RESULT_INVALID'
    )
  }

  reportProgress(onProgress, 100, 'complete')

  return result
}
