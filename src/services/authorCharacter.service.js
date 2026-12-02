import { API_BASE_URL, getAuthToken } from '../config/api'
import { characterPayload } from '../utils/authorCharacterRules'

const ROOT = `${API_BASE_URL}/api/author-characters/me`
async function request(path = '', { method = 'GET', body, signal, token = getAuthToken() } = {}) {
  if (!token || token !== getAuthToken()) throw new Error('Author session changed. Please sign in again.')
  const response = await fetch(`${ROOT}${path}`, { method, signal, cache: 'no-store', headers: { Authorization: `Bearer ${token}`, ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}) }, ...(body !== undefined ? { body: JSON.stringify(body) } : {}) })
  const data = await response.json().catch(() => null)
  if (!response.ok || !data || data.ok === false) throw Object.assign(new Error(data?.message || (response.status === 404 ? 'Character Registration service is not available yet.' : 'Character request failed.')), { status: response.status, code: data?.code })
  if (token !== getAuthToken()) throw new Error('Author session changed.')
  return data
}
const idPath = id => `/${encodeURIComponent(String(id))}`
export async function fetchAuthorCharacters({ search = '', page = 1, signal, token } = {}) {
  const params = new URLSearchParams({ search: search.trim(), page: String(page), limit: '20' })
  const result = await request(`?${params}`, { signal, token })
  if (!Array.isArray(result.items) || !result.quota || !Number.isSafeInteger(result.quota.limit) || !Number.isSafeInteger(result.quota.used)) throw new Error('Invalid character list response.')
  return result
}
export async function saveAuthorCharacter(value, { id, signal, token, requestId } = {}) {
  const result = await request(id ? idPath(id) : '', { method: id ? 'PUT' : 'POST', body: { ...characterPayload(value), request_id: requestId }, signal, token })
  if (!result.character?.id) throw new Error('Server did not confirm the saved character.')
  return result.character
}
export async function deleteAuthorCharacter(id, options = {}) { return request(idPath(id), { ...options, method: 'DELETE' }) }
// The server owns the price, wallet authorization, ledger and idempotency.
export async function purchaseAuthorCharacterSlots({ quantity, requestId, expectedPriceCents, signal, token }) {
  if (!Number.isSafeInteger(quantity) || quantity < 1 || quantity > 1000 || !requestId || !Number.isSafeInteger(expectedPriceCents) || expectedPriceCents < 1) throw new Error('Invalid slot purchase.')
  const result = await request('/slots/purchase', { method: 'POST', body: { quantity, request_id: requestId, expected_unit_price_cents: expectedPriceCents }, signal, token })
  if (!result.purchase_id) throw new Error('Server did not confirm the purchase. Retry with the same request ID.')
  return result
}
