// Native selection is the source of truth; offsets are only a recovery bookmark.
export function currentNovelRange(editor) {
  const selection = editor?.ownerDocument.getSelection()
  if (!selection?.rangeCount) return null
  const range = selection.getRangeAt(0)
  return editor.contains(range.startContainer) && editor.contains(range.endContainer) ? range : null
}

function textOffset(editor, node, offset) {
  const before = editor.ownerDocument.createRange()
  before.selectNodeContents(editor)
  before.setEnd(node, offset)
  return before.toString().length
}

export function captureNovelSelection(editor) {
  const range = currentNovelRange(editor)
  if (!range) return null
  const selection = editor.ownerDocument.getSelection()
  return {
    editor, range: range.cloneRange(), collapsed: range.collapsed,
    start: textOffset(editor, range.startContainer, range.startOffset),
    end: textOffset(editor, range.endContainer, range.endOffset),
    text: range.toString(),
    backward: !range.collapsed && selection.anchorNode === range.endContainer && selection.anchorOffset === range.endOffset,
  }
}

function pointAt(editor, offset, rightBias) {
  const walker = editor.ownerDocument.createTreeWalker(editor, 4) // SHOW_TEXT
  let remaining = offset
  let last = null
  while (walker.nextNode()) {
    const node = walker.currentNode
    if (!node.length) continue
    last = node
    if (remaining < node.length || (!rightBias && remaining === node.length)) return [node, remaining]
    remaining -= node.length
  }
  return last && remaining === 0 ? [last, last.length] : null
}

function matches(editor, range, snapshot) {
  if (!range || !editor.contains(range.startContainer) || !editor.contains(range.endContainer)) return false
  return range.collapsed === snapshot.collapsed && range.toString() === snapshot.text &&
    textOffset(editor, range.startContainer, range.startOffset) === snapshot.start &&
    textOffset(editor, range.endContainer, range.endOffset) === snapshot.end
}

export function restoreNovelSelection(editor, snapshot, { focus = false, allowTextRecovery = true } = {}) {
  if (!editor || snapshot?.editor !== editor || !editor.isConnected) return null
  const selection = editor.ownerDocument.getSelection()
  if (!selection) return null
  if (focus && editor.ownerDocument.activeElement !== editor) {
    try { editor.focus({ preventScroll: true }) } catch { editor.focus() }
  }
  const live = currentNovelRange(editor)
  if (matches(editor, live, snapshot)) return live
  let range = snapshot.range
  if (!matches(editor, range, snapshot)) {
    // Never guess a lost caret, image-only range or empty selection.
    if (!allowTextRecovery || snapshot.collapsed || !snapshot.text) return null
    const start = pointAt(editor, snapshot.start, true)
    const end = pointAt(editor, snapshot.end, false)
    if (!start || !end) return null
    range = editor.ownerDocument.createRange()
    range.setStart(...start)
    range.setEnd(...end)
    if (!matches(editor, range, snapshot)) return null
  }
  try {
    if (snapshot.backward && selection.setBaseAndExtent) {
      selection.setBaseAndExtent(range.endContainer, range.endOffset, range.startContainer, range.startOffset)
    } else {
      selection.removeAllRanges()
      selection.addRange(range)
    }
  } catch { return null }
  return currentNovelRange(editor)
}
