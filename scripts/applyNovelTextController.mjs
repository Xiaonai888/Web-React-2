import { readFileSync, writeFileSync, existsSync, mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { resolve } from 'node:path'
const path = resolve('src/pages/Author/EpisodeEditorPage.jsx')
const base = resolve('src/pages/Author/novel-editor')
for (const f of ['NovelSelectionEngine.js','NovelFormattingEngine.js','useNovelTextController.js','NovelSelectionPopup.jsx']) {
  if (!existsSync(resolve(base,f))) throw new Error(`Missing ${f}; extract ZIP into Web-React-2 root first.`)
}
const original = readFileSync(path,'utf8')
const newline = original.includes('\r\n') ? '\r\n' : '\n'
let code = original.replace(/\r\n/g,'\n')
if (code.includes('import useNovelTextController from')) {
  console.log('Already applied; no file changed.'); process.exit(0)
}
function replace(old, next, expected = 1) {
  const count = code.split(old).length - 1
  if (count !== expected) throw new Error(`Patch stopped (expected ${expected}, found ${count}): ${old.slice(0,100)}. No changes written.`)
  code = code.split(old).join(next)
}
replace("import { useCallback, useEffect, useMemo, useRef, useState } from 'react'", "import { useCallback, useEffect, useMemo, useRef, useState } from 'react'\nimport useNovelTextController from './novel-editor/useNovelTextController.js'\nimport NovelSelectionPopup from './novel-editor/NovelSelectionPopup.jsx'")
replace('function ToolButton({ Icon, label, onClick, active = false, disabled = false, guideAnchor }) {','function ToolButton({ Icon, label, onClick, onPrepare, active = false, disabled = false, guideAnchor }) {')
replace('      data-creation-guide={guideAnchor}\n      onMouseDown={(event) => event.preventDefault()}','      data-creation-guide={guideAnchor}\n      data-novel-format-tool={onPrepare ? true : undefined}\n      onPointerDown={onPrepare}\n      onMouseDown={(event) => event.preventDefault()}')
replace('  const updateFormattingState = useCallback(() => {',`  const novelText = useNovelTextController({
    editorRef, root: proofreadingRoot, enabled: storyType === 'novel',
    isComposingRef, savedSelectionRef, setBoldActive, setItalicActive, setAlignmentMode,
  })

  const updateFormattingState = useCallback(() => {`)
replace('  const saveEditorSelection = useCallback(() => {\n    const editor = editorRef.current', '  const saveEditorSelection = useCallback(() => {\n    if (storyType === \'novel\') return novelText.remember()\n    const editor = editorRef.current')
replace('  }, [updateFormattingState])','  }, [updateFormattingState, storyType, novelText.remember])')
replace(`  const runEditorCommand = (command, value = null) => {
    recordEditorSnapshot()`, `  const runEditorCommand = (command, value = null) => {
    if (storyType === 'novel') {
      const result = novelText.execute(command, (html) => {
        recordEditorSnapshot(html)
        resetEditorHistoryGrouping()
      })
      if (result.changed) {
        setContent(editorRef.current?.innerHTML || '')
        markUnsaved()
      }
      return result.ok
    }
    recordEditorSnapshot()`)
replace(`    runEditorCommand(command)
    setAlignmentMode(nextAlignment)`, `    const applied = runEditorCommand(command)
    if (storyType !== 'novel' || applied) setAlignmentMode(nextAlignment)`)
for (const anchor of ["onClick={() => runEditorCommand('bold')}", "onClick={() => runEditorCommand('italic')}", 'onClick={handleAlignmentChange}']) {
  replace(anchor, `onPrepare={storyType === 'novel' ? novelText.prepare : undefined}\n    ${anchor}`, 2)
}
replace('                  className="rich-episode-editor min-h-', '                  data-novel-text-editor={storyType === \'novel\' ? true : undefined}\n                  className="rich-episode-editor min-h-')
replace('  .rich-episode-editor:empty::before {', `  [data-novel-text-editor]::selection,
  [data-novel-text-editor] *::selection {
    background-color: #C7DDF8;
    color: #202124;
  }

  .rich-episode-editor:empty::before {`)
replace('                {editorFocused || showNovelCreationGuide ? (',`                {storyType === 'novel' ? <NovelSelectionPopup
                  position={novelText.popup}
                  onPrepare={novelText.prepare}
                  onCommand={runEditorCommand}
                  bold={boldActive}
                  italic={italicActive}
                  alignment={alignmentMode}
                  labels={{ bold: getDisplayText('episodeEditor.bold'), italic: getDisplayText('episodeEditor.italic') }}
                /> : null}

                {editorFocused || showNovelCreationGuide ? (`)
// Normalize browser-generated inline styles to the existing safe strong/em schema.
// Explicit normal inside a styled span is handled by the inherited formatting walk.
replace('  const appendSafeNode = (inputNode, outputParent) => {\n    if (inputNode.nodeType === Node.TEXT_NODE) {\n      outputParent.appendChild(outputDocument.createTextNode(inputNode.textContent || \'\'))\n      return\n    }', `  const appendSafeNode = (inputNode, outputParent, inherited = { bold: false, italic: false }) => {
    if (inputNode.nodeType === Node.TEXT_NODE) {
      let node = outputDocument.createTextNode(inputNode.textContent || '')
      if (inherited.italic && node.textContent) {
        const em = outputDocument.createElement('em'); em.appendChild(node); node = em
      }
      if (inherited.bold && node.textContent) {
        const strong = outputDocument.createElement('strong'); strong.appendChild(node); node = strong
      }
      outputParent.appendChild(node)
      return
    }`)
replace(`    const safeTag =
      tagName === 'b' || tagName === 'strong'
        ? 'strong'
        : tagName === 'i' || tagName === 'em'
          ? 'em'
          : tagName === 'p' || tagName === 'div'
            ? 'p'
            : null

    if (!safeTag) {
      Array.from(inputNode.childNodes).forEach((child) => appendSafeNode(child, outputParent))`, `    const weight = String(inputNode.style?.fontWeight || '').toLowerCase()
    const fontStyle = String(inputNode.style?.fontStyle || '').toLowerCase()
    const format = {
      bold: weight === 'normal' || weight === '400' || weight === 'lighter' || (/^\\d+$/.test(weight) && Number(weight) < 600)
        ? false : weight === 'bold' || weight === 'bolder' || Number(weight) >= 600 || tagName === 'b' || tagName === 'strong' || inherited.bold,
      italic: fontStyle === 'normal' ? false : fontStyle === 'italic' || fontStyle.startsWith('oblique') || tagName === 'i' || tagName === 'em' || inherited.italic,
    }
    const safeTag = tagName === 'p' || tagName === 'div' ? 'p' : null

    if (!safeTag) {
      Array.from(inputNode.childNodes).forEach((child) => appendSafeNode(child, outputParent, format))`)
replace('    Array.from(inputNode.childNodes).forEach((child) => appendSafeNode(child, outputElement))','    Array.from(inputNode.childNodes).forEach((child) => appendSafeNode(child, outputElement, format))')
// Prevent an unfocused state sync from replacing live native selected nodes unnecessarily.
replace('  if (!editor || isComposingRef.current || editor.contains(document.activeElement)) return\n  const safeHtml = normalizeEpisodeHtml(content)\n  if (editor.innerHTML !== safeHtml) editor.innerHTML = safeHtml', `  if (!editor || isComposingRef.current || editor.contains(document.activeElement)) return
  if (storyType === 'novel' && editor.innerHTML === content) return
  const safeHtml = normalizeEpisodeHtml(content)
  if (editor.innerHTML !== safeHtml) editor.innerHTML = safeHtml`)
// Ensure the shortcut handler itself was never modified.
function keyboardBlock(src) {
  const start = src.indexOf('  const handleEditorKeyDown = (event) => {')
  const end = src.indexOf('  const onCropComplete',start)
  if (start < 0 || end < 0) throw new Error('Keyboard handler not found')
  return src.slice(start,end)
}
if (keyboardBlock(original.replace(/\r\n/g,'\n')) !== keyboardBlock(code)) throw new Error('Shortcut handler was modified; aborted.')
const backup = resolve(mkdtempSync(resolve(tmpdir(), 'shadow-novel-text-')), 'EpisodeEditorPage.jsx.bak')
writeFileSync(backup, original)
writeFileSync(path, code.replace(/\n/g,newline))
console.log('Updated EpisodeEditorPage.jsx. Shortcut handler unchanged. Backup: '+backup)
