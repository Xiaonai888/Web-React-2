import { useSyncExternalStore } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { getAuthToken } from '../../config/api'
import { getReaderSessionIdentity } from '../../utils/readerActiveAccount'
import { subscribeReaderAccountChanges } from '../../utils/readerAccountSessionManager'
import { getDisplayLanguageId, useDisplayTranslation } from '../../utils/displayLanguage'

// A stable session key (not the JWT) survives token renewal but changes on account/session switch.
function snapshot() {
  const identity = getReaderSessionIdentity(getAuthToken())
  return identity ? JSON.stringify([identity.userId, identity.sessionId, identity.deviceId, identity.jwtId]) : ''
}
function subscribe(listener) {
  const unsubscribe = subscribeReaderAccountChanges(listener)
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
export function useCharacterSessionKey() {
  return useSyncExternalStore(subscribe, snapshot, () => '')
}
export function CharacterAccountNotice({ forbidden = false }) {
  useDisplayTranslation()
  const km = getDisplayLanguageId() === 'km'
  const location = useLocation()
  // Existing LoginPage supports this route state. Registration uses its existing flow.
  const returnTo = location.pathname + location.search
  return <section className="mx-auto max-w-md space-y-3 rounded-xl border border-[var(--shadow-border)] p-5 text-center text-[var(--shadow-text-primary)]">
    <i className="fa-solid fa-lock text-2xl" aria-hidden="true" />
    <h2 className="font-bold">{forbidden ? (km ? 'គណនីនេះមិនអាចចូលប្រើបានទេ' : 'This account cannot access characters') : (km ? 'ត្រូវការគណនី Shadow' : 'Shadow account required')}</h2>
    <p className="text-sm opacity-70">{km ? 'សូមចូលគណនី ឬបង្កើតគណនី ដើម្បីមើលព័ត៌មានតួអង្គ។' : 'Sign in or create an account to view character details.'}</p>
    <Link to="/register" className="block rounded-xl bg-[#171923] px-4 py-3 font-semibold text-white">{km ? 'បង្កើតគណនី' : 'Create Account'}</Link>
    <Link to="/login" state={{returnTo}} className="block rounded-xl border border-[var(--shadow-border)] px-4 py-3 font-semibold">{km ? 'ចូលគណនី' : 'Login'}</Link>
  </section>
}
