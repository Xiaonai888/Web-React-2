// Router state only; never proof of referral attribution or payment eligibility.
// Only the existing referral overview route with one canonical code is accepted.
const PATH = /^\/me\/referral\?ref=([A-Z0-9]{8,32})$/
const UUID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i
export function readReferralAuthState(state) {
  const target = state?.returnTo
  if (typeof target !== 'string' || target.length > 64) return null
  const match = PATH.exec(target)
  // JS $ may match before a trailing newline; require full equality as well.
  if (!match || match[0] !== target) return null
  return {returnTo: `/me/referral?ref=${match[1]}`}
}
export function buildReferralOnboardingState(state, readerId) {
  const target = readReferralAuthState(state)
  if (!target || typeof readerId !== 'string' || !UUID.test(readerId) || readerId.length !== 36) return null
  return {referralOnboardingReturn: {version:1,readerId,...target}}
}
export function referralOnboardingDestination(state, activeReaderId, reason) {
  if (reason !== undefined && reason !== 'continue' && reason !== 'skip') return null
  const pending = state?.referralOnboardingReturn
  if (pending?.version !== 1 || typeof activeReaderId !== 'string' || activeReaderId.length !== 36 || !UUID.test(activeReaderId) || pending.readerId !== activeReaderId) return null
  const target = readReferralAuthState(pending)
  return target ? {path:target.returnTo,state:null} : null
}
