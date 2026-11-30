import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { CheckCircle2, Globe, Smartphone, X } from 'lucide-react'
import { managedTelegramApi as api } from './authorAutoPostManagedTelegramApi.js'

const option = 'flex w-full items-center gap-3 rounded-xl border border-[var(--shadow-border)] p-3 text-left disabled:opacity-50'
const primary = 'w-full rounded-xl bg-[var(--author-theme-primary,#7c3aed)] px-4 py-3 text-sm font-semibold text-white disabled:opacity-50'
const knownPhases = ['pending','bound','ready','connected','expired','cancelled']
export default function AuthorAutoPostManagedTelegramSheet({ onClose, onConnected, busy = false }) {
  const [status, setStatus] = useState(null)
  const [links, setLinks] = useState(null)
  const [working, setWorking] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const pending = useRef(null)
  const mounted = useRef(false)
  const panel = useRef(null)
  const close = useRef(onClose)
  const locked = useRef(busy)
  close.current = onClose
  locked.current = busy || working
  useEffect(() => {
    mounted.current = true
    const previous = document.activeElement, overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    panel.current?.focus()
    const keydown = e => {
      if (e.key === 'Escape' && !locked.current) close.current?.()
      if (e.key !== 'Tab') return
      const nodes = [...(panel.current?.querySelectorAll('button:not([disabled]),a[href]') || [])]
      if (!nodes.length) { e.preventDefault(); return }
      const first = nodes[0], last = nodes[nodes.length - 1]
      if (!panel.current?.contains(document.activeElement) || document.activeElement === panel.current || (e.shiftKey && document.activeElement === first) || (!e.shiftKey && document.activeElement === last)) { e.preventDefault(); (e.shiftKey ? last : first).focus() }
    }
    document.addEventListener('keydown', keydown)
    return () => {
      mounted.current = false
      pending.current?.abort()
      pending.current = null
      document.body.style.overflow = overflow
      document.removeEventListener('keydown', keydown)
      if (previous instanceof HTMLElement && previous.isConnected) previous.focus()
    }
  }, [])
  async function run(action) {
    if (pending.current || busy) return
    const controller = new AbortController()
    pending.current = controller
    setWorking(true); setError(''); setNotice('')
    try {
      const result = await api[action](controller.signal)
      if (!knownPhases.includes(result.phase)) throw new Error('Invalid Telegram connection status.')
      if (!mounted.current || controller.signal.aborted) return
      setStatus(result)
      if (action === 'start') setLinks({ authorizationUrl: result.authorizationUrl, appUrl: result.appUrl })
      if (['expired','cancelled','connected'].includes(result.phase)) setLinks(null)
      if (result.phase === 'connected') {
        await onConnected?.(result)
      } else if (action === 'status' && ['pending','bound'].includes(result.phase)) setNotice('Still waiting for your Telegram selection. Choose a channel or group, then check again.')
    } catch (e) {
      if (mounted.current && !controller.signal.aborted) setError(e.message || 'Telegram connection failed. Try again.')
    } finally {
      if (pending.current === controller) pending.current = null
      if (mounted.current && !controller.signal.aborted) setWorking(false)
    }
  }
  const disabled = busy || working
  const waiting = ['pending','bound'].includes(status?.phase)
  return createPortal(<div className="author-profile-theme fixed inset-0 z-[1000] flex items-end justify-center bg-black/50 sm:items-center" onClick={()=>{if(!disabled)onClose()}}>
    <section ref={panel} role="dialog" aria-modal="true" aria-labelledby="managed-telegram-title" tabIndex={-1} onClick={e=>e.stopPropagation()} className="max-h-[85dvh] w-full max-w-[480px] space-y-3 overflow-y-auto rounded-t-2xl bg-[var(--shadow-bg-card,#fff)] p-4 pb-[max(20px,env(safe-area-inset-bottom))] text-[var(--shadow-text-primary)] outline-none sm:rounded-2xl">
      <div className="mx-auto h-1 w-9 rounded-full bg-[var(--shadow-border)] sm:hidden"/>
      <div className="flex items-center gap-3"><i className="fa-brands fa-telegram text-xl" aria-hidden="true"/><h2 id="managed-telegram-title" className="flex-1 font-semibold">Connect Telegram</h2><button type="button" aria-label="Close" disabled={disabled} onClick={onClose} className="grid h-9 w-9 place-items-center"><X size={20}/></button></div>
      <p className="text-sm text-[var(--shadow-text-tertiary)]">Choose your channel or group and allow Shadow to publish. No bot token or API key is required.</p>
      {!status && <><button type="button" className={primary} disabled={disabled} onClick={()=>run('start')}>Start connection</button><button type="button" className={option} disabled={disabled} onClick={()=>run('status')}>Resume existing connection</button></>}
      {waiting && <>
        {links && <div className="space-y-2"><a className={option} href={links.appUrl}><Smartphone size={21}/><span>Open Telegram App</span></a><a className={option} href={links.authorizationUrl} target="_blank" rel="noopener noreferrer"><Globe size={21}/><span>Continue via Telegram link</span></a></div>}
        <p className="text-sm">1. Press Start in Shadow Bot. 2. Choose Channel or Group. 3. Grant posting permission and return here.</p>
        <button type="button" className={primary} disabled={disabled} onClick={()=>run('status')}>Check connection</button>
        <button type="button" className={option} disabled={disabled} onClick={()=>run('start')}>Start a new connection</button>
      </>}
      {status?.phase==='ready' && <><div className="rounded-xl border border-[var(--shadow-border)] p-3"><p className="flex items-center gap-2 text-sm font-medium"><CheckCircle2 size={17} className="text-green-600"/> Posting permission verified</p><p className="mt-2 break-words font-semibold">{status.displayName}</p></div><button type="button" className={primary} disabled={disabled} onClick={()=>run('confirm')}>Confirm connection</button></>}
      {['expired','cancelled'].includes(status?.phase) && <><p className="text-sm">Connection session ended. Start again.</p><button type="button" className={primary} disabled={disabled} onClick={()=>run('start')}>Start connection</button></>}
      {status?.phase==='connected' && <><p className="flex items-center gap-2 text-sm text-green-600"><CheckCircle2 size={18}/> Connected successfully</p><button type="button" className={primary} disabled={disabled} onClick={onClose}>Done</button></>}
      {(waiting || status?.phase==='ready') && <button type="button" className={option} disabled={disabled} onClick={()=>run('cancel')}>Cancel connection</button>}
      {working && <p role="status" className="text-xs">Processing…</p>}
      {notice && <p role="status" className="text-sm text-[var(--shadow-text-tertiary)]">{notice}</p>}
      {error && <p role="alert" className="break-words text-sm text-red-500">{error}</p>}
    </section>
  </div>, document.body)
}
