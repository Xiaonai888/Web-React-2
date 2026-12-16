import { useCallback, useEffect, useRef, useState } from 'react'
import { captureNovelSelection, currentNovelRange, restoreNovelSelection } from './NovelSelectionEngine.js'
import { executeNovelFormat, readNovelFormatState } from './NovelFormattingEngine.js'

const isTool = node => Boolean(node?.closest?.('[data-novel-format-tool]'))
const fail = (reason='Selection unavailable') => ({ok:false,changed:false,reason})
const same = (a,b) => a && b && a.editor===b.editor && a.start===b.start && a.end===b.end && a.collapsed===b.collapsed && a.text===b.text
function installRange(editor,range) {
  const selection=editor.ownerDocument.getSelection(); selection.removeAllRanges(); selection.addRange(range)
}
function selectWord(editor,range) {
  if(!range.collapsed) return true
  const doc=editor.ownerDocument
  let node=range.startContainer, offset=range.startOffset
  if(node.nodeType!==3) {
    const next=node.childNodes[offset], prev=node.childNodes[offset-1]
    const find=(n,last)=>{if(!n)return null;if(n.nodeType===3)return n;const w=doc.createTreeWalker(n,4);let v=w.nextNode();if(last&&v){let q;while((q=w.nextNode()))v=q}return v}
    node=find(next,false)||find(prev,true);if(!node)return false
    offset=next&&next.contains(node)?0:node.length
  }
  const text=node.data; if(!text.trim())return false
  let start=offset,end=offset
  if(typeof Intl.Segmenter==='function') {
    const segments=[...new Intl.Segmenter(/[\u1780-\u17ff]/.test(text)?'km':undefined,{granularity:'word'}).segment(text)]
    const word=segments.find(s=>s.isWordLike&&offset>=s.index&&offset<s.index+s.segment.length)||segments.find(s=>s.isWordLike&&offset===s.index+s.segment.length)
    if(word){start=word.index;end=start+word.segment.length}
  } else if(!/[\u1780-\u17ff]/.test(text)) {
    const letter=c=>Boolean(c)&&/[\p{L}\p{M}\p{N}_]/u.test(c)
    while(start>0&&letter(text[start-1]))start--
    while(end<text.length&&letter(text[end]))end++
  }
  if(end<=start)return false // never guess a Khmer word boundary without segmentation
  const next=doc.createRange();next.setStart(node,start);next.setEnd(node,end);installRange(editor,next);return true
}
function allSelected(editor,range) {
  if(range.collapsed)return false
  const full=editor.ownerDocument.createRange();full.selectNodeContents(editor)
  return range.toString()===full.toString() && range.cloneContents().querySelectorAll('img').length===editor.querySelectorAll('img').length
}

