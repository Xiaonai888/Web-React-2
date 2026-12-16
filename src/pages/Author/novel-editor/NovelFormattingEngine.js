import { captureNovelSelection, currentNovelRange, restoreNovelSelection } from './NovelSelectionEngine.js'

const ALIGNMENT = { justifyLeft: 'left', justifyCenter: 'center', justifyRight: 'right' }
const INLINE = new Set(['bold', 'italic'])
const unchanged = () => ({ ok: false, changed: false })
const blockSelector = 'p,div'

// Compare DOM boundary points, not visual rows (which change with viewport width).
function compare(doc, a, b) {
  const x = doc.createRange(), y = doc.createRange()
  x.setStart(...a); x.collapse(true); y.setStart(...b); y.collapse(true)
  return x.compareBoundaryPoints(0, y)
}
function bounds(range) { return [[range.startContainer, range.startOffset], [range.endContainer, range.endOffset]] }
function selected(range, line) {
  const doc = range.startContainer.ownerDocument
  const [a,b] = bounds(range)
  if(range.collapsed) return compare(doc,a,line.start)>=0 && compare(doc,a,line.end)<=0
  if(compare(doc,a,line.end)>=0 || compare(doc,b,line.start)<=0) return false
  const start=compare(doc,a,line.start)>0?a:line.start, end=compare(doc,b,line.end)<0?b:line.end
  return makeRange(doc,start,end).toString().length>0
}
function makeRange(doc, start, end) { const r=doc.createRange(); r.setStart(...start); r.setEnd(...end); return r }
function around(node, after=false) { const p=node.parentNode; return [p, Array.prototype.indexOf.call(p.childNodes,node)+Number(after)] }
function explicitAlignment(editor, block) {
  const style = block && block !== editor ? editor.ownerDocument.defaultView.getComputedStyle(block).textAlign : 'left'
  return ['left','center','right'].includes(style) ? style : 'left'
}

