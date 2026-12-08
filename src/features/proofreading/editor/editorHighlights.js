import {captureEditorText,rangeForOffsets} from './editorTextMap.js';
import {normalizeLocalSettings} from '../local/localSettings.js';

const KINDS=['spelling','grammar','possible'];
const STYLE_NAMES=['wave','straight','highlight'];
const PREFIX='shadow-proofreading';
export const highlightNames=Object.freeze(STYLE_NAMES.flatMap(style=>KINDS.map(kind=>`${PREFIX}-${style}-${kind}`)));
// One active editor per document. A superseded handle cannot clear the new owner.
const owners=new WeakMap();
export function supportsEditorHighlights(root){const win=root?.ownerDocument?.defaultView;return Boolean(win?.CSS?.highlights&&typeof win.Highlight==='function');}
export function filterEditorIssues(issues,settings){
  const s=normalizeLocalSettings(settings);
  return (Array.isArray(issues)?issues:[]).slice(0,1000).filter(x=>x&&s.languages[x.language]===true&&KINDS.includes(x.kind)&&s[x.kind==='possible'?'unknown':x.kind]===true);
}
export function createEditorHighlights(root){
  const doc=root?.ownerDocument,win=doc?.defaultView;
  if(!doc)throw new TypeError('Expected an editor element');
  const token={};let entries=[],disposed=false,visible=false;
  function clear(){entries=[];visible=false;if(owners.get(doc)!==token)return;for(const name of highlightNames)win?.CSS?.highlights?.delete(name);owners.delete(doc);}
  function render(snapshot,issues,settings){
    clear();if(disposed)throw Error('Highlight renderer disposed');
    const s=normalizeLocalSettings(settings),current=captureEditorText(root);
    const supported=supportsEditorHighlights(root);
    if(snapshot?.root!==root||snapshot.text!==current.text)return {status:'stale',supported,shown:0,skipped:0};
    const filtered=filterEditorIssues(issues,s);
    if(!supported||s.style==='none'||!filtered.length)return {status:'ok',supported,shown:0,skipped:0};
    const groups=new Map();let skipped=0;
    for(const issue of filtered){const range=rangeForOffsets(current,issue.start,issue.end,issue.original);if(!range){skipped++;continue;}
      const name=`${PREFIX}-${s.style}-${issue.kind}`;if(!groups.has(name))groups.set(name,[]);groups.get(name).push(range);entries.push({issue,range});}
    try{for(const name of highlightNames)win.CSS.highlights.delete(name);owners.set(doc,token);
      for(const [name,ranges] of groups){const h=new win.Highlight(...ranges);h.priority=name.endsWith('-spelling')?3:name.endsWith('-grammar')?2:1;win.CSS.highlights.set(name,h);}
      visible=true;return {status:'ok',supported,shown:entries.length,skipped};
    }catch{clear();return {status:'unavailable',supported:false,shown:0,skipped:filtered.length};}
  }
  // No click capture or selection changes: parent decides when to open suggestions.
  function issueAtPoint(x,y){if(!visible||owners.get(doc)!==token||!Number.isFinite(x)||!Number.isFinite(y))return null;
    for(const {issue,range} of entries){for(const r of range.getClientRects()){if(r.width>0&&r.height>0&&x>=r.left&&x<=r.right&&y>=r.top&&y<=r.bottom)return issue;}}return null;}
  return Object.freeze({render,clear,issueAtPoint,dispose(){clear();disposed=true;}});
}
