import { useSyncExternalStore } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { getActiveReaderToken, getReaderSessionIdentity } from '../../utils/readerActiveAccount.js'
import { subscribeReaderAccountChanges } from '../../utils/readerAccountSessionManager.js'
import { buildSeoAuthPath, normalizeSeoReturnTo } from '../../seo/seoReturnTo.js'
import { sellerReaderAuthState } from '../../utils/sellerReaderNavigation.js'

function readReaderToken() {
  try {
    const token = getActiveReaderToken()
    // Local session shape is a UI hint only. Backend must verify signature, expiry,
    // device session, account lifecycle and content permission before any data read.
    return getReaderSessionIdentity(token) ? token : ''
  } catch {
    return ''
  }
}
function subscribe(listener) {
  const unsubscribe = subscribeReaderAccountChanges(listener)
  if (typeof window === 'undefined') return unsubscribe
  window.addEventListener('focus', listener)
  window.addEventListener('pageshow', listener)
  document.addEventListener('visibilitychange', listener)
  return () => {
    unsubscribe()
    window.removeEventListener('focus', listener)
    window.removeEventListener('pageshow', listener)
    document.removeEventListener('visibilitychange', listener)
  }
}
const readServerToken = () => ''

// Wrap the component at the route boundary, before its fetch effects can mount.
// Pass an explicit guestFallback only if it is a static title-only view.
// This does not grant API access, create a session, or verify JWTs in the browser.
export default function MemberContentGate({ children, guestFallback = null }) {
  const location = useLocation()
  const token = useSyncExternalStore(subscribe, readReaderToken, readServerToken)
  if (token) return children
  if (guestFallback !== null) return guestFallback
  const returnTo = normalizeSeoReturnTo(location.pathname)

const authState = returnTo
  ? sellerReaderAuthState(returnTo, location.state) || {
      returnTo
    }
  : undefined

return (
  <Navigate
    replace
    to={buildSeoAuthPath('login', returnTo)}
    state={authState}
  />
)
}
