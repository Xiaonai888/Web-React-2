import { useCallback, useEffect, useRef, useState } from 'react'
import { captureNovelSelection, currentNovelRange } from './NovelSelectionEngine.js'
import { executeNovelFormat, readNovelFormatState } from './NovelFormattingEngine.js'

const isTool = node => Boolean(node?.closest?.('[data-novel-format-tool]'))
const touchDevice = win => win.matchMedia('(any-pointer: coarse), (max-width: 767px)').matches

export default function useNovelTextController({ editorRef, root, enabled, isComposingRef, savedSelectionRef, setBoldActive, setItalicActive, setAlignmentMode }) {
  const prepared = useRef(null)
  const interaction = useRef(false)
  const [popup, setPopup] = useState(null)
  const remember = useCallback(() => {
    const editor = editorRef.current
    if (!enabled || !editor || isComposingRef.current) return null
    const range = currentNovelRange(editor)
    if (!range) return null
    savedSelectionRef.current = range.cloneRange() // existing image/undo flow
    const state = readNovelFormatState(editor)
    if (state) {
      setBoldActive(state.bold)
      setItalicActive(state.italic)
      setAlignmentMode(state.alignment)
    }
    return range
  }, [enabled, editorRef, isComposingRef, savedSelectionRef, setBoldActive, setItalicActive, setAlignmentMode])

  const prepare = useCallback(event => {
    if (!enabled || event.button > 0 || isComposingRef.current) return
    const editor = editorRef.current
    const snapshot = captureNovelSelection(editor)
    prepared.current = snapshot ? { snapshot, html: editor.innerHTML } : null
    event.preventDefault() // before the button takes focus, for mouse, pen and touch
  }, [enabled, editorRef, isComposingRef])

  const execute = useCallback((command, beforeChange) => {
    const editor = editorRef.current
    if (!enabled || !editor || isComposingRef.current) return { ok: false, changed: false }
    const pending = prepared.current
    prepared.current = null
    // Prefer the fresh native range; use the pre-pointer snapshot only if unchanged.
    const live = captureNovelSelection(editor)
    if (pending && (pending.snapshot.editor !== editor || pending.html !== editor.innerHTML)) return { ok: false, changed: false }
    const snapshot = pending ? pending.snapshot : live
    if (!snapshot) return { ok: false, changed: false }
    const result = executeNovelFormat(editor, command, snapshot, beforeChange)
    remember()
    return result
  }, [enabled, editorRef, isComposingRef, remember])

  useEffect(() => {
    prepared.current = null
    interaction.current = false
    setPopup(null)
    if (!enabled || !root) return
    const doc = root.ownerDocument, win = doc.defaultView
    let frame = 0
    const hide = () => setPopup(null)
    const update = () => {
      frame = 0
      const range = remember()
      if (!interaction.current || !touchDevice(win) || !range || range.collapsed || !range.toString().trim()) {
        if (!prepared.current) hide()
        return
      }
      const rects = Array.from(range.getClientRects()).filter(r => r.width && r.height)
      if (!rects.length) return hide()
      const first = rects[0], last = rects[rects.length - 1]
      const v = win.visualViewport
      const left = v?.offsetLeft || 0, top = v?.offsetTop || 0
      const right = left + (v?.width || win.innerWidth), bottom = top + (v?.height || win.innerHeight)
      if (last.bottom < top || first.top > bottom) return hide()
      const width = Math.min(252, right - left - 16)
      if (width < 160) return hide()
      const height = 48
      // Put our formatting row below the selection when possible; native menus
      // are left untouched. Clamp it to the visible viewport / keyboard.
      const below = last.bottom + 14, above = first.top - height - 14
      const y = below + height <= bottom - 8 ? below : above >= top + 8 ? above : null
      if (y == null) return hide()
      const center = (last.left + last.right) / 2
      const x = Math.max(left + 8, Math.min(right - width - 8, center - width / 2))
      setPopup(old => old && old.x === x && old.y === y && old.width === width ? old : { x, y, width })
    }
    const schedule = () => { if (!frame) frame = win.requestAnimationFrame(update) }
    const begin = () => { interaction.current = true; prepared.current = null; schedule() }
    const pointerDown = event => {
      if (root.contains(event.target)) begin()
      else if (!isTool(event.target)) { interaction.current = false; prepared.current = null; hide() }
    }
    const selectionChange = () => schedule()
    doc.addEventListener('pointerdown', pointerDown, true)
    doc.addEventListener('selectionchange', selectionChange)
    root.addEventListener('focus', begin)
    root.addEventListener('keyup', begin)
    root.addEventListener('touchend', schedule, { passive: true })
    win.addEventListener('resize', schedule)
    doc.addEventListener('scroll', schedule, true)
    win.visualViewport?.addEventListener('resize', schedule)
    win.visualViewport?.addEventListener('scroll', schedule)
    return () => {
      win.cancelAnimationFrame(frame)
      doc.removeEventListener('pointerdown', pointerDown, true)
      doc.removeEventListener('selectionchange', selectionChange)
      root.removeEventListener('focus', begin)
      root.removeEventListener('keyup', begin)
      root.removeEventListener('touchend', schedule)
      win.removeEventListener('resize', schedule)
      doc.removeEventListener('scroll', schedule, true)
      win.visualViewport?.removeEventListener('resize', schedule)
      win.visualViewport?.removeEventListener('scroll', schedule)
    }
  }, [enabled, root, remember])

  return { remember, prepare, execute, popup }
}
