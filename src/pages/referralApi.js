// Adapter contract: request({path,method,body,signal}) returns parsed JSON
// {ok:true,data} or {ok:false,code}. Use the existing authenticated API client
// at route integration; no token storage, independent HTTP client or shared cache here.
const root = '/api/referral'
export const PAGE_SIZE = 10
export function createReferralApi(request) {
  if (typeof request !== 'function') throw new TypeError('Shared authenticated API adapter required')
  async function call(path, { method = 'GET', body, signal } = {}) {
    const result = await request({ path: root + path, method, body, signal })
    if (result?.ok !== true || !Object.hasOwn(result, 'data')) {
      const code = typeof result?.code === 'string' && /^REFERRAL_[A-Z0-9_]+$/.test(result.code) ? result.code : 'REFERRAL_OPERATION_FAILED'
      throw Object.assign(new Error(code), { code })
    }
    return result.data
  }
  async function page(path, n, signal) {
    if (!Number.isInteger(n) || n < 1 || n > 1000000) throw new Error('REFERRAL_INVALID_PAGE')
    const result = await call(`${path}?page=${n}`, { signal })
    if (!Array.isArray(result?.items) || result.items.length > PAGE_SIZE || result.page !== n || result.pageSize !== PAGE_SIZE) throw new Error('REFERRAL_INVALID_DATABASE_RESPONSE')
    return result
  }
  return Object.freeze({
    overview: signal => call('/overview', {signal}),
    ensureCode: signal => call('/code', {method:'POST',body:{},signal}),
    bind: (code,signal) => call('/bind',{method:'POST',body:{code,consent:true},signal}),
    readers: (n,signal) => page('/readers',n,signal),
    history: (n,signal) => page('/history',n,signal),
    rewards: (n,signal) => page('/rewards',n,signal),
    withdrawals: (n,signal) => page('/withdrawals',n,signal),
    transfer: (diamonds,key,signal) => call('/transfer',{method:'POST',body:{diamonds,key},signal}),
    withdraw: (diamonds,key,signal) => call('/withdrawals',{method:'POST',body:{diamonds,key},signal}),
    cancel: (id,signal) => {
      if (!/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(id)) throw new Error('REFERRAL_INVALID_ID')
      return call(`/withdrawals/${id}/cancel`,{method:'POST',body:{},signal})
    },
  })
}
// Format the exact server decimal string; do not round a balance or convert to USD.
export function decimal(value) {
  if (typeof value === 'number' && !Number.isSafeInteger(value)) {
    // JSON numbers may have already lost precision; never use for mutations.
    if (!Number.isFinite(value) || Math.abs(value) >= Number.MAX_SAFE_INTEGER) return '—'
  }
  const s = String(value ?? '')
  if (!/^-?\d+(?:\.\d+)?$/.test(s)) return '—'
  const [whole, fraction] = s.split('.')
  const trimmed = fraction?.replace(/0+$/, '')
  return whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',') + (trimmed ? '.' + trimmed : '')
}
export function validCode(value) {return /^[A-Z0-9]{8,32}$/.test(value)}
