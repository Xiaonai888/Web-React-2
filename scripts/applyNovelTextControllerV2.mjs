import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { resolve } from 'node:path'
const file=resolve('src/pages/Author/EpisodeEditorPage.jsx')
for(const name of ['NovelSelectionEngine.js','NovelFormattingEngine.js','useNovelTextController.js','NovelSelectionPopup.jsx']) {
  if(!existsSync(resolve('src/pages/Author/novel-editor',name))) throw Error(`Missing ${name}`)
}
const original=readFileSync(file,'utf8'), newline=original.includes('\r\n')?'\r\n':'\n'
let code=original.replace(/\r\n/g,'\n')
if(code.includes('const runNovelPopupAction =')) {
  if(!code.includes('onCommand={handleNovelPopupCommand}') || !code.includes('novelText.executeAction')) throw Error('Partial V2 integration; inspect file')
  console.log('V2 already applied.');process.exit(0)
}
if(!code.includes('const novelText = useNovelTextController({'))throw Error('V1 controller not integrated. No file changed.')
function replace(from,to,expected=1){const count=code.split(from).length-1;if(count!==expected)throw Error(`Patch stopped: expected ${expected}, got ${count}: ${from.slice(0,120)}. No file changed.`);code=code.split(from).join(to)}
replace('  const handleAlignmentChange = () => {',`  const runNovelPopupAction = async (command) => {
    const targetEditor = editorRef.current
    try {
      const result = await novelText.executeAction(command, (html) => {
        recordEditorSnapshot(html)
        resetEditorHistoryGrouping()
      })
      if (targetEditor !== editorRef.current) return
      if (result.changed) {
        setContent(editorRef.current?.innerHTML || '')
        markUnsaved()
      }
      if (!result.ok && result.reason) showToast(result.reason)
    } catch {
      showToast('Text action unavailable. Try selecting the text again.')
    }
  }

  const handleNovelPopupCommand = (command) => {
    if (['select', 'selectAll', 'copy', 'cut', 'paste'].includes(command)) {
      void runNovelPopupAction(command)
      return
    }
    runEditorCommand(command)
  }

  const handleAlignmentChange = () => {`)
replace('                  onCommand={runEditorCommand}\n                  bold={boldActive}', '                  onCommand={handleNovelPopupCommand}\n                  bold={boldActive}')
// Match mobile native paragraph creation for ordinary desktop Enter.
// Preserve Ctrl/Cmd+Enter, Shift+Enter and every other keyboard shortcut.
replace("    if (key === 'enter' && isDesktopKeyboard && !event.altKey) {\n      event.preventDefault()", "    if (key === 'enter' && isDesktopKeyboard && !event.altKey) {\n      // Novel V2: ordinary Enter uses the same native paragraph flow as mobile.\n      if (storyType === 'novel' && !event.ctrlKey && !event.metaKey && !event.shiftKey) return\n      event.preventDefault()")
if(!code.includes('background-color: #C7DDF8;'))throw Error('V1 selection color missing')
// Verify only targeted replacements above took place; fail before any write if anchors differ.
writeFileSync(file,code.replace(/\n/g,newline))
console.log('Novel V2 connected; native Bold/Italic shortcuts, selection color and publish logic unchanged.')
