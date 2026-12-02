import { useCallback, useEffect, useRef, useState } from 'react'
import { managedTelegramApi as api, TELEGRAM_CONNECTION_LIMIT, readPendingTelegramConnection, setPendingTelegramConnection } from './authorAutoPostManagedTelegramApi.js'

const primary = 'w-full rounded-full bg-[var(--shadow-text-primary,#151925)] px-4 py-3 text-sm font-semibold text-[var(--shadow-bg-card,#fff)] disabled:cursor-not-allowed disabled:opacity-40'
const secondary = 'w-full rounded-full border border-[var(--shadow-border)] px-4 py-3 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-40'
const messages = {
  AUTHOR_AUTO_POST_DISABLED: 'Telegram Auto Post is temporarily unavailable.',
  AUTHOR_AUTO_POST_CONFLICT: 'This destination is already connected or belongs to another author.',
  AUTHOR_AUTO_POST_CONNECTION_LIMIT: 'You can connect up to two destinations. Disconnect one first.',
  AUTHOR_AUTO_POST_TELEGRAM_PERMISSION_REQUIRED: 'Please grant the bot permission to publish, then try again.',
  AUTHOR_AUTO_POST_TELEGRAM_CONFIG_REQUIRED: 'Telegram Bot is temporarily unavailable.',
}
const errorText = error => messages[error?.code] || error?.message || 'Telegram connection failed. Please try again.'

