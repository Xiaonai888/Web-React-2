import { API_BASE_URL, getAuthToken } from '../../config/api'

// Mount these paths behind requireUser in the author router during integration.
const BASE = `${API_BASE_URL}/api/authors/me/story-payouts/history-v2`
const UUID = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i
export const currentPayoutToken = () => getAuthToken() || ''
const fail = (code, status) => Object.assign(new Error(code), { code, status })
function validRow(row) {
  return row && UUID.test(row.id) && row.status === 'paid' &&
    /^\d{4}-(0[1-9]|1[0-2])$/.test(row.payout_month) &&
    typeof row.amount_usd === 'number' && Number.isFinite(row.amount_usd) && row.amount_usd >= 0
}
async function request(path, token, signal) {
  if (!token || currentPayoutToken() !== token) throw fail('AUTH_REQUIRED', 401)
  const response = await fetch(BASE + path, {
    headers: { Authorization: `Bearer ${token}` }, cache: 'no-store', signal,
  })
  const data = await response.json().catch(() => null)
  if (currentPayoutToken() !== token) throw fail('AUTH_REQUIRED', 401)
  if (!response.ok || data?.ok !== true) throw fail(response.status === 401 ? 'AUTH_REQUIRED' : 'LOAD_FAILED', response.status)
  return data
}
export async function fetchStoryPayoutHistory({ page, token, signal }) {
  if (!Number.isSafeInteger(page) || page < 1 || page > 100000) throw fail('LOAD_FAILED')
  const result = await request(`?page=${page}`, token, signal)
  if (!Array.isArray(result.payouts) || result.payouts.length > 20 || !result.payouts.every(validRow) ||
      result.pagination?.page !== page || typeof result.pagination?.has_next !== 'boolean') throw fail('LOAD_FAILED')
  return result
}
export function safeReceiptUrl(value) {
  if (!value) return null
  try {
    const url = new URL(value)
    if (url.protocol !== 'https:' || url.username || url.password || url.port || url.hash) return null
    const r2 = /^[a-z0-9-]+\.r2\.cloudflarestorage\.com$/i.test(url.hostname) && url.searchParams.has('X-Amz-Signature')
    const legacy = /^[a-z0-9-]+\.supabase\.co$/i.test(url.hostname) && url.pathname.startsWith('/storage/v1/object/sign/author-payout-receipts/') && url.searchParams.has('token')
    return r2 || legacy ? url.href : null
  } catch { return null }
}
export async function fetchStoryPayoutDetail({ id, token, signal }) {
  if (!UUID.test(id || '')) throw fail('LOAD_FAILED')
  const result = await request(`/${encodeURIComponent(id)}`, token, signal)
  if (!validRow(result.payout) || result.payout.id !== id) throw fail('LOAD_FAILED')
  return { payout: result.payout, receiptUrl: safeReceiptUrl(result.receipt_url) }
}
export function payoutMonthText(month, locale) {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month || '')) return '—'
  return new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${month}-01T00:00:00Z`))
}
export function payoutDateText(value, locale) {
  if (!value || !Number.isFinite(new Date(value).getTime())) return '—'
  return new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Phnom_Penh' }).format(new Date(value))
}
export const payoutMoney = amount => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(amount)
