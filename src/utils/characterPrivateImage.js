import { getActiveReaderToken, isActiveReaderSession } from './readerActiveAccount'

const PATH = /^\/shadow-character-private-media\/author-characters\/(profile|gallery)\/[A-Za-z0-9_-]{1,128}\/[0-9]{10,17}-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.webp$/

// Short-lived R2 read URLs are issued only after the backend checks access.
// Keep them in memory; never save them as permanent image references.
export function validCharacterMedia(media, kind) {
  if (!media || typeof media.url !== 'string' || media.url.length > 4096 || media.expires_in !== 300) return false
  try {
    const url = new URL(media.url)
    const match = PATH.exec(url.pathname)
    return url.protocol === 'https:' &&
      /^[a-z0-9-]+\.r2\.cloudflarestorage\.com$/i.test(url.hostname) &&
      !url.username && !url.password && !url.port && !url.hash &&
      url.searchParams.get('X-Amz-Algorithm') === 'AWS4-HMAC-SHA256' &&
      url.searchParams.get('X-Amz-Expires') === '300' &&
      url.searchParams.getAll('X-Amz-Signature').length === 1 &&
      /^[0-9a-f]{64}$/i.test(url.searchParams.get('X-Amz-Signature') || '') &&
      !!match && (!kind || match[1] === kind)
  } catch { return false }
}

export async function fetchCharacterImageBlob(media, { signal, token = getActiveReaderToken() } = {}) {
  if (!isActiveReaderSession(token)) throw new Error('Reader session changed.')
  if (!validCharacterMedia(media)) throw new Error('Invalid private character image.')
  const res = await fetch(media.url, {
    method: 'GET', signal, cache: 'no-store', credentials: 'omit', redirect: 'error', referrerPolicy: 'no-referrer',
    headers: { Accept: 'image/webp' },
  })
  if (!res.ok) throw Object.assign(new Error('Character image unavailable.'), { status: res.status })
  const max = PATH.exec(new URL(media.url).pathname)[1] === 'profile' ? 204800 : 512000
  const length = res.headers.get('Content-Length')
  if (res.headers.get('Content-Type')?.split(';')[0].trim().toLowerCase() !== 'image/webp' || (length !== null && (!/^\d+$/.test(length) || Number(length) < 16 || Number(length) > max))) {
    await res.body?.cancel().catch(() => {})
    throw new Error('Invalid character image response.')
  }
  // Enforce the byte limit even if a response omits Content-Length.
  if (!res.body) throw new Error('Character image unavailable.')
  const reader = res.body.getReader(), chunks = []
  let size = 0
  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      size += value.byteLength
      if (size > max || signal?.aborted || !isActiveReaderSession(token)) throw new Error('Character image request canceled or too large.')
      chunks.push(value)
    }
  } catch (error) { await reader.cancel().catch(() => {}); throw error }
  finally { reader.releaseLock() }
  if (size < 16 || (length !== null && Number(length) !== size) || signal?.aborted || !isActiveReaderSession(token)) throw new Error('Invalid character image or changed session.')
  return new Blob(chunks, { type: 'image/webp' })
}
