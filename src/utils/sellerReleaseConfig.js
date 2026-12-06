// UI release gates only. Backend policy, session verification and payment
// readiness remain authoritative. Do not set the flags until staging passes.
// Supply import.meta.env from the existing providers; no requests or storage.
export function resolveSellerWebFlags(env = {}) {
  const ready = env.VITE_SHADOW_SELLER_RUNTIME_READY === 'true'
  const trackingReady = ready && env.VITE_SHADOW_SELLER_TRACKING_READY === 'true'
  const avatarReady = ready && env.VITE_SHADOW_SELLER_AVATAR_READY === 'true'
  // SellerFinancePage currently uses a single walletReady flag for both
  // buttons. Require the full existing Referral flow, including QR review.
  const walletReady = ready && env.VITE_SHADOW_SELLER_WALLET_READY === 'true' &&
    env.VITE_SHADOW_REFERRAL_READ_READY === 'true' &&
    env.VITE_SHADOW_REFERRAL_WRITE_READY === 'true' &&
    env.VITE_SHADOW_REFERRAL_QR_READY === 'true' &&
    env.VITE_SHADOW_REFERRAL_WITHDRAWAL_READY === 'true'
  return Object.freeze({ ready, trackingReady, walletReady, avatarReady })
}
