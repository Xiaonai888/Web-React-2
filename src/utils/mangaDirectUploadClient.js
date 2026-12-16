import { mangaApiOrigin, traceMangaUpload } from './mangaUploadConsoleTrace'
import { MANGA_OUTPUT_FORMATS } from './mangaImageEncoder.js'
import { retryMangaStep } from './mangaUploadRetry.js'

const MANGA_DIRECT_ENDPOINT = '/api/story-media/manga-direct'
const INIT_TIMEOUT_MS = 20000
const FINALIZE_TIMEOUT_MS = 45000
const CANCEL_TIMEOUT_MS = 8000
const PUT_TIMEOUT_MS = 180000

function backendBaseUrl(value) {
  const configured = String(value || import.meta.env.VITE_API_URL || '').trim()
  if (configured) return configured.replace(/\/+$/, '')
  return ['localhost', '127.0.0.1'].includes(window.location.hostname)
    ? 'http://localhost:5000'
    : 'https://shadow-backend-kucw.onrender.com'
}

function uploadError(message, {
  code = 'MANGA_DIRECT_FAILED',
  stage = 'upload',
  status = 0,
  permanent = false,
} = {}) {
  const error = new Error(`${message} [${stage}: ${code}]`)
  error.code = code
  error.stage = stage
  error.status = status
  error.permanent = permanent
  error.fallbackSafe = false
  return error
}

function canceled(stage) {
  return uploadError('Upload canceled.', {
    code: 'MANGA_DIRECT_ABORTED',
    stage,
  })
}

function isPermanentResponse(code, status, stage) {
  if ([
    'MANGA_DIRECT_DISABLED',
    'MANGA_DIRECT_UNAVAILABLE',
    'MANGA_DIRECT_UNAUTHORIZED',
    'MANGA_DIRECT_TYPE_UNSUPPORTED',
    'MANGA_DIRECT_SIZE_INVALID',
    'MANGA_DIRECT_RATE_LIMIT',
    'MANGA_DIRECT_TOKEN_INVALID',
    'MANGA_DIRECT_OWNER_MISMATCH',
    'MANGA_DEVICE_PARTS_DISABLED',
    'MANGA_SERVER_PROCESSING_RETIRED',
  ].includes(code)) {
    return code !== 'MANGA_DIRECT_RATE_LIMIT'
  }
  if ([400, 401, 403, 404, 405, 410, 413, 415, 422].includes(status)) return true
  if ((stage === 'init' || stage === 'device-parts/init') && status >= 500) return true
  if (stage === 'put' && status >= 500) return true
  return false
}

function requestTimeout(route) {
  if (route === 'device-parts/init') return INIT_TIMEOUT_MS
  if (route === 'device-parts/finalize') return FINALIZE_TIMEOUT_MS
  return CANCEL_TIMEOUT_MS
}

