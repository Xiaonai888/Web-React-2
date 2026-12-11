import { API_BASE_URL, getAuthToken } from '../config/api'
import { isActiveReaderSession } from '../utils/readerActiveAccount'
import { CHARACTER_POLICY, characterPayload } from '../utils/authorCharacterRules'
import { invalidateRegistrationCache } from './characterRegistrationCache.mjs'

const ROOT = `${API_BASE_URL}/api/author-characters/me`
async function request(path = '', { method = 'GET', body, signal, token = getAuthToken() } = {}) {
  if (!isActiveReaderSession(token)) throw new Error('Author session changed. Please sign in again.')
  const response = await fetch(`${ROOT}${path}`, { method, signal, cache: 'no-store', headers: { Authorization: `Bearer ${getAuthToken()}`, ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}) }, ...(body !== undefined ? { body: JSON.stringify(body) } : {}) })
  const data = await response.json().catch(() => null)
  if (!response.ok || !data || data.ok === false) throw Object.assign(new Error(data?.message || (response.status === 404 ? 'Character Registration service is not available yet.' : 'Character request failed.')), { status: response.status, code: data?.code })
  if (!isActiveReaderSession(token)) throw new Error('Author session changed.')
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
  invalidateRegistrationCache(token || getAuthToken(), ['characters','structures','draft-details','image'])
  return result.character
}
export async function deleteAuthorCharacter(id, options = {}) {
  const result=await request(idPath(id), { ...options, method: 'DELETE' })
  invalidateRegistrationCache(options.token || getAuthToken(), ['characters','structures','draft-details','image'])
  return result
}
// The server owns the price, wallet authorization, ledger and idempotency.
export async function purchaseAuthorCharacterSlots({ quantity, requestId, expectedPriceDiamonds, signal, token }) {
  if (!Number.isSafeInteger(quantity) || quantity < 1 || quantity > 1000 || !requestId || expectedPriceDiamonds !== CHARACTER_POLICY.priceDiamonds) throw new Error('Invalid slot purchase.')
  const result = await request('/slots/purchase', { method: 'POST', body: { quantity, request_id: requestId, expected_unit_price_diamonds: expectedPriceDiamonds }, signal, token })
  if (result.ok !== true || !result.purchase_id || result.quantity !== quantity || result.unit_price_diamonds !== expectedPriceDiamonds || result.total_diamonds !== quantity * expectedPriceDiamonds) throw Object.assign(new Error('Server did not confirm the purchase. Retry with the same request ID.'), { code: 'CHARACTER_PURCHASE_UNCONFIRMED' })
  invalidateRegistrationCache(token || getAuthToken(), ['characters'])
  return result
}
