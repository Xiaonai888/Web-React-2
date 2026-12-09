import {validTextBoundary} from './scanResults.js';
import {validateEpisodeText} from './scanSettings.js';
// Plan/preview only. The editor adapter must apply DOM ranges in reverse order,
// preserve markup, and record a single undo snapshot. Never write HTML here.
export function selectSafeCorrections(issues){return issues.filter(x=>x.confidence==='safe'&&x.kind==='spelling'&&x.suggestions?.length===1&&x.suggestions[0].length>0).map(x=>({id:x.id,suggestionIndex:0}));}
export function planCorrections({text,scannedText,issues,selections}){
  validateEpisodeText(text);validateEpisodeText(scannedText);
  if(text!==scannedText)throw Error('Episode changed; scan again before replacing');
  if(!Array.isArray(issues)||!Array.isArray(selections)||issues.length>1000||selections.length>1000)throw Error('Invalid correction selection');
  const byId=new Map(issues.map(x=>[x.id,x]));if(byId.size!==issues.length)throw Error('Duplicate issue ID');
  const selected=new Set(),edits=[];
  for(const item of selections){const x=byId.get(item?.id),index=item?.suggestionIndex;
    if(!x||selected.has(x.id)||!Number.isInteger(index)||index<0||!Array.isArray(x.suggestions)||index>=x.suggestions.length)throw Error('Invalid selected suggestion');
    if(!validTextBoundary(text,x.start)||!validTextBoundary(text,x.end)||x.end<=x.start||text.slice(x.start,x.end)!==x.original)throw Error('Correction range no longer valid');
    const replacement=x.suggestions[index];if(typeof replacement!=='string'||replacement.length>4096||replacement===x.original||/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/u.test(replacement))throw Error('Invalid replacement');
    selected.add(x.id);edits.push({id:x.id,start:x.start,end:x.end,original:x.original,replacement});
  }
  edits.sort((a,b)=>b.start-a.start||b.end-a.end);
  for(let i=1;i<edits.length;i++)if(edits[i].end>edits[i-1].start)throw Error('Overlapping corrections');
  return edits;
}
export function previewCorrections(input){const edits=planCorrections(input);let text=input.text;for(const edit of edits)text=text.slice(0,edit.start)+edit.replacement+text.slice(edit.end);return {text,edits};}