// A unit is a leaf paragraph or a contiguous run of raw inline nodes at editor root.
// Never apply an alignment to an ancestor containing other independent paragraphs.
function unitsOf(editor) {
  const units = []
  function visit(host) {
    let run = []
    function flush() {
      if (!run.length) return
      const start=around(run[0]), end=around(run[run.length-1],true)
      units.push({ host, nodes:run, start, end, whole:host!==editor && run.length===host.childNodes.length })
      run=[]
    }
    for (const node of Array.from(host.childNodes)) {
      if (node.nodeType===1 && node.matches(blockSelector)) {
        flush()
        if (node.childNodes.length) visit(node)
        else units.push({host:node,nodes:[],start:[node,0],end:[node,0],whole:true})
      } else if (node.nodeType===1 && node.matches('img,hr,table,ul,ol,figure,[contenteditable="false"]')) {
        flush() // standalone media must not be moved by text alignment
      } else if (node.nodeType===1 && node.querySelector(blockSelector)) {
        flush() // unsupported nesting: fail closed rather than align an ancestor
      } else run.push(node)
    }
    flush()
  }
  visit(editor)
  return units
}
function linesOf(unit) {
  const doc=unit.host.ownerDocument, breaks=[]
  for(const node of unit.nodes) {
    if(node.nodeType!==1) continue
    if(node.tagName==='BR') breaks.push(node)
    else breaks.push(...node.querySelectorAll('br'))
  }
  // A final BR is an editing placeholder / trailing break, not a new target.
  if(breaks.length) {
    const tail=makeRange(doc,around(breaks[breaks.length-1],true),unit.end).cloneContents()
    if(!tail.textContent && !tail.querySelector('img')) breaks.pop()
  }
  const lines=[]; let start=unit.start
  for(const br of breaks) { lines.push({start,end:around(br)}); start=around(br,true) }
  lines.push({start,end:unit.end})
  return lines
}
// cloneContents may omit the common inline ancestor; reapply that wrapper.
function clonePart(unit,start,end) {
  const r=makeRange(unit.host.ownerDocument,start,end)
  let fragment=r.cloneContents()
  let parent=r.commonAncestorContainer
  if(parent.nodeType!==1) parent=parent.parentElement
  while(parent && parent!==unit.host) {
    const wrapper=parent.cloneNode(false); wrapper.appendChild(fragment)
    fragment=unit.host.ownerDocument.createDocumentFragment(); fragment.appendChild(wrapper)
    parent=parent.parentElement
  }
  return fragment
}
function planAlignment(editor,range,alignment) {
  const plans=[]
  for(const unit of unitsOf(editor)) {
    const lines=linesOf(unit), old=explicitAlignment(editor,unit.host)
    const flags=lines.map(line=>selected(range,line))
    if(!flags.some(Boolean)) continue
    if(old===alignment && unit.whole) continue
    if(unit.whole && (range.collapsed || flags.every(Boolean))) { plans.push({type:'style',host:unit.host}); continue }
    // Preserve all text and inline formatting; split only on explicit BR, never wrapping.
    const groups=[]
    for(let i=0;i<lines.length;i++) {
      const align=flags[i]?alignment:old, last=groups[groups.length-1]
      if(last && last.align===align) last.end=lines[i].end
      else groups.push({align,start:lines[i].start,end:lines[i].end})
    }
    if(groups.length===1 && unit.whole) { plans.push({type:'style',host:unit.host}); continue }
    // Mixed/nested media containers are deliberately excluded from structural splitting.
    if(!unit.whole && (unit.host!==editor || range.collapsed)) continue
    const doc=editor.ownerDocument, replacement=doc.createDocumentFragment()
    for(const group of groups) {
      const p=doc.createElement('p'); p.style.textAlign=group.align
      p.appendChild(clonePart(unit,group.start,group.end))
      if(!p.hasChildNodes()) p.appendChild(doc.createElement('br'))
      replacement.appendChild(p)
    }
    plans.push({type:'replace',unit,replacement})
  }
  return plans
}
export function readNovelFormatState(editor) {
  const range=currentNovelRange(editor)
  if(!range) return null
  const doc=editor.ownerDocument
  const state=command=>{try{return Boolean(doc.queryCommandState(command))}catch{return false}}
  const node=range.startContainer, block=(node.nodeType===1?node:node.parentElement)?.closest(blockSelector)
  const align=explicitAlignment(editor,block && editor.contains(block)?block:editor)
  return {bold:state('bold'),italic:state('italic'),alignment:align}
}
export function executeNovelFormat(editor,command,snapshot,beforeChange) {
  if(!editor || (!INLINE.has(command) && !(command in ALIGNMENT))) return unchanged()
  const range=restoreNovelSelection(editor,snapshot,{focus:true})
  if(!range) return unchanged()
  const previous=editor.innerHTML, doc=editor.ownerDocument, alignment=ALIGNMENT[command]
  if(!alignment) {
    // Keep V1 native inline behavior and browser Ctrl+B/Ctrl+I unchanged.
    beforeChange?.(previous)
    let ok=false
    try { ok=doc.execCommand(command,false,null) } catch { return {ok:false,changed:editor.innerHTML!==previous} }
    if(!snapshot.collapsed) restoreNovelSelection(editor,snapshot)
    return {ok:Boolean(ok),changed:editor.innerHTML!==previous,selection:captureNovelSelection(editor)}
  }
  const plans=planAlignment(editor,range,alignment)
  if(!plans.length) return {ok:true,changed:false,selection:captureNovelSelection(editor)}
  beforeChange?.(previous)
  try {
    // Process in reverse so root child boundaries for earlier plans remain intact.
    for(const plan of plans.reverse()) {
      if(plan.type==='style') plan.host.style.textAlign=alignment
      else if(plan.unit.whole) plan.unit.host.replaceWith(plan.replacement)
      else {
        const {host,nodes}=plan.unit
        host.insertBefore(plan.replacement,nodes[0])
        nodes.forEach(n=>n.remove())
      }
    }
    // Do not accept a transformation that drops or duplicates text/media.
    const original=doc.createElement('div'); original.innerHTML=previous
    if(original.textContent!==editor.textContent || original.querySelectorAll('img').length!==editor.querySelectorAll('img').length) throw Error('Unsafe alignment')
    if(!snapshot.collapsed && !restoreNovelSelection(editor,snapshot)) throw Error('Selection recovery failed')
    // For caret-only alignment, structural replacements are avoided unless a valid caret survives.
    if(snapshot.collapsed && !restoreNovelSelection(editor,snapshot)) throw Error('Caret recovery failed')
    return {ok:true,changed:editor.innerHTML!==previous,selection:captureNovelSelection(editor)}
  } catch {
    editor.innerHTML=previous
    restoreNovelSelection(editor,snapshot)
    return unchanged()
  }
}
