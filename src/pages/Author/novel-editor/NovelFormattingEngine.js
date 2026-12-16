import { captureNovelSelection, currentNovelRange, restoreNovelSelection } from './NovelSelectionEngine.js'

const ALIGNMENT = { justifyLeft: 'left', justifyCenter: 'center', justifyRight: 'right' }
const INLINE = new Set(['bold', 'italic'])

// Only paragraph elements actually containing the selected text/caret are targets.
// Soft line breaks (BR) are part of a paragraph, as in Word.
function paragraphOf(editor, node) {
  const element = node.nodeType === 1 ? node : node.parentElement
  const block = element?.closest('p,div')
  return block && block !== editor && editor.contains(block) ? block : null
}
function paragraphTargets(editor, range) {
  if (range.collapsed) {
    const p = paragraphOf(editor, range.startContainer)
    return p ? [p] : []
  }
  const targets = new Set()
  const walker = editor.ownerDocument.createTreeWalker(editor, 4)
  let hasRootText = false
  while (walker.nextNode()) {
    const node = walker.currentNode
    if (!node.length || !range.intersectsNode(node)) continue
    const start = node === range.startContainer ? range.startOffset : 0
    const end = node === range.endContainer ? range.endOffset : node.length
    if (end <= start) continue
    const p = paragraphOf(editor, node)
    if (p) targets.add(p)
    else hasRootText = true
  }
  // Root-level text can be represented by the browser's native paragraph command.
  // Do not mix it with explicit block changes: a native command could affect the root.
  return hasRootText ? null : [...targets]
}

export function readNovelFormatState(editor) {
  const range = currentNovelRange(editor)
  if (!range) return null
  const doc = editor.ownerDocument
  const state = command => { try { return Boolean(doc.queryCommandState(command)) } catch { return false } }
  const block = paragraphOf(editor, range.startContainer)
  const align = block ? doc.defaultView.getComputedStyle(block).textAlign : ''
  return { bold: state('bold'), italic: state('italic'), alignment: align === 'center' || state('justifyCenter') ? 'center' : align === 'right' || state('justifyRight') ? 'right' : 'left' }
}

export function executeNovelFormat(editor, command, snapshot, beforeChange) {
  if (!editor || (!INLINE.has(command) && !(command in ALIGNMENT))) return { ok: false, changed: false }
  const range = restoreNovelSelection(editor, snapshot, { focus: true })
  if (!range) return { ok: false, changed: false }
  const doc = editor.ownerDocument
  const previous = editor.innerHTML
  const alignment = ALIGNMENT[command]
  const targets = alignment ? paragraphTargets(editor, range) : null
  const rootStyle = editor.getAttribute('style')
  beforeChange?.(previous)
  let executed = false
  try {
    if (alignment && targets?.length) {
      targets.forEach(p => { p.style.textAlign = alignment })
      executed = true
    } else {
      // Same native formatting mechanism as Ctrl+B/Ctrl+I. Do not change shortcut handlers.
      executed = doc.execCommand(command, false, null)
      // Native alignment can wrap raw root text into a paragraph. Reject any
      // browser behavior that applies the alignment to the editor itself.
      if (alignment && editor.getAttribute('style') !== rootStyle) {
        if (rootStyle === null) editor.removeAttribute('style')
        else editor.setAttribute('style', rootStyle)
        editor.innerHTML = previous
        restoreNovelSelection(editor, snapshot)
        return { ok: false, changed: false, reason: 'root-alignment' }
      }
    }
  } catch { return { ok: false, changed: editor.innerHTML !== previous } }
  if (!snapshot.collapsed) restoreNovelSelection(editor, snapshot)
  const current = captureNovelSelection(editor)
  return { ok: Boolean(executed), changed: editor.innerHTML !== previous, selection: current }
}