async function postJson(baseUrl, route, token, body, signal) {
  // Only metadata APIs and cancellation of an existing legacy session are allowed.
  if (!['device-parts/init', 'device-parts/finalize', 'cancel'].includes(route)) {
    throw uploadError('Server-side Manga processing has been retired.', {
      code: 'MANGA_SERVER_PROCESSING_RETIRED', stage: route, status: 410, permanent: true,
    })
  }
  if (signal?.aborted) throw canceled(route)

  const startedAt = Date.now()
  traceMangaUpload(`backend-${route}`, {
    state: 'start',
    route: `${MANGA_DIRECT_ENDPOINT}/${route}`,
    apiOrigin: mangaApiOrigin(baseUrl),
  })
  const controller = new AbortController()
  const abort = () => controller.abort()
  let timedOut = false

  signal?.addEventListener('abort', abort, { once: true })
  const timer = setTimeout(() => {
    timedOut = true
    controller.abort()
  }, requestTimeout(route))

  try {
    const response = await fetch(`${baseUrl}${MANGA_DIRECT_ENDPOINT}/${route}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(body),
      signal: controller.signal,
    })

    const payload = await response.text()
    let data
    try {
      data = payload ? JSON.parse(payload) : {}
    } catch {
      throw uploadError('Upload server returned an invalid response.', {
        code: 'MANGA_DIRECT_INVALID_RESPONSE',
        stage: route,
        status: response.status,
        permanent: true,
      })
    }

    if (!data || typeof data !== 'object' || Array.isArray(data)) {
      throw uploadError('Upload server returned an invalid response.', {
        code: 'MANGA_DIRECT_INVALID_RESPONSE',
        stage: route,
        status: response.status,
        permanent: true,
      })
    }

    traceMangaUpload(`backend-${route}`, {
      state: 'response',
      httpStatus: response.status,
      code: String(data.code || ''),
      elapsedMs: Date.now() - startedAt,
      apiOrigin: mangaApiOrigin(baseUrl),
    }, !response.ok || data.ok === false ? 'error' : 'info')

    if (!response.ok || data.ok === false) {
      const code = String(data.code || `HTTP_${response.status}`)
      const description = code === 'MANGA_DIRECT_DISABLED'
        ? 'Direct Manga upload is disabled on the server.'
        : data.message || `Manga upload ${route} failed.`
      throw uploadError(description, {
        code,
        stage: route,
        status: response.status,
        permanent: isPermanentResponse(code, response.status, route),
      })
    }

    return data
  } catch (error) {
    traceMangaUpload(`backend-${route}`, {
      state: signal?.aborted ? 'canceled' : 'failed',
      code: String(error?.code || 'NETWORK_OR_TIMEOUT'),
      httpStatus: Number(error?.status || 0),
      message: String(error?.message || ''),
      errorName: String(error?.name || ''),
      elapsedMs: Date.now() - startedAt,
      apiOrigin: mangaApiOrigin(baseUrl),
    }, signal?.aborted ? 'warn' : 'error')
    if (signal?.aborted) throw canceled(route)
    if (timedOut) {
      throw uploadError(`Manga ${route} request timed out.`, {
        code: `MANGA_DIRECT_${route.toUpperCase()}_TIMEOUT`,
        stage: route,
        status: 408,
        permanent: route === 'device-parts/finalize',
      })
    }
    if (error?.code) throw error
    throw uploadError('Could not reach the Manga direct upload server. Check your connection.', {
      code: `MANGA_DIRECT_${route.toUpperCase()}_NETWORK_ERROR`,
      stage: route,
    })
  } finally {
    clearTimeout(timer)
    signal?.removeEventListener('abort', abort)
  }
}

function uploadSignedFile({ url, file, mimeType, signal, onProgress }) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    let finished = false
    const startedAt = performance.now()
    traceMangaUpload('r2-put', { state: 'start', bytes: file.size })

    const finish = (error) => {
      if (finished) return
      finished = true
      traceMangaUpload('r2-put', {
        state: error ? 'failed' : 'complete',
        httpStatus: Number(xhr.status || 0),
        code: String(error?.code || ''),
        message: String(error?.message || ''),
        bytes: file.size,
        elapsedMs: performance.now() - startedAt,
      }, error ? 'error' : 'info')
      signal?.removeEventListener('abort', onAbort)
      if (error) reject(error)
      else resolve()
    }

    const onAbort = () => xhr.abort()

    if (signal?.aborted) {
      finish(canceled('put'))
      return
    }

    try {
      xhr.open('PUT', url, true)
      xhr.timeout = PUT_TIMEOUT_MS
      xhr.setRequestHeader('Content-Type', mimeType)

      xhr.upload.onprogress = (event) => {
        const total = event.lengthComputable && event.total > 0
          ? event.total
          : file.size
        const loaded = Math.max(0, Math.min(event.loaded, total))
        const seconds = Math.max((performance.now() - startedAt) / 1000, 0.001)
        traceMangaUpload('r2-progress', {
          state: 'sending',
          loaded,
          bytes: total,
          percent: total > 0 ? Math.round(loaded * 100 / total) : 0,
        })
        try {
          onProgress?.({
            loaded,
            total,
            percent: total > 0 ? Math.min(100, Math.round(loaded * 100 / total)) : 0,
            speedBytesPerSecond: loaded / seconds,
            processing: false,
          })
        } catch {}
      }

      xhr.onload = () => {
        if (xhr.status >= 200 && xhr.status < 300) {
          finish()
          return
        }
        finish(uploadError('Cloudflare R2 rejected the Manga image.', {
          code: `MANGA_DIRECT_PUT_${xhr.status}`,
          stage: 'put',
          status: xhr.status,
          permanent: isPermanentResponse('', xhr.status, 'put'),
        }))
      }

      xhr.onerror = () => finish(uploadError('Cannot reach Cloudflare R2. Check the network and R2 CORS configuration.', {
        code: 'MANGA_DIRECT_PUT_NETWORK_ERROR',
        stage: 'put',
      }))

      xhr.ontimeout = () => finish(uploadError('Cloudflare R2 upload timed out.', {
        code: 'MANGA_DIRECT_PUT_TIMEOUT',
        stage: 'put',
        status: 408,
      }))

      xhr.onabort = () => finish(canceled('put'))
      signal?.addEventListener('abort', onAbort, { once: true })
      xhr.send(file)
    } catch {
      finish(uploadError('Cloudflare R2 upload could not start.', {
        code: 'MANGA_DIRECT_PUT_FAILED',
        stage: 'put',
        permanent: true,
      }))
    }
  })
}

export function isMangaDirectFallbackSafe() {
  return false
}

// Existing-session cleanup only. Never starts a new upload or processing job.
export async function cancelMangaDirectUpload({ token, uploadToken, apiBaseUrl } = {}) {
  if (!token || !uploadToken) return false
  const result = await postJson(backendBaseUrl(apiBaseUrl), 'cancel', token, {
    upload_token: uploadToken,
  })
  return result.ok === true
}

// Compatibility export for older callers; no network request is made.
export async function stageMangaDirectUpload() {
  throw uploadError('Manga must be processed on your device. Refresh Shadow and try again.', {
    code: 'MANGA_SERVER_PROCESSING_RETIRED',
    stage: 'device_process',
    status: 410,
    permanent: true,
  })
}

function isTrustedMangaDeviceUploadUrl(value) {
  try {
    const url = new URL(String(value || ''))
    return url.protocol === 'https:' &&
      /^[a-z0-9-]+\.r2\.cloudflarestorage\.com$/i.test(url.hostname)
  } catch {
    return false
  }
}

export async function stageMangaDevicePartsUpload({
  token,
  file,
  apiBaseUrl,
  signal,
  onProgress,
} = {}) {
  const baseUrl = backendBaseUrl(apiBaseUrl)

  if (import.meta.env.VITE_MANGA_DEVICE_PARTS_ENABLED !== 'true') {
    throw uploadError('Manga device upload is not enabled in this build.', {
      code: 'MANGA_DEVICE_PARTS_DISABLED',
      stage: 'init',
      permanent: true,
    })
  }

  if (!token) {
    throw uploadError('Sign in before uploading Manga pages.', {
      code: 'MANGA_DEVICE_UNAUTHORIZED',
      stage: 'auth',
      permanent: true,
    })
  }

  if (signal?.aborted) throw canceled('device_process')

  let prepared
  try {
    const { prepareMangaDeviceParts } = await import('./mangaDevicePartProcessor')

    prepared = await prepareMangaDeviceParts(file, {
      signal,
      onProgress: (progress) => {
        try { onProgress?.(progress) } catch {}
      },
    })

    if (!Array.isArray(prepared?.parts) || prepared.parts.length === 0) {
      throw uploadError('Manga device did not produce any image parts.', {
        code: 'MANGA_DEVICE_PARTS_EMPTY',
        stage: 'device_process',
      })
    }
  } catch (error) {
    if (signal?.aborted || error?.name === 'AbortError') throw error
    const code = String(error?.code || 'MANGA_DEVICE_PROCESS_FAILED')
    const message = /USE_WORKER|SOURCE_DIMENSIONS|INPUT_SIZE/.test(code)
      ? 'This Manga image exceeds the device processing limits. Resize or split the source image and try again.'
      : /FORMAT_UNSUPPORTED/.test(code)
        ? 'Use a JPEG, PNG or WebP image supported by your device.'
        : String(error?.message || 'Your device could not process this Manga image.')
    throw uploadError(message, { code, stage: 'device_process', permanent: true })
  }

  const sourceParts = prepared.parts
  const mimeType = String(prepared.mimeType || '').toLowerCase()
  if (!Object.hasOwn(MANGA_OUTPUT_FORMATS, mimeType) || sourceParts.some(part =>
    part.mimeType !== mimeType || part.file?.type !== mimeType || part.size !== part.file?.size
  )) {
    throw uploadError('Manga device returned inconsistent image formats.', {
      code: 'MANGA_DEVICE_FORMAT_MISMATCH', stage: 'device_process', permanent: true,
    })
  }
  const manifest = {
    sourceWidth: prepared.sourceWidth,
    sourceHeight: prepared.sourceHeight,
    width: prepared.width,
    height: prepared.height,
    mimeType,
    parts: sourceParts.map((part) => ({
      partIndex: part.partIndex,
      top: part.top,
      width: part.width,
      height: part.height,
      size: part.size,
      quality: part.quality,
      mimeType: part.mimeType,
    })),
  }

  const session = await postJson(baseUrl, 'device-parts/init', token, { manifest }, signal)
  const uploadToken = String(session.upload_token || '')
  const signedParts = Array.isArray(session.parts) ? session.parts : []

  if (!uploadToken || signedParts.length !== sourceParts.length) {
    throw uploadError('Manga device upload session is incomplete.', {
      code: 'MANGA_DEVICE_SESSION_INVALID',
      stage: 'init',
      permanent: true,
    })
  }

  const uploads = signedParts.map((signed, index) => {
    const part = sourceParts[index]

    if (
      Number(signed.part_index) !== index ||
      Number(signed.file_size) !== part.file.size ||
      String(signed.required_headers?.['Content-Type'] || '').toLowerCase() !== mimeType ||
      !isTrustedMangaDeviceUploadUrl(signed.upload_url)
    ) {
      throw uploadError('Manga device part upload URL or format is invalid. Deploy the compatible Backend first.', {
        code: 'MANGA_DEVICE_SIGNED_URL_INVALID',
        stage: 'init',
        permanent: true,
      })
    }

    return { url: signed.upload_url, file: part.file }
  })

  let uploadedBytes = 0
  const totalBytes = uploads.reduce((total, item) => total + item.file.size, 0)

  const onRetry = (details) => {
    traceMangaUpload('device-upload-retry', { ...details, state: 'retry' }, 'warn')
  }

  for (const item of uploads) {
    if (signal?.aborted) throw canceled('put')

    await retryMangaStep(() => uploadSignedFile({
      url: item.url,
      file: item.file,
      mimeType,
      signal,
      onProgress: (progress) => {
        if (signal?.aborted) return
        const loaded = Math.min(totalBytes, uploadedBytes + Number(progress.loaded || 0))
        onProgress?.({
          loaded,
          total: totalBytes,
          percent: totalBytes ? Math.round((loaded * 100) / totalBytes) : 0,
          processing: false,
          deviceFirst: true,
        })
      },
    }), { stage: 'put', signal, onRetry })

    uploadedBytes += item.file.size
  }

  let result
  try {
    result = await retryMangaStep(() => postJson(baseUrl, 'device-parts/finalize', token, {
      upload_token: uploadToken,
    }, signal), { stage: 'finalize', signal, onRetry })
  } catch (error) {
    error.stage = 'finalize'
    error.permanent = true
    throw error
  }

  if (
    result.status !== 'done' ||
    result.processed_by !== 'device' ||
    String(result.mime_type || '').toLowerCase() !== mimeType ||
    !/^https:\/\//i.test(String(result.image_url || '')) ||
    !Array.isArray(result.parts) ||
    result.parts.length !== sourceParts.length ||
    result.parts.some((part, index) =>
      Number(part?.part_index) !== index ||
      !/^https:\/\//i.test(String(part?.image_url || '')) ||
      String(part?.mime_type || '').toLowerCase() !== mimeType ||
      Number(part?.file_size) !== sourceParts[index].size ||
      Number(part?.width) !== sourceParts[index].width ||
      Number(part?.height) !== sourceParts[index].height
    )
  ) {
    throw uploadError('Manga device completion response is incomplete.', {
      code: 'MANGA_DEVICE_RESULT_INVALID',
      stage: 'finalize',
      permanent: true,
    })
  }

  return result
}