export default function useNovelTextController({editorRef,root,enabled,isComposingRef,savedSelectionRef,setBoldActive,setItalicActive,setAlignmentMode}) {
  const prepared=useRef(null), interaction=useRef(false), cursorMenu=useRef(false), epoch=useRef(0), refresh=useRef(()=>{}), formatting=useRef(false)
  const [popup,setPopup]=useState(null)
  const remember=useCallback(()=>{
    const editor=editorRef.current
    if(!enabled||!editor||isComposingRef.current)return null
    const range=currentNovelRange(editor);if(!range)return null
    savedSelectionRef.current=range.cloneRange()
    const state=readNovelFormatState(editor)
    if(state){setBoldActive(state.bold);setItalicActive(state.italic);setAlignmentMode(state.alignment)}
    return range
  },[enabled,editorRef,isComposingRef,savedSelectionRef,setBoldActive,setItalicActive,setAlignmentMode])
  const prepare=useCallback(event=>{
    if(!enabled||event.button>0||isComposingRef.current)return
    const editor=editorRef.current,snapshot=captureNovelSelection(editor)
    prepared.current=snapshot?{snapshot,html:editor.innerHTML}:null
    event.preventDefault()
  },[enabled,editorRef,isComposingRef])
  const take=useCallback(()=>{
    const editor=editorRef.current,pending=prepared.current;prepared.current=null
    if(!enabled||!editor||isComposingRef.current)return null
    if(pending&&(pending.snapshot.editor!==editor||pending.html!==editor.innerHTML))return null
    return pending?.snapshot||captureNovelSelection(editor)
  },[enabled,editorRef,isComposingRef])
  const execute=useCallback((command,beforeChange)=>{
    const editor=editorRef.current,snapshot=take();if(!snapshot)return fail()
    formatting.current=true
    try {const result=executeNovelFormat(editor,command,snapshot,beforeChange);remember();refresh.current();return result}
    finally {formatting.current=false}
  },[editorRef,take,remember])
  const executeAction=useCallback(async(command,beforeChange)=>{
    const editor=editorRef.current,snapshot=take();if(!snapshot)return fail()
    const doc=editor.ownerDocument,win=doc.defaultView
    const range=restoreNovelSelection(editor,snapshot,{focus:true});if(!range)return fail()
    const original=editor.innerHTML,token=epoch.current
    const stillCurrent=()=>editorRef.current===editor&&editor.isConnected&&epoch.current===token&&editor.innerHTML===original&&same(captureNovelSelection(editor),snapshot)
    const complete=(changed=false)=>{remember();refresh.current();return {ok:true,changed}}
    if(command==='selectAll') {
      const all=doc.createRange();all.selectNodeContents(editor);installRange(editor,all);cursorMenu.current=false;return complete()
    }
    if(command==='select') {
      if(!selectWord(editor,range))return fail('Select a word using the native selection handles.')
      cursorMenu.current=false;return complete()
    }
    if(command==='copy'||command==='cut') {
      if(range.collapsed)return fail()
      let copied=false
      try{copied=doc.execCommand('copy')}catch{}
      if(!copied&&win.navigator.clipboard?.writeText)try{await win.navigator.clipboard.writeText(range.toString());copied=true}catch{}
      if(!copied)return fail('Clipboard unavailable. Use the native Copy command.')
      if(!stillCurrent())return command==='copy'?{ok:true,changed:false}:fail('Selection changed; copied without deleting.')
      if(command==='copy')return complete()
      beforeChange?.(original)
      try {doc.execCommand('delete',false,null)}catch{}
      if(editor.innerHTML===original) {
        const target=currentNovelRange(editor);if(!target||target.collapsed||!same(captureNovelSelection(editor),snapshot))return fail('Copied without deleting.')
        target.deleteContents();target.collapse(true);installRange(editor,target)
      }
      cursorMenu.current=false;return complete(editor.innerHTML!==original)
    }
    if(command==='paste') {
      let text
      try{if(!win.navigator.clipboard?.readText)throw Error();text=await win.navigator.clipboard.readText()}catch{return fail('Paste requires clipboard permission. Use the native menu.')}
      if(!stillCurrent())return fail('Selection changed; paste cancelled.')
      if(!text)return complete()
      beforeChange?.(original)
      // Plain text only: never inject clipboard HTML into the editor.
      let inserted=false
      try{inserted=doc.execCommand('insertText',false,text)}catch{}
      if(!inserted&&editor.innerHTML===original) {
        const target=currentNovelRange(editor);if(!target||!same(captureNovelSelection(editor),snapshot))return fail('Paste cancelled.')
        target.deleteContents();const fragment=doc.createDocumentFragment();let last=null
        text.replace(/\r\n?/g,'\n').split('\n').forEach((line,i)=>{if(i){last=doc.createElement('br');fragment.appendChild(last)}if(line){last=doc.createTextNode(line);fragment.appendChild(last)}})
        if(last){target.insertNode(fragment);target.setStartAfter(last);target.collapse(true);installRange(editor,target)}
      }
      cursorMenu.current=false;return complete(editor.innerHTML!==original)
    }
    return fail('Unknown text action')
  },[editorRef,take,remember])

  useEffect(()=>{
    prepared.current=null;interaction.current=false;cursorMenu.current=false;epoch.current++;setPopup(null)
    if(!enabled||!root)return
    const doc=root.ownerDocument,win=doc.defaultView
    let frame=0,timer=0,down=null,lastTap=null,dragging=false
    const hide=()=>setPopup(null)
    const update=()=>{
      frame=0
      const range=remember()
      if(!interaction.current||!range||isComposingRef.current||(range.collapsed&&!cursorMenu.current)||(!range.collapsed&&!range.toString().trim())){if(!prepared.current)hide();return}
      if(dragging&&!cursorMenu.current)return
      const rects=Array.from(range.getClientRects()).filter(r=>r.height&&(r.width||range.collapsed))
      if(!rects.length)return hide()
      const first=rects[0],last=rects[rects.length-1],v=win.visualViewport
      const left=v?.offsetLeft||0,top=v?.offsetTop||0,right=left+(v?.width||win.innerWidth),bottom=top+(v?.height||win.innerHeight)
      if(last.bottom<top||first.top>bottom)return hide()
      const available=right-left-16,width=Math.min(230,available),height=64
      if(width<142)return hide()
      const below=last.bottom+16,above=first.top-height-16
      const y=below+height<=bottom-8?below:above>=top+8?above:null
      if(y===null)return hide()
      const center=(last.left+last.right)/2,x=Math.max(left+8,Math.min(right-width-8,center-width/2))
      const mode=range.collapsed?'cursor':'selected',all=mode==='selected'&&allSelected(root,range),canPaste=typeof win.navigator.clipboard?.readText==='function'
      const next={x,y,width,mode,all,canPaste,session:epoch.current}
      setPopup(old=>old&&Object.keys(next).every(k=>old[k]===next[k])?old:next)
    }
    const schedule=()=>{if(!frame)frame=win.requestAnimationFrame(update)}
    refresh.current=schedule
    const stopTimer=()=>{win.clearTimeout(timer);timer=0}
    const reset=()=>{epoch.current++;prepared.current=null;interaction.current=false;cursorMenu.current=false;dragging=false;stopTimer();hide()}
    const downHandler=event=>{
      if(isTool(event.target))return
      if(!root.contains(event.target)){reset();return}
      epoch.current++;prepared.current=null;interaction.current=true;cursorMenu.current=false;dragging=true;hide();stopTimer()
      down={id:event.pointerId,x:event.clientX,y:event.clientY,touch:event.pointerType!=='mouse',time:Date.now(),moved:false}
      if(down.touch)timer=win.setTimeout(()=>{cursorMenu.current=true;dragging=false;schedule()},550)
    }
    const moveHandler=event=>{if(down&&down.id===event.pointerId&&Math.hypot(event.clientX-down.x,event.clientY-down.y)>12){down.moved=true;stopTimer()}}
    const upHandler=event=>{
      if(!down||down.id!==event.pointerId)return
      const tap=down;down=null;stopTimer();dragging=false
      if(tap.touch&&!tap.moved&&Date.now()-tap.time<400) {
        const now=Date.now(),double=lastTap&&now-lastTap.time<350&&Math.hypot(tap.x-lastTap.x,tap.y-lastTap.y)<24
        lastTap=double?null:{...tap,time:now}
        if(double){const token=epoch.current;win.requestAnimationFrame(()=>{if(token!==epoch.current)return;const r=currentNovelRange(root);if(r?.collapsed){if(!selectWord(root,r))cursorMenu.current=true}schedule()})}
      }
      schedule()
    }
    const cancelHandler=()=>{stopTimer();down=null;dragging=false;schedule()}
    const doubleClick=()=>{interaction.current=true;dragging=false;const r=currentNovelRange(root);if(r?.collapsed)selectWord(root,r);schedule()}
    const contextMenu=()=>{interaction.current=true;cursorMenu.current=true;dragging=false;schedule()} // leave native menus and handles available
    const keyup=event=>{if(event.key==='Escape'){reset();return}interaction.current=true;dragging=false;schedule()}
    const input=()=>{cursorMenu.current=false;if(!formatting.current)epoch.current++;schedule()}
    doc.addEventListener('pointerdown',downHandler,true);doc.addEventListener('pointermove',moveHandler,true);doc.addEventListener('pointerup',upHandler,true);doc.addEventListener('pointercancel',cancelHandler,true)
    doc.addEventListener('selectionchange',schedule);root.addEventListener('dblclick',doubleClick);root.addEventListener('contextmenu',contextMenu);root.addEventListener('keyup',keyup);root.addEventListener('input',input);root.addEventListener('touchend',schedule,{passive:true})
    win.addEventListener('resize',schedule);doc.addEventListener('scroll',schedule,true);win.visualViewport?.addEventListener('resize',schedule);win.visualViewport?.addEventListener('scroll',schedule)
    return()=>{epoch.current++;refresh.current=()=>{};stopTimer();win.cancelAnimationFrame(frame);doc.removeEventListener('pointerdown',downHandler,true);doc.removeEventListener('pointermove',moveHandler,true);doc.removeEventListener('pointerup',upHandler,true);doc.removeEventListener('pointercancel',cancelHandler,true);doc.removeEventListener('selectionchange',schedule);root.removeEventListener('dblclick',doubleClick);root.removeEventListener('contextmenu',contextMenu);root.removeEventListener('keyup',keyup);root.removeEventListener('input',input);root.removeEventListener('touchend',schedule);win.removeEventListener('resize',schedule);doc.removeEventListener('scroll',schedule,true);win.visualViewport?.removeEventListener('resize',schedule);win.visualViewport?.removeEventListener('scroll',schedule)}
  },[enabled,root,remember,isComposingRef])
  return {remember,prepare,execute,executeAction,popup}
}
