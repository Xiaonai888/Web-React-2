import {validTextBoundary} from '../shared/scanResults.js';

// Stable UTF-16 offsets for a contentEditable episode. No DOM writes.
// Synthetic newlines prevent joining words across paragraphs or embedded content.
const BLOCKS=new Set('ADDRESS ARTICLE ASIDE BLOCKQUOTE DD DIV DL DT FIGCAPTION FIGURE FOOTER H1 H2 H3 H4 H5 H6 HEADER HR LI MAIN NAV OL P PRE SECTION TABLE TBODY TD TH THEAD TR UL'.split(' '));
const SKIP=new Set('AUDIO CANVAS EMBED IFRAME IMG INPUT MATH OBJECT SCRIPT SELECT STYLE SVG TEMPLATE TEXTAREA VIDEO'.split(' '));
export function captureEditorText(root){
  if(!root||root.nodeType!==1||!root.ownerDocument)throw new TypeError('Expected an editor element');
  const parts=[],spans=[];let length=0,last='';
  function append(value){if(!value)return;parts.push(value);length+=value.length;last=value.at(-1);}
  function boundary(){if(length&&last!=='\n')append('\n');}
  function visit(node){
    if(node.nodeType===3){const value=node.data;if(value){const start=length;append(value);spans.push({node,start,end:length,value});}return;}
    if(node.nodeType!==1)return;
    const name=node.tagName.toUpperCase();
    if(node.hidden||node.getAttribute('aria-hidden')==='true'||node.getAttribute('contenteditable')?.toLowerCase()==='false'||SKIP.has(name)){boundary();return;}
    if(name==='BR'){append('\n');return;}
    const block=BLOCKS.has(name);if(block)boundary();
    for(const child of node.childNodes)visit(child);
    if(block)boundary();
  }
  for(const child of root.childNodes)visit(child);
  // Do not retain a trailing synthetic separator. A literal newline in a text node stays.
  const lastSpanEnd=spans.at(-1)?.end??0;
  const text=parts.join('').slice(0,lastSpanEnd);
  return {root,text,spans};
}

function findSpan(spans,offset,isEnd){
  let lo=0,hi=spans.length-1;
  while(lo<=hi){const mid=(lo+hi)>>1,s=spans[mid];
    if(offset<s.start||(isEnd&&offset===s.start))hi=mid-1;
    else if(offset>s.end||(!isEnd&&offset===s.end))lo=mid+1;
    else return mid;
  }return -1;
}
// Reject stale offsets, synthetic separators, surrogate/combining splits, and
// any range that crosses an excluded node. Suitable for highlighting; replacement
// needs its own mutation/undo adapter and must recapture before editing.
export function rangeForOffsets(snapshot,start,end,expected){
  const {root,text,spans}=snapshot??{};
  if(!root||typeof text!=='string'||!validTextBoundary(text,start)||!validTextBoundary(text,end)||end<=start||text.slice(start,end)!==expected)return null;
  const a=findSpan(spans,start,false),b=findSpan(spans,end,true);
  if(a<0||b<a)return null;
  for(let i=a;i<=b;i++){const s=spans[i];if(!root.contains(s.node)||s.node.data!==s.value||(i>a&&spans[i-1].end!==s.start))return null;}
  try{const range=root.ownerDocument.createRange();range.setStart(spans[a].node,start-spans[a].start);range.setEnd(spans[b].node,end-spans[b].start);
    if(range.collapsed||range.toString()!==expected)return null;
    return range;
  }catch{return null;}
}
