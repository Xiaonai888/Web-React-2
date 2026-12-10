import { readReferralAuthState } from './referralOnboardingReturn.js'
import { getActiveReaderToken, isSameReaderSession, getReaderSessionIdentity } from './readerActiveAccount.js'
import { createReferralRuntimeRequest } from '../services/referralRuntimeRequest.js'

// Only a new account's public invitation code and pending marker are stored.
// No credentials, reward values or account authorization are stored here.
const PREFIX = 'shadow_referral_registration_v1:'
const UUID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i
export const REFERRAL_REGISTRATION_EVENT = 'shadow:referral-registration-changed'
const jobs = new Map()
const storageFor = () => { try { return globalThis.localStorage } catch { return null } }
const keyFor = id => typeof id === 'string' && id.length === 36 && UUID.test(id) ? PREFIX + id : ''
export function normalizeRegistrationCode(value) {
  const code = typeof value === 'string' ? value.trim().toUpperCase() : ''
  return /^[A-Z0-9]{8,32}$/.test(code) ? code : ''
}
export function registrationReferralCode(search, state) {
  const params = new URLSearchParams(search || '')
  if (params.has('ref')) {
    const values = params.getAll('ref')
    return values.length === 1 ? normalizeRegistrationCode(values[0]) : ''
  }
  const old = readReferralAuthState(state)
  return old ? normalizeRegistrationCode(old.returnTo.split('=')[1]) : ''
}
export function registrationReferralReturn(code) {
  const normalized = normalizeRegistrationCode(code)
  return normalized ? { returnTo: `/me/referral?ref=${normalized}` } : null
}
export function readPendingRegistration(readerId, storage = storageFor()) {
  const key = keyFor(readerId)
  if (!key || !storage) return null
  try {
    const row = JSON.parse(storage.getItem(key) || 'null')
    if (!row || row.version !== 1 || typeof row.ownCodePending !== 'boolean' || typeof row.inviteCode !== 'string') return null
    if (row.inviteCode && normalizeRegistrationCode(row.inviteCode) !== row.inviteCode) return null
    if (!['pending','rejected','none'].includes(row.inviteStatus) || Boolean(row.inviteCode) !== (row.inviteStatus !== 'none')) return null
    return row
  } catch { return null }
}
function writePending(readerId, row, storage) {
  const key = keyFor(readerId)
  if (!key || !storage) return false
  try {
    if (!row.ownCodePending && !row.inviteCode) storage.removeItem(key)
    else storage.setItem(key, JSON.stringify(row))
    return true
  } catch { return false }
}
export function rememberRegistrationReferral(readerId, code, consent, storage = storageFor()) {
  const normalized = normalizeRegistrationCode(code)
  if (code && (!normalized || consent !== true)) return false
  if (readPendingRegistration(readerId, storage)) return true
  return writePending(readerId, { version:1, ownCodePending:true, inviteCode:normalized, inviteStatus:normalized?'pending':'none' }, storage)
}
export function clearRegistrationInvite(readerId, storage = storageFor()) {
  const current = readPendingRegistration(readerId, storage)
  return current ? writePending(readerId, { ...current, inviteCode:'', inviteStatus:'none' }, storage) : false
}
function emit(readerId, linked = false) {
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent(REFERRAL_REGISTRATION_EVENT, { detail:{ readerId, linked } }))
}
const rejected = new Set(['REFERRAL_CODE_INVALID','REFERRAL_SELF_BIND','REFERRAL_BINDING_NOT_ELIGIBLE'])

// Event-driven only: verified signup/login/email-change. No poll, timer loop,
// extra capability fetch, or request for existing accounts without a marker.
// Backend still authorizes /code and /bind and enforces lifetime uniqueness.
export function completeRegistrationReferral(user, token, options = {}) {
  const readerId = String(user?.id || '')
  const storage = options.storage ?? storageFor()
  const getToken = options.getToken ?? getActiveReaderToken
  const isCurrent = options.isCurrent ?? (() => getReaderSessionIdentity(token)?.userId === readerId && isSameReaderSession(token, getToken()))
  const first = readPendingRegistration(readerId, storage)
  if (user?.is_email_verified !== true || !first || (!first.ownCodePending && first.inviteStatus !== 'pending') || !isCurrent()) return Promise.resolve(false)
  if (jobs.has(readerId)) return jobs.get(readerId)
  const job = (async () => {
    const request = options.request ?? createReferralRuntimeRequest({
      ready:true, writesReady:true, baseUrl:(await import('../config/api.js')).API_BASE_URL,
      getToken, isCurrent, fetcher:(url, init) => window.fetch(url, init),
    })
    const call = async (path, body) => {
      const controller = new AbortController()
      const timer = setTimeout(() => controller.abort(), 8000)
      try { return await request({path, method:'POST',body,signal:controller.signal}) }
      catch { return {ok:false} }
      finally { clearTimeout(timer) }
    }
    let linked = false
    // Binding and permanent code issuance are independent, idempotent actions.
    let current = readPendingRegistration(readerId, storage)
    if (isCurrent() && current?.inviteStatus === 'pending') {
      const code = current.inviteCode
      const result = await call('/api/referral/bind', {code, consent:true})
      current = readPendingRegistration(readerId, storage)
      if (isCurrent() && current?.inviteCode === code && current.inviteStatus === 'pending') {
        if (result?.ok === true && result?.data?.everBound === true || result?.code === 'REFERRAL_ALREADY_BOUND') {
          linked = result?.ok === true
          clearRegistrationInvite(readerId, storage)
          emit(readerId, linked)
        } else if (rejected.has(result?.code)) {
          writePending(readerId, {...current, inviteStatus:'rejected'}, storage)
          emit(readerId)
        }
      }
    }
    current = readPendingRegistration(readerId, storage)
    if (isCurrent() && current?.ownCodePending) {
      const result = await call('/api/referral/code', {})
      current = readPendingRegistration(readerId, storage)
      if (isCurrent() && current && result?.ok === true && normalizeRegistrationCode(result?.data?.code)) {
        writePending(readerId, {...current, ownCodePending:false}, storage)
        emit(readerId)
      }
    }
    return linked
  })().catch(() => false).finally(() => { if (jobs.get(readerId) === job) jobs.delete(readerId) })
  jobs.set(readerId, job)
  return job
}
