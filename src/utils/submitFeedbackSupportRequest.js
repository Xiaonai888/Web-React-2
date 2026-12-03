const MAX_BYTES = 2 * 1024 * 1024
const TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif'])
const pendingUploads = new WeakMap()

async function readResult(response) {
  const data = await response.json().catch(() => ({}))
  if (!response.ok || data.ok === false) {
    const error = new Error(data.message || 'Could not submit support request')
    error.status = response.status
    throw error
  }
  return data
}

export async function submitFeedbackSupportRequest({ apiBaseUrl, token, details, screenshot = null, isCurrentSession = () => true }) {
  if (!token || !isCurrentSession()) throw new Error('Please sign in again')
  if (screenshot && (!TYPES.has(screenshot.type) || !Number.isSafeInteger(screenshot.size) || screenshot.size < 32 || screenshot.size > MAX_BYTES)) {
    throw new Error('Choose a JPEG, PNG, WebP or GIF screenshot up to 2 MB')
  }
  const base = String(apiBaseUrl).replace(/\/+$/, '')
  const controller = new AbortController()
  const { signal } = controller
  const timer = setTimeout(() => controller.abort(), 180000)
  const check = () => {
    if (signal.aborted) throw new Error('Support request timed out. Please retry.')
    if (!isCurrentSession()) throw new Error('Your account changed. Please try again.')
  }
  const post = async (path, payload) => {
    check()
    return readResult(await fetch(`${base}${path}`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(payload), signal,
    }))
  }
  const payload = { topic: details.topic, subject: details.subject, description: details.description, source_url: details.source_url }
  const fingerprint = JSON.stringify(payload)
  try {
    if (screenshot) {
      let pending = pendingUploads.get(screenshot)
      if (!pending || pending.token !== token || pending.fingerprint !== fingerprint || pending.expiresAt <= Date.now()) {
        const init = await post('/api/support/requests/screenshot/init', {
          mime_type: screenshot.type, file_size: screenshot.size, file_name: screenshot.name,
        })
        let destination
        try { destination = new URL(init.upload_url) } catch { throw new Error('Invalid Cloudflare upload destination') }
        if (destination.protocol !== 'https:' || destination.username || destination.password || destination.port || !destination.hostname.endsWith('.r2.cloudflarestorage.com') || !init.upload_token) throw new Error('Invalid Cloudflare upload session')
        check()
        const uploaded = await fetch(init.upload_url, {
          method: 'PUT', headers: { 'Content-Type': screenshot.type }, body: screenshot, signal, redirect: 'error',
        })
        if (!uploaded.ok) throw new Error('Cloudflare rejected the screenshot upload')
        pending = { token, fingerprint, uploadToken: init.upload_token, expiresAt: Date.now() + 10 * 60 * 1000 }
        pendingUploads.set(screenshot, pending)
      }
      payload.screenshot_upload_token = pending.uploadToken
    }
    const result = await post('/api/support/requests', payload)
    if (screenshot) pendingUploads.delete(screenshot)
    check()
    if (!result.request?.id) throw new Error('Support request response could not be verified')
    return result
  } catch (error) {
    if (signal.aborted) throw new Error('Support request timed out. Please retry.')
    throw error
  } finally { clearTimeout(timer) }
}
