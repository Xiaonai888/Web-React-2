import { sellerId } from '../services/sellerApi.js'
import { readSellerReaderAuthState } from './sellerReaderNavigation.js'

// Router metadata only. Never use this as payment or attribution evidence.
// Retain the existing Mine story-language onboarding and scope its continuation
// to the account created by Register. No storage, extra API calls or raw URLs.
export function buildSellerOnboardingState(authState, readerId) {
  try {
    const id = sellerId(readerId)
    const target = readSellerReaderAuthState(authState)
    return target ? { sellerOnboardingReturn: { version: 1, readerId: id, ...target } } : null
  } catch {
    return null
  }
}

export function sellerOnboardingDestination(state, activeReaderId, reason) {
  // Opening Settings is an explicit alternative chosen by the reader.
  if (reason !== undefined && reason !== 'continue' && reason !== 'skip') return null
  try {
    const pending = state?.sellerOnboardingReturn
    if (pending?.version !== 1 || sellerId(pending.readerId) !== sellerId(activeReaderId)) return null
    const target = readSellerReaderAuthState(pending)
    return target ? { path: target.returnTo, state: target.returnState } : null
  } catch {
    return null
  }
}
