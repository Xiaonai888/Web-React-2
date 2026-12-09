import {reviewContext} from './dictionaryReviewGroups.js';
import {selectSafeCorrections} from '../shared/applyCorrections.js';
import {validTextBoundary} from '../shared/scanResults.js';
const signature=x=>JSON.stringify([x.language,x.kind,x.ruleId??'',x.original]);
export function createReviewSession({text,issues}={}){
  if(typeof text!=='string'||!Array.isArray(issues)||issues.length>1000)throw Error('Invalid review result');
  const map=new Map();
  for(const x of issues){if(!x||typeof x.id!=='string'||map.has(x.id)||!['km','en'].includes(x.language)||!['spelling','grammar','possible'].includes(x.kind)||!validTextBoundary(text,x.start)||!validTextBoundary(text,x.end)||x.end<=x.start||text.slice(x.start,x.end)!==x.original||!Array.isArray(x.suggestions)||x.suggestions.some(s=>typeof s!=='string'))throw Error('Invalid review issue');map.set(x.id,{...x,suggestions:[...x.suggestions]});}
  const ignored=new Set(),selected=new Map(),choices=new Map();let active=null;
  const visible=()=>[...map.values()].filter(x=>!ignored.has(x.id));
  function get(id){const x=map.get(id);if(!x||ignored.has(id))throw Error('Suggestion is no longer available');return x;}
  function getState(){const items=visible();return {issues:items.map(x=>({...x,suggestions:[...x.suggestions],selected:selected.has(x.id),suggestionIndex:choices.get(x.id)??0,context:reviewContext(text,x.start,x.end)})),activeId:items.some(x=>x.id===active)?active:items[0]?.id??null,selectedCount:selected.size,ignoredCount:ignored.size};}
  function choose(id,index){const x=get(id);if(!Number.isInteger(index)||index<0||index>=x.suggestions.length)throw Error('Invalid suggestion');choices.set(id,index);if(selected.has(id))selected.set(id,index);}
  function toggle(id,on){const x=get(id);if(on){if(!x.suggestions.length)throw Error('No replacement available');selected.set(id,choices.get(id)??0);}else selected.delete(id);}
  function selectSafe(){selected.clear();for(const s of selectSafeCorrections(visible())){choices.set(s.id,s.suggestionIndex);selected.set(s.id,s.suggestionIndex);}}
  function ignoreOnce(id){get(id);ignored.add(id);selected.delete(id);if(active===id)active=null;}
  function ignoreAll(id){const key=signature(get(id));for(const x of visible())if(signature(x)===key)ignoreOnce(x.id);}
  function focus(id){get(id);active=id;}
  function move(delta){const list=visible();if(!list.length)return null;const index=list.findIndex(x=>x.id===getState().activeId);active=list[(index+(delta<0?-1:1)+list.length)%list.length].id;return active;}
  function selections(){return [...selected].map(([id,suggestionIndex])=>({id,suggestionIndex}));}
  function currentSelection(id=getState().activeId){const x=get(id);if(!x.suggestions.length)throw Error('No replacement available');return [{id,suggestionIndex:choices.get(id)??0}];}
  return Object.freeze({text,getState,getIssue:id=>({...get(id),suggestions:[...get(id).suggestions]}),choose,toggle,selectSafe,clearSelection:()=>selected.clear(),ignoreOnce,ignoreAll,focus,move,selections,currentSelection});
}
