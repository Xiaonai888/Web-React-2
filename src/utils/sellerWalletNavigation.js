import { sellerId } from '../services/sellerApi.js'

// Navigation only. Reuse the existing Referral transfer, withdrawal and bank
// QR pages and their authenticated request/intent journal. No wallet writes,
// new token storage, payment details or arbitrary return URLs in route state.
const FINANCE = '/seller/manage/finance'
const TRANSFER = '/me/referral/transfer'
const WITHDRAW = '/me/referral/withdraw'
const PAYMENT = '/me/referral/payment'

function context(state, readerId, ready) {
  if (ready !== true || state?.sellerWalletReturn?.version !== 1) return null
  try {
    const id = sellerId(readerId)
    if (sellerId(state.sellerWalletReturn.readerId) !== id) return null
    return { sellerWalletReturn: { version: 1, readerId: id } }
  } catch { return null }
}

// Call from SellerRuntime with the active reader identity and shared flag.
export function sellerWalletTarget(action, readerId, ready = false) {
  if (ready !== true || !['transfer', 'withdraw'].includes(action)) return null
  try {
    return {
      path: action === 'transfer' ? TRANSFER : WITHDRAW,
      state: { sellerWalletReturn: { version: 1, readerId: sellerId(readerId) } },
    }
  } catch { return null }
}

// Call only in the existing ReferralRoute withdrawal page's payment callback.
// A normal Referral visit has no Seller state and retains its current behavior.
export function sellerWalletPaymentTarget(state, readerId, ready = false) {
  const safe = context(state, readerId, ready)
  return safe ? { path: PAYMENT, state: safe } : null
}

// Call in ReferralRoute's existing onBack callback. On account switch, bad
// context or a disabled flag, use the existing Referral back destination.
export function sellerWalletBack(page, state, readerId, ready = false) {
  const safe = context(state, readerId, ready)
  if (!safe) return null
  if (page === 'payment') return { path: WITHDRAW, state: safe }
  if (page === 'transfer' || page === 'withdraw') return { path: FINANCE }
  return null
}
