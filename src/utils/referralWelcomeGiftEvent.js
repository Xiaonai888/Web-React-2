// UI hint only. The server owns eligibility, amounts and claim state.
export const REFERRAL_WELCOME_GIFT_EVENT = 'shadow:referral-welcome-gift'
export const REFERRAL_WELCOME_GIFT_REFERENCE = 'referral_welcome_gift_v1'
const UUID = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i
export function readWelcomeGift(bindResult) {
  const gift = bindResult?.welcomeGift
  if (bindResult?.everBound !== true || !UUID.test(gift?.mailId ?? '') || gift.coins !== 20000 || gift.vouchers !== 100 || gift.claimed !== false) return null
  return { mailId: gift.mailId.toLowerCase(), coins: 20000, vouchers: 100 }
}
export function readerGiftScope(identity) {
  if (!identity?.userId || !identity.sessionId || !identity.deviceId || !identity.jwtId) return ''
  return `${identity.userId}:${identity.sessionId}:${identity.deviceId}:${identity.jwtId}`
}
export function announceReferralWelcomeGift(bindResult, userScope, target = globalThis.window) {
  const gift = readWelcomeGift(bindResult)
  if (!gift || typeof userScope !== 'string' || !userScope || !target?.dispatchEvent) return false
  target.dispatchEvent(new CustomEvent(REFERRAL_WELCOME_GIFT_EVENT, { detail: { ...gift, userScope } }))
  return true
}
export function giftForScope(detail, scope) {
  if (!scope || detail?.userScope !== scope || !UUID.test(detail?.mailId ?? '') || detail.coins !== 20000 || detail.vouchers !== 100) return null
  return {mailId: detail.mailId.toLowerCase(), coins: 20000, vouchers: 100}
}
