// Only Render receives the reader token. R2 receives a short-lived signed GET URL.
export async function fetchPurchasedPdfDownload(endpoint, {
  token, signal, isCurrent = () => true, fetchImpl = globalThis.fetch,
} = {}) {
  const check = () => {
    if (signal?.aborted) throw signal.reason || new DOMException('Download cancelled', 'AbortError')
    if (!isCurrent()) throw new Error('Reader session changed. Please try again.')
  }
  if (!token) throw new Error('Sign in to download this PDF')
  check()
  const url = new URL(endpoint)
  if (url.searchParams.get('mode') !== 'download') throw new Error('Invalid PDF download mode')
  url.searchParams.set('delivery', 'presigned')
  const response = await fetchImpl(url.href, {
    method: 'GET', headers: { Authorization: `Bearer ${token}` },
    cache: 'no-store', redirect: 'error', signal,
  })
  check()
  // Flag off: old PDF response remains compatible. Preserve API errors.
  if (!response.ok || !/^application\/json\b/i.test(response.headers.get('content-type') || '')) return response
  const grant = await response.json()
  check()
  let r2Url
  try { r2Url = new URL(grant?.download_url) } catch { throw new Error('Invalid PDF download authorization') }
  const expiresIn = Number(r2Url.searchParams.get('X-Amz-Expires'))
  if (grant?.ok !== true || grant.delivery !== 'r2_presigned' ||
      r2Url.protocol !== 'https:' || r2Url.username || r2Url.password || r2Url.port || r2Url.hash ||
      !/^(?:[a-z0-9][a-z0-9.-]*\.)?[a-f0-9]{32}\.r2\.cloudflarestorage\.com$/i.test(r2Url.hostname) ||
      r2Url.searchParams.get('X-Amz-Algorithm') !== 'AWS4-HMAC-SHA256' ||
      !/^[a-f0-9]{64}$/i.test(r2Url.searchParams.get('X-Amz-Signature') || '') ||
      !Number.isSafeInteger(expiresIn) || expiresIn < 1 || expiresIn > 120 ||
      !Number.isSafeInteger(grant.pdf_version) || grant.pdf_version < 0 ||
      !Number.isFinite(Date.parse(grant.expires_at || ''))) {
    throw new Error('Invalid PDF download authorization')
  }
  // No reader credentials, custom request headers or Render fallback.
  const file = await fetchImpl(r2Url.href, {
    method: 'GET', credentials: 'omit', cache: 'no-store',
    redirect: 'error', referrerPolicy: 'no-referrer', signal,
  })
  try { check() } catch (error) { await file.body?.cancel().catch(() => {}); throw error }
  if (!file.ok) return file
  if (file.status !== 200 || !file.body || !/^application\/pdf\b/i.test(file.headers.get('content-type') || '')) {
    await file.body?.cancel().catch(() => {})
    throw new Error('PDF file could not be verified. Please try again.')
  }
  // Version is from the authenticated API grant for this exact object.
  // Preserve existing download/offline consumers without an extra body copy.
  const headers = new Headers(file.headers)
  headers.set('X-Shadow-Pdf-Version', String(grant.pdf_version))
  return new Response(file.body, { status: 200, headers })
}
