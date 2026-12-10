import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { finishGuideStage, isGuidePending, skipAllGuideStages } from './creationGuideProgress.mjs'
import { GUIDE_BUTTONS, guideLocale } from './creationGuideText.mjs'
import { getDisplayLanguageId, useDisplayTranslation } from '../../../utils/displayLanguage'

const CHANGE_EVENT = 'shadow-author-creation-guide-change'
const clamp = (value, min, max) => Math.max(min, Math.min(max, value))
function visibleTarget(selector) {
  if (!selector) return null
  return Array.from(document.querySelectorAll(selector)).find(node => {
    const rect = node.getBoundingClientRect()
    const style = window.getComputedStyle(node)
    return rect.width > 0 && rect.height > 0 && style.visibility !== 'hidden' && style.display !== 'none'
  }) || null
}
function targetBounds(node) {
  if (!node) return null
  const rect = node.getBoundingClientRect()
  const w = window.innerWidth, h = window.innerHeight
  const left = Math.max(6, rect.left - 6), right = Math.min(w - 6, rect.right + 6)
  const top = Math.max(6, rect.top - 6), bottom = Math.min(h - 6, rect.bottom + 6)
  if (right <= left || bottom <= top) return null
  return { left, top, width: right - left, height: bottom - top }
}
function GuideOverlay({ type, stage, steps, language, onClose }) {
  const [index, setIndex] = useState(0)
  const [position, setPosition] = useState(null)
  const panelRef = useRef(null)
  const nextRef = useRef(null)
  const current = steps[index]
  const selector = current?.selector
  const words = Object.fromEntries(Object.entries(GUIDE_BUTTONS).map(([key, value]) => [key, value[language]]))
  const last = index === steps.length - 1

  useLayoutEffect(() => {
    if (!current) return undefined
    let frame = 0
    const node = visibleTarget(selector)
    if (node) {
      const rect = node.getBoundingClientRect()
      if (rect.top < 20 || rect.bottom > window.innerHeight - 30 || rect.left < 6 || rect.right > window.innerWidth - 6) node.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'instant' })
    }
    function measure() {
      const target = targetBounds(visibleTarget(selector))
      const viewportW = window.innerWidth, viewportH = window.innerHeight
      const width = Math.min(360, Math.max(0, viewportW - 24))
      const height = panelRef.current?.getBoundingClientRect().height || 230
      let left = (viewportW - width) / 2, top = (viewportH - height) / 2
      if (target) {
        left = clamp(target.left + target.width / 2 - width / 2, 12, Math.max(12, viewportW - width - 12))
        const below = viewportH - target.top - target.height - 14
        const above = target.top - 14
        top = below >= height || below >= above ? target.top + target.height + 12 : target.top - height - 12
      }
      setPosition({ target, panel: { width, left, top: clamp(top, 12, Math.max(12, viewportH - height - 12)) } })
    }
    function schedule() { cancelAnimationFrame(frame); frame = requestAnimationFrame(measure) }
    measure()
    window.addEventListener('resize', schedule)
    window.addEventListener('scroll', schedule, true)
    const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(schedule) : null
    if (panelRef.current) observer?.observe(panelRef.current)
    if (node) observer?.observe(node)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('resize', schedule)
      window.removeEventListener('scroll', schedule, true)
      observer?.disconnect()
    }
  }, [selector, index])

  useEffect(() => { nextRef.current?.focus({ preventScroll: true }) }, [index])
  useEffect(() => {
    const prior = document.activeElement
    return () => { if (prior instanceof HTMLElement && prior.isConnected) prior.focus({ preventScroll: true }) }
  }, [])

  function complete(skip) {
    if (skip) skipAllGuideStages(type)
    else finishGuideStage(type, stage)
    window.dispatchEvent(new Event(CHANGE_EVENT))
    onClose()
  }
  if (!current) return null
  return createPortal(
    <div className="fixed inset-0 z-[1000]" role="dialog" aria-modal="true" aria-label={words.title} onKeyDown={event => {
      if (event.key !== 'Tab') return
      const buttons = [...(panelRef.current?.querySelectorAll('button:not([disabled])') || [])]
      if (event.shiftKey && document.activeElement === buttons[0]) { event.preventDefault(); buttons.at(-1)?.focus() }
      else if (!event.shiftKey && document.activeElement === buttons.at(-1)) { event.preventDefault(); buttons[0]?.focus() }
    }}>
      {position?.target ? <div className="pointer-events-none fixed rounded-[14px] ring-2 ring-[#a78bfa]" style={{ ...position.target, boxShadow: '0 0 0 9999px rgba(17,24,39,.76)' }} /> : <div className="absolute inset-0 bg-[#111827]/75" />}
      <div className="absolute inset-0 touch-none" />
      <section ref={panelRef} className="fixed max-h-[calc(100dvh-24px)] overflow-y-auto rounded-[20px] bg-[var(--shadow-bg-elevated)] p-4 shadow-2xl ring-1 ring-[var(--shadow-border)]" style={position?.panel || { width: 'min(360px, calc(100vw - 24px))', left: 12, top: 12, visibility: 'hidden' }}>
        <div className="flex items-center justify-between gap-2 text-[11px] font-semibold">
          <span className="text-[#8b5cf6]">{words.title}</span>
          <span className="text-[var(--shadow-text-tertiary)]">{index + 1}/{steps.length}</span>
        </div>
        <h2 className="mt-3 text-[16px] font-bold leading-6 text-[var(--shadow-text-primary)]">{current.title}</h2>
        <p className="mt-2 text-[13px] leading-6 text-[var(--shadow-text-secondary)]">{current.description}</p>
        <div className="mt-4 flex gap-1" aria-hidden="true">
          {steps.map((item, i) => <span key={item.id} className={`h-1.5 rounded-full ${i === index ? 'w-7 bg-[#7c3aed]' : i < index ? 'w-3 bg-[#c4b5fd]' : 'w-3 bg-[var(--shadow-border)]'}`} />)}
        </div>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
          <button type="button" className="min-h-10 px-1 text-[12px] font-medium text-[var(--shadow-text-secondary)]" onClick={() => complete(true)}>{words.skip}</button>
          <div className="flex flex-wrap items-center gap-2">
            {index > 0 && <button type="button" className="min-h-10 rounded-full border border-[var(--shadow-border)] px-3 text-[12px] font-medium text-[var(--shadow-text-primary)]" onClick={() => setIndex(i => i - 1)}>{words.back}</button>}
            <button ref={nextRef} type="button" className="min-h-10 rounded-full bg-[#7c3aed] px-4 text-[12px] font-semibold text-white" onClick={() => last ? complete(false) : setIndex(i => i + 1)}>{last ? words.done : words.next}</button>
          </div>
        </div>
      </section>
    </div>, document.body)
}

export default function AuthorCreationGuide({ enabled = false, type, stage, steps = [] }) {
  useDisplayTranslation()
  const language = guideLocale(getDisplayLanguageId())
  const [, refresh] = useState(0)
  useEffect(() => {
    if (!enabled) return undefined
    const update = () => refresh(value => value + 1)
    window.addEventListener(CHANGE_EVENT, update)
    window.addEventListener('storage', update)
    return () => { window.removeEventListener(CHANGE_EVENT, update); window.removeEventListener('storage', update) }
  }, [enabled])
  if (!enabled || !steps.length || typeof document === 'undefined' || !isGuidePending(type, stage)) return null
  return <GuideOverlay key={`${type}:${stage}`} type={type} stage={stage} steps={steps} language={language} onClose={() => refresh(value => value + 1)} />
}
