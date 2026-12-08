import {captureEditorText,rangeForOffsets} from './editorTextMap.js';
import {planCorrections,previewCorrections} from '../shared/applyCorrections.js';

// All edits are preflighted, then applied to text nodes only. No innerHTML writes,
// no inserted spans, no deletion of elements (including inline formatting).
// A replacement spanning inline nodes inherits the first node's formatting.
export function createEditorCorrections(root){
  if(!root?.ownerDocument)throw new TypeError('Expected an editor element');
  let last=null;
  function apply({scannedText,issues,selections}={}){
    const snapshot=captureEditorText(root),text=snapshot.text;
    const input={text,scannedText,issues,selections};
    const edits=planCorrections(input);
    if(!edits.length)return {changed:false,count:0,text};
    const expected=previewCorrections(input).text;
    const journal=new Map();
    for(const e of edits){
      if(/[\r\n\u2028\u2029]/u.test(e.original+e.replacement))throw Error('Cross-line corrections must be made manually');
      if(!rangeForOffsets(snapshot,e.start,e.end,e.original))throw Error('Correction crosses an unsupported editor boundary');
      const spans=snapshot.spans.filter(s=>s.start<e.end&&s.end>e.start);
      if(!spans.length)throw Error('Correction has no editable text');
      for(let i=0;i<spans.length;i++){
        const s=spans[i],a=Math.max(e.start,s.start)-s.start,b=Math.min(e.end,s.end)-s.start;
        const entry=journal.get(s.node)??{node:s.node,before:s.value,after:s.value};
        // Edits are ordered right-to-left so earlier UTF-16 offsets remain valid.
        entry.after=entry.after.slice(0,a)+(i===0?e.replacement:'')+entry.after.slice(b);
        journal.set(s.node,entry);
      }
    }
    const changes=[...journal.values()];
    for(const c of changes)if(!root.contains(c.node)||c.node.data!==c.before)throw Error('Episode changed; scan again');
    try{
      for(const c of changes)c.node.data=c.after;
      if(captureEditorText(root).text!==expected)throw Error('Correction would change editor boundaries; edit manually');
    }catch(error){for(const c of changes)c.node.data=c.before;throw error;}
    last={changes,beforeText:text,afterText:expected,afterHTML:root.innerHTML};
    return {changed:true,count:edits.length,text:expected,edits};
  }
  function canUndo(){return !!last&&root.innerHTML===last.afterHTML&&last.changes.every(c=>root.contains(c.node)&&c.node.data===c.after);}
  function undo(){
    if(!last)return {changed:false,count:0};
    if(!canUndo()){last=null;throw Error('Episode changed; use editor history instead');}
    const {changes,beforeText}=last;
    try{for(const c of changes)c.node.data=c.before;if(captureEditorText(root).text!==beforeText)throw Error('Undo no longer matches editor');}
    catch(error){for(const c of changes)c.node.data=c.after;last=null;throw error;}
    last=null;return {changed:true,text:beforeText};
  }
  return Object.freeze({apply,undo,canUndo,clearUndo(){last=null;}});
}
