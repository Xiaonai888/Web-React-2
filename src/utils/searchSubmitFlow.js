import { prepareSearchSubmitUrl, verifySearchSubmitCorrection } from './searchSubmitRetry.js'

// A one-use submission ticket is scoped to the exact query and current filters.
// Typing, clearing or switching filters never creates a ticket.
export function createSearchSubmitGate() {
  let generation = 0
  let pending = null
  let handoff = null
  const matches = (entry, keyword, scope) => entry?.keyword === String(keyword).trim() && entry.scope === scope
  const isCurrent = ticket => Boolean(ticket && ticket.generation === generation)
  return {
    submit(keyword, scope) {
      const query = String(keyword ?? '').trim()
      generation++
      handoff = null
      pending = query ? Object.freeze({ keyword: query, scope, generation }) : null
      return generation
    },
    cancel() { generation++; pending = null; handoff = null },
    take(keyword, scope) {
      const ticket = pending
      pending = null
      return matches(ticket, keyword, scope) && isCurrent(ticket) ? ticket : null
    },
    isCurrent,
    publishHandoff(ticket, keyword, data) {
      if (!isCurrent(ticket) || typeof keyword !== 'string' || !keyword.trim() || !data) return false
      handoff = { keyword: keyword.trim(), scope: ticket.scope, data, generation }
      return true
    },
    takeHandoff(keyword, scope) {
      const entry = handoff
      handoff = null
      return matches(entry, keyword, scope) && isCurrent(entry) ? entry.data : null
    },
  }
}

// Normal GET always runs first. Only a current explicit submit is marked;
// verification is a single GET with the same original filters and headers.
// A failed/cancelled verification leaves the original response intact.
export async function fetchSearchFirstPage({ url, ticket, gate, fetchOptions = {}, fetchImpl = globalThis.fetch }) {
  const current = () => Boolean(gate?.isCurrent(ticket) && !fetchOptions.signal?.aborted)
  let requestUrl = url
  let submitted = current()
  if (submitted) {
    try {
      const absolute = new URL(url, globalThis.location?.href).toString()
      requestUrl = prepareSearchSubmitUrl(absolute, true)
      submitted = new URL(requestUrl).searchParams.get('search_submit') === '1'
    } catch { submitted = false; requestUrl = url }
  }
  const response = await fetchImpl(requestUrl, fetchOptions)
  const originalData = await response.json().catch(() => ({}))
  if (response.ok && submitted && current()) {
    const verified = await verifySearchSubmitCorrection({
      url: requestUrl, originalData, submitted: true, fetchOptions, fetchImpl,
    })
    if (verified && current()) return { response, data: verified.data, correction: verified.correction, originalData }
  }
  return { response, data: originalData, correction: null, originalData }
}
