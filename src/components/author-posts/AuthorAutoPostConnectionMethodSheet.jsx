import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Globe, Copy, ChevronRight } from 'lucide-react'
import { connectionPolicy } from './authorAutoPostConnectionPolicy.js'

export default function AuthorAutoPostConnectionMethodSheet({ platform, busy = false, onClose, onChoose }) {
  const panel = useRef(null)
  const close = useRef(onClose)
  const locked = useRef(busy)
  close.current = onClose
  locked.current = busy
  const policy = connectionPolicy(platform)
  const [setupLink, setSetupLink] = useState('')
  const [notice, setNotice] = useState('')
  const gesture = useRef(null)
  const [dragY, setDragY] = useState(0)
  const [dragging, setDragging] = useState(false)
  function beginDrag(event) {
    if (locked.current || !event.isPrimary || event.button !== 0 || gesture.current) return
    gesture.current = { id: event.pointerId, startY: event.clientY, startX: event.clientX }
    event.currentTarget.setPointerCapture(event.pointerId)
    setDragging(true)
  }
  function moveDrag(event) {
    const current = gesture.current
    if (!current || current.id !== event.pointerId) return
    setDragY(Math.max(0, event.clientY - current.startY))
  }
  function endDrag(event) {
    const current = gesture.current
    if (!current || current.id !== event.pointerId) return
    gesture.current = null
    const dy = event.clientY - current.startY
    const dx = event.clientX - current.startX
    setDragging(false)
    setDragY(0)
    if (!locked.current && (dy >= 80 || (Math.abs(dy) <= 5 && Math.abs(dx) <= 5))) close.current?.()
  }
  function cancelDrag(event) {
    if (gesture.current?.id !== event.pointerId) return
    gesture.current = null
    setDragging(false)
    setDragY(0)
  }
  async function copySetupLink() {
    if (busy || !policy.oauth) return
    const url = new URL('/author/auto-post', window.location.origin)
    url.searchParams.set('connect', platform)
    setSetupLink(url.href)
    try {
      await navigator.clipboard.writeText(url.href)
      setNotice('Copied. Sign in to the same Shadow account on your other device.')
    } catch {
      setNotice('Select and copy this link manually.')
    }
  }
  useEffect(() => {
    const previous = document.activeElement
    const oldOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    panel.current?.focus()
    function keydown(event) {
      if (event.key === 'Escape' && !locked.current) close.current?.()
      if (event.key !== 'Tab') return
      const nodes = [...(panel.current?.querySelectorAll('button:not([disabled]), a[href], input:not([disabled])') || [])]
      if (!nodes.length) { event.preventDefault(); return }
      const first = nodes[0], last = nodes[nodes.length - 1]
      if (event.shiftKey && (document.activeElement === first || document.activeElement === panel.current || !panel.current?.contains(document.activeElement))) { event.preventDefault(); last.focus() }
      else if (!event.shiftKey && (document.activeElement === last || document.activeElement === panel.current || !panel.current?.contains(document.activeElement))) { event.preventDefault(); first.focus() }
    }
    document.addEventListener('keydown', keydown)
    return () => {
      document.body.style.overflow = oldOverflow
      document.removeEventListener('keydown', keydown)
      if (previous instanceof HTMLElement && previous.isConnected) previous.focus()
    }
  }, [])
  const option = 'flex w-full items-center gap-3 rounded-xl border border-[var(--shadow-border)] p-3 text-left disabled:opacity-50'
  return createPortal(<div className="author-profile-theme fixed inset-0 z-[1000] flex items-end justify-center bg-black/50 sm:items-center" onClick={()=>{if(!locked.current)close.current?.()}}>
    <section ref={panel} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="author-auto-post-method-title" onClick={e=>e.stopPropagation()} style={{ transform: `translateY(${dragY}px)`, transition: dragging ? 'none' : 'transform 180ms ease-out' }} className="max-h-[85dvh] w-full max-w-[480px] overflow-y-auto rounded-t-2xl bg-[var(--shadow-bg-card,#fff)] p-4 pb-[max(20px,env(safe-area-inset-bottom))] text-[var(--shadow-text-primary)] outline-none sm:rounded-2xl">
      <button type="button" aria-label="Drag down or press to close" disabled={busy} onPointerDown={beginDrag} onPointerMove={moveDrag} onPointerUp={endDrag} onPointerCancel={cancelDrag} onLostPointerCapture={cancelDrag} onClick={event=>{if(event.detail===0&&!locked.current)close.current?.()}} className="-mt-2 mb-1 flex h-8 w-full touch-none select-none items-center justify-center cursor-grab active:cursor-grabbing disabled:cursor-default"><span aria-hidden="true" className="h-1 w-9 rounded-full bg-[var(--shadow-border)]"/></button>
      <div className="flex items-center gap-3"><i aria-hidden="true" className={`${policy.icon} text-xl`}/><h2 id="author-auto-post-method-title" className="flex-1 font-semibold">Connect {policy.label}</h2></div>
      <p className="mb-4 mt-2 text-sm text-[var(--shadow-text-tertiary)]">Choose how you want to connect your account.</p>
      <div className="space-y-2">
        <button type="button" className={option} disabled={busy} onClick={()=>onChoose('web')}><Globe size={21} className="shrink-0"/><span className="min-w-0 flex-1"><strong className="block text-sm">Continue with Web</strong><span className="block text-xs opacity-70">Connect using your browser</span></span><ChevronRight size={17}/></button>
        {policy.oauth && <button type="button" className={option} disabled={busy} onClick={copySetupLink}><Copy size={21} className="shrink-0"/><span className="min-w-0 flex-1"><strong className="block text-sm">Copy setup link</strong><span className="block text-xs opacity-70">Connect on another browser or device</span></span><ChevronRight size={17}/></button>}
        {setupLink && <div className="space-y-2"><input aria-label="Connection setup link" readOnly value={setupLink} onFocus={e=>e.target.select()} className="w-full rounded-lg border border-[var(--shadow-border)] bg-transparent p-2 text-xs"/><p role="status" className="text-xs">{notice}</p></div>}
      </div>
      <p className="mt-4 text-xs text-[var(--shadow-text-tertiary)]">{platform==='instagram'?'Connect through a linked Facebook Page. ':''}The setup link does not contain a token or authorize an account. Sign in to the same Shadow account and start the connection on your chosen device.</p>
    </section>
  </div>,document.body)
}
