import { sellerId } from '../services/sellerApi.js'
import { sellerBookPath, sellerReturnState, sellerStoreViewState, readSellerStoreView } from './sellerNavigation.js'

// Navigation metadata only. Never trust it for ownership, prices, payment,
// eligibility, or attribution. Existing Author Store handles these checks.
export function sellerPdfPurchasePath(pdf) {
  try {
    const username = pdf?.authorPageUsername
    if (typeof username !== 'string' || !/^[a-z0-9_][a-z0-9_.-]{0,79}$/.test(username)) return null
    return `/author/page/${encodeURIComponent(username)}/store/product/${sellerId(pdf.productId)}`
  } catch { return null }
}
export function sellerPdfPurchaseTarget(pdf, slug, storyId, state) {
  const path = sellerPdfPurchasePath(pdf)
  if (!path) return null
  try {
    return {
      path,
      state: {
        ...sellerReturnState(slug, storyId),
        ...sellerStoreViewState(slug, readSellerStoreView(state, slug)),
        from: sellerBookPath(slug, storyId),
        sellerPdfReturn: { version: 1, productId: sellerId(pdf.productId), authorPageUsername: pdf.authorPageUsername },
      },
    }
  } catch { return null }
}
