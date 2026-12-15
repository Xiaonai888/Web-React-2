import { REFERRAL_WELCOME_GIFT_REFERENCE } from '../utils/referralWelcomeGiftEvent.js'
const UUID = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i
const fail = code => Object.assign(new Error(code), {code})
// Reuse the existing authenticated Mail endpoint. No retries or extra reads.
export async function claimReferralWelcomeGift({baseUrl, token, userId, mailId, isCurrent, signal, fetcher = globalThis.fetch} = {}) {
  if (!UUID.test(mailId ?? '') || !UUID.test(userId ?? '') || !token || typeof isCurrent !== 'function' || !isCurrent() || signal?.aborted) throw fail('REFERRAL_GIFT_SESSION_CHANGED')
  const response = await fetcher(`${String(baseUrl).replace(/\/$/, '')}/api/mails/${encodeURIComponent(mailId)}/claim`, {
    method: 'PATCH', headers: {Authorization: `Bearer ${token}`}, cache: 'no-store', signal,
  })
  const data = await response.json().catch(() => null)
  if (!isCurrent() || signal?.aborted) throw fail('REFERRAL_GIFT_SESSION_CHANGED')
  if (!response.ok || data?.ok !== true) throw fail('REFERRAL_GIFT_CLAIM_FAILED')
  const mail = data.mail
  if (data.coins !== 20000 || data.vouchers !== 100 || typeof data.already_claimed !== 'boolean' || mail?.id !== mailId || mail.user_id !== userId || mail.reference_id !== REFERRAL_WELCOME_GIFT_REFERENCE || !Number.isFinite(Date.parse(mail.claimed_at)) || data.wallet?.user_id !== userId) throw fail('REFERRAL_GIFT_INVALID_RESPONSE')
  return data
}