export default function AuthorAutoPostTelegramConnect({ authorId, count, available, busy, onConnected }) {
  const [session, setSession] = useState(() => { const p = readPendingTelegramConnection(); return p?.authorId === authorId ? p : null })
  const [working, setWorking] = useState(false)
  const [ready, setReady] = useState(null)
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  const sessionRef = useRef(session)
  const pending = useRef(null)
  const alive = useRef(false)
  const lastCheck = useRef(0)
  const current = useRef({available,busy,onConnected})
  current.current = {available,busy,onConnected}
  const saveSession = useCallback(value => {
    sessionRef.current = value
    setPendingTelegramConnection(value)
    if (alive.current) setSession(value)
  }, [])
  const run = useCallback(async (action, kind) => {
    if (pending.current || current.current.busy || !current.current.available) return
    const controller = new AbortController()
    pending.current = controller
    setWorking(true); setError(''); setNotice('')
    if (action === 'start' || action === 'cancel') setReady(null)
    const valid = () => alive.current && !controller.signal.aborted
    try {
      if (action === 'start') {
        if (count >= TELEGRAM_CONNECTION_LIMIT) return
        const result = await api.startFor(kind, controller.signal)
        if (!valid()) return
        saveSession({authorId, kind, expires: Date.parse(result.expiresAt)})
        lastCheck.current = Date.now()
        // Same HTTPS navigation approach as Author Page > Telegram Bot.
        // Telegram handles the app handoff; browser landing page is its fallback.
        window.location.href = result.authorizationUrl
        return
      }
      if (action === 'cancel') {
        await api.cancel(controller.signal)
        if (valid()) { saveSession(null); setNotice('Connection cancelled.') }
        return
      }
      if (!sessionRef.current) return
      lastCheck.current = Date.now()
      let result = await api.status(controller.signal)
      if (!valid()) return
      // Explicit selection in Telegram is the user's consent. The authenticated
      // session and administrator rights are independently verified by the server.
      if (result.phase === 'ready') {
        // The group /start token is visible in the group. Show the verified
        // destination before committing that link; channel selection is private.
        if (sessionRef.current.kind === 'group' && action !== 'confirm') {
          setReady(result.displayName); return
        }
        result = await api.confirm(controller.signal)
      }
      if (!valid()) return
      if (result.phase === 'connected') {
        setReady(null); saveSession(null)
        setNotice('Connected successfully.')
        await current.current.onConnected?.(result)
      } else if (['expired','cancelled'].includes(result.phase)) {
        setReady(null); saveSession(null)
        setNotice('Connection session ended. Tap Connect to try again.')
      } else if (['pending','bound'].includes(result.phase)) {
        setNotice('Finish choosing your destination in Telegram, then return here.')
      } else throw new Error('Invalid Telegram connection status.')
    } catch (e) {
      if (valid()) setError(errorText(e))
    } finally {
      if (pending.current === controller) pending.current = null
      if (valid()) setWorking(false)
    }
  }, [authorId, count, saveSession])
  const runRef = useRef(run)
  runRef.current = run
  useEffect(() => {
    alive.current = true
    const check = () => {
      if (document.visibilityState !== 'visible' || !sessionRef.current || pending.current || Date.now() - lastCheck.current < 2000 || !current.current.available || current.current.busy) return
      lastCheck.current = Date.now()
      void runRef.current('status')
    }
    // Event-driven checks only; no polling timer. Manual Check is a recovery action.
    check()
    window.addEventListener('focus', check)
    window.addEventListener('pageshow', check)
    document.addEventListener('visibilitychange', check)
    return () => {
      alive.current = false
      if (pending.current) { pending.current.abort(); pending.current = null; lastCheck.current = 0 }
      window.removeEventListener('focus', check)
      window.removeEventListener('pageshow', check)
      document.removeEventListener('visibilitychange', check)
    }
  }, [authorId])
  const disabled = busy || working || !available
  const full = count >= TELEGRAM_CONNECTION_LIMIT
  return <div className="space-y-3">
    <div className="rounded-2xl bg-[var(--shadow-bg-soft)] p-4 text-center">
      <div className="mx-auto mb-3 grid h-11 w-11 place-items-center rounded-xl bg-[var(--shadow-bg-card,var(--shadow-bg-soft))]"><i className="fa-brands fa-telegram text-[29px] text-[#229ED9]" aria-hidden="true"/></div>
      <h3 className="text-sm font-semibold">Telegram Auto Post</h3>
      <p className="mt-2 text-xs leading-relaxed text-[var(--shadow-text-tertiary)]">Automatically publish your stories to up to 2 Telegram channels or groups for free.</p>
      <p className="mt-2 text-xs font-semibold">{count}/{TELEGRAM_CONNECTION_LIMIT} Connected</p>
    </div>
    {!full && <div className="space-y-2 rounded-xl border border-[var(--shadow-border)] p-3">
      <h4 className="text-xs font-semibold">How to connect</h4>
      <ol className="list-decimal space-y-1 pl-4 text-xs leading-relaxed text-[var(--shadow-text-tertiary)]">
        <li>Tap Connect Telegram Channel or Group.</li>
        <li>Select your destination in Telegram. For a channel, tap Start and Choose Channel in the bot.</li>
        <li>Add the Shadow Bot as an administrator and allow posting.</li>
        <li>Return to Shadow. Your connection will be checked automatically; confirm the group name if prompted.</li>
      </ol>
    </div>}
    {!session && <>
      <button type="button" className={primary} disabled={disabled || full} onClick={()=>void run('start','channel')}>{working?'Connecting…':'Connect Telegram Channel'}</button>
      <button type="button" className={secondary} disabled={disabled || full} onClick={()=>void run('start','group')}>{working?'Connecting…':'Connect Telegram Group'}</button>
    </>}
    {session && <div className="space-y-2">
      <p role="status" className="text-xs text-[var(--shadow-text-tertiary)]">Waiting for Telegram · {session.kind === 'channel' ? 'Channel' : 'Group'}</p>
      {ready ? <><p className="break-words text-sm font-medium">{ready}</p><button type="button" className={primary} disabled={disabled} onClick={()=>void run('confirm')}>Confirm group connection</button></> : <button type="button" className={primary} disabled={disabled} onClick={()=>void run('status')}>{working?'Checking…':'Check connection'}</button>}
      <button type="button" className={secondary} disabled={disabled} onClick={()=>void run('cancel')}>Cancel connection</button>
    </div>}
    {full && <p className="text-center text-xs text-[var(--shadow-text-tertiary)]">Connection limit reached. Disconnect one to add another.</p>}
    {!available && <p className="text-xs text-[var(--shadow-text-tertiary)]">Telegram is temporarily unavailable.</p>}
    {notice && <p role="status" className="text-xs">{notice}</p>}
    {error && <p role="alert" className="break-words text-xs text-red-500">{error}</p>}
  </div>
}
