// Lightweight, local contextual evidence, not a semantic language model.
// Never introduce a new spelling candidate or promote a prediction to safe.
const NAME_CUES=new Set(['ឈ្មោះ','លោក','លោកស្រី','អ្នកនាង','កញ្ញា','ព្រះនាម']);
const GAP=/^[ \t\u00a0\u200b]*$/u;
const key=w=>w.normalize('NFC');
export const CONTEXT_LIMITS=Object.freeze({pairs:8192,neighborBonus:4,pairBonus:10});
export function createKhmerContext({text,accepted,corrections}){
  const pairs=new Map();
  function adjacent(left,right){return !!left&&!!right&&left.end<=right.start&&GAP.test(text.slice(left.end,right.start));}
  function trusted(x){return !!x&&!x.recovered&&accepted.has(x.word)&&!corrections.has(x.word);}
  const pairKey=(a,b)=>JSON.stringify([a,b]);
  function observe(left,right){
    if(!adjacent(left,right)||!trusted(left)||!trusted(right))return;
    const k=pairKey(left.word,right.word);
    if(pairs.has(k))pairs.set(k,Math.min(3,pairs.get(k)+1));
    else if(pairs.size<CONTEXT_LIMITS.pairs)pairs.set(k,1);
  }
  function evidence(left,right,current){
    const l=adjacent(left,current)?left:null,r=adjacent(current,right)?right:null;
    // A title/name cue is evidence of a possible proper name, not proof.
    // Only suppress guesses; explicit Admin corrections bypass this filter.
    const nameCue=!!l&&!l.recovered&&NAME_CUES.has(l.word);
    return {left:trusted(l)?l.word:null,right:trusted(r)?r.word:null,nameCue};
  }
  function rank(prediction,e){
    if(!prediction||e.nameCue)return null;
    const candidates=prediction.suggestions.map((target,index)=>({target,index,
      support:(e.left?pairs.get(pairKey(e.left,key(target)))||0:0)+(e.right?pairs.get(pairKey(key(target),e.right))||0:0)}));
    // Only reorder already approved candidates when context provides a strict
    // winner. Tied local evidence leaves the original dictionary rank intact.
    candidates.sort((a,b)=>b.support-a.support||a.index-b.index);
    const clear=candidates[0]?.support>0&&candidates[0].support>(candidates[1]?.support||0);
    const suggestions=clear?candidates.map(x=>x.target):prediction.suggestions;
    const score=prediction.score+CONTEXT_LIMITS.neighborBonus*(Number(!!e.left)+Number(!!e.right))+
      (clear?CONTEXT_LIMITS.pairBonus:0);
    return {...prediction,suggestions,score,localPairEvidence:!!clear};
  }
  return Object.freeze({observe,evidence,rank,stats:()=>({pairs:pairs.size})});
}
