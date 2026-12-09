// Review-only helpers. Group exact text and language; never conflate offsets or normalize manuscript text.
export const wordGroupKey=x=>JSON.stringify([x.language,x.original]);
export function groupDictionaryIssues(issues=[]){
  const groups=new Map();
  for(const x of issues){const key=wordGroupKey(x);let g=groups.get(key);if(!g){g={key,word:x.original,language:x.language,issues:[]};groups.set(key,g);}g.issues.push(x);}
  return [...groups.values()].map(g=>({...g,issues:g.issues.sort((a,b)=>a.start-b.start||a.end-b.end)}));
}
export function validGroupReplacement(original,replacement){
  return typeof replacement==='string'&&replacement.length<=4096&&replacement!==original&&
    (replacement===''||replacement.trim().length>0)&&!/[\u0000-\u001f\u007f\u2028\u2029\uD800-\uDFFF]/u.test(replacement);
}
// Validate every selected occurrence against the live session. Custom text is
// passed to the existing correction planner only in a temporary issue copy.
// Never mark custom replacements safe or modify the original scan suggestions.
export function buildGroupReplacement(issues,{anchorId,ids,replacement}={}){
  if(!Array.isArray(issues)||!Array.isArray(ids)||!ids.length||ids.length>1000||new Set(ids).size!==ids.length)throw Error('Invalid group selection');
  const byId=new Map(issues.map(x=>[x.id,x])),anchor=byId.get(anchorId);
  if(!anchor||!validGroupReplacement(anchor.original,replacement))throw Error('Invalid replacement');
  const key=wordGroupKey(anchor),chosen=new Set(ids);
  for(const id of ids){const x=byId.get(id);if(!x||wordGroupKey(x)!==key)throw Error('Selection does not belong to this word');
    if(replacement===''&&!x.suggestions.includes(''))throw Error('Deletion must be explicitly suggested for each occurrence');}
  return {issues:issues.map(x=>chosen.has(x.id)?{...x,suggestions:[replacement],confidence:'review'}:x),selections:ids.map(id=>({id,suggestionIndex:0}))};
}
export function reviewContext(text,start,end){
  // Keep the excerpt bounded and avoid splitting a surrogate pair or combining cluster.
  let a=Math.max(0,start-48),b=Math.min(text.length,end+48);
  while(a>0&&(/[\p{M}\u200c\u200d]/u.test(String.fromCodePoint(text.codePointAt(a)))||/[\uD800-\uDBFF\u17d2\u200c\u200d]/u.test(text[a-1])))a--;
  while(b<text.length&&(/[\p{M}\u200c\u200d]/u.test(String.fromCodePoint(text.codePointAt(b)))||/[\uD800-\uDBFF\u17d2\u200c\u200d]/u.test(text[b-1])))b++;
  return {before:(a>0?'…':'')+text.slice(a,start),match:text.slice(start,end),after:text.slice(end,b)+(b<text.length?'…':'')};
}
