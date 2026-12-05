// Cloudflare only; no call to Render or Supabase. Disabled until deployed.
export async function getReaderNetworkTicket(deviceKey) {
  if (import.meta.env.VITE_READER_NETWORK_TICKET_ENABLED !== 'true' || typeof deviceKey !== 'string' || !/^[a-f0-9]{64}$/.test(deviceKey)) return undefined
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 1800)
  try {
    const response = await fetch('/api/reader-network-ticket', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ deviceKey }),
      credentials: 'same-origin',
      cache: 'no-store',
      signal: controller.signal,
    })
    if (!response.ok) return undefined
    const data = await response.json()
    return data?.ok === true && typeof data.ticket === 'string' && data.ticket.length <= 1024 ? data.ticket : undefined
  } catch { return undefined }
  finally { clearTimeout(timeout) }
}
