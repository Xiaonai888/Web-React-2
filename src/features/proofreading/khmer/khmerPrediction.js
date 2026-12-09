// Conservative local spelling predictions. Frequency is evidence, not a dictionary.
// No model, network, storage, user-text collection, or executable Admin rules.
export const KHMER_SCAN_POLICY_VERSION = 'khmer-prediction-v2-boundaries';
export const PREDICTION_LIMITS = Object.freeze({groups:20, suggestions:3, lookupWords:4096,
  wordLength:48, minTargetFrequency:100, protectedFrequency:2000, minFrequencyRatio:8,
  learnedPatterns:32, minPatternExamples:2, symspellCandidates:64, markMoveDistance:4});
const mark = c => !!c && /\p{M}/u.test(c);
const skeleton = w => w.replace(/\p{M}/gu,'');
const canonical = w => w.normalize('NFC');
const wordShape = w => typeof w==='string' && w.length>=4 && w.length<=PREDICTION_LIMITS.wordLength &&
  /^[\u1780-\u17D3\u17D7\u17DD]+$/u.test(w) && (w.match(/[\u1780-\u17B3]/gu)||[]).length>=2;
function difference(a,b){
  let start=0,endA=a.length,endB=b.length;
  while(start<endA&&start<endB&&a[start]===b[start])start++;
  while(endA>start&&endB>start&&a[endA-1]===b[endB-1]){endA--;endB--;}
  return {old:a.slice(start,endA),replacement:b.slice(start,endB),left:a[start-1]||'',right:a[endA]||''};
}
function singleMarkEdit(a,b){
  if(a===b||skeleton(a)!==skeleton(b))return false;
  const d=difference(a,b);
  return d.old.length<=1&&d.replacement.length<=1&&(!d.old||mark(d.old))&&(!d.replacement||mark(d.replacement));
}
function compareText(a,b){return a<b?-1:a>b?1:0;}
// Only distinct, explicitly safe Admin pairs can support a generalized pattern.
// Require the same bounded local edit and surrounding characters at least twice.
// These patterns are literal transformations and never grant "safe" status.
export function learnKhmerPatterns(corrections=[]){
  const evidence=new Map();
  for(const r of corrections){
    if(r?.safe!==true||!wordShape(r.wrong)||!wordShape(r.correct))continue;
    const a=canonical(r.wrong),b=canonical(r.correct);if(a===b)continue;
    const d=difference(a,b);
    if(d.old.length>3||d.replacement.length>3||(!d.left&&!d.right)||
      ![...d.old,...d.replacement].some(mark))continue;
    const id=JSON.stringify(d);
    if(!evidence.has(id))evidence.set(id,{...d,examples:new Set()});
    evidence.get(id).examples.add(a);
  }
  return [...evidence.values()].filter(x=>x.examples.size>=PREDICTION_LIMITS.minPatternExamples)
    .map(({examples,...d})=>({...d,support:examples.size}))
    .sort((a,b)=>b.support-a.support||compareText(JSON.stringify(a),JSON.stringify(b)))
    .slice(0,PREDICTION_LIMITS.learnedPatterns);
}
function patternCandidates(word,patterns,accept){
  for(const p of patterns){
    for(let i=0;i<=word.length-p.old.length;i++){
      if(!word.startsWith(p.old,i))continue;
      if(p.left&&word[i-1]!==p.left)continue;
      if(p.right&&word[i+p.old.length]!==p.right)continue;
      accept(word.slice(0,i)+p.replacement+word.slice(i+p.old.length),p.support,'learned');
    }
  }
}
function movedMarkCandidates(word,accept){
  for(let i=0;i<word.length;i++){
    if(!mark(word[i]))continue;
    const rest=word.slice(0,i)+word.slice(i+1);
    for(let j=Math.max(0,i-PREDICTION_LIMITS.markMoveDistance);j<=Math.min(rest.length,i+PREDICTION_LIMITS.markMoveDistance);j++){
      if(i!==j)accept(rest.slice(0,j)+word[i]+rest.slice(j),0,'mark-move');
    }
  }
}
// Accept every official headword/variant and spelling-list entry as a known
// word. A frequency-only token is protected if common, but is not an authority.
export function createKhmerPredictionPolicy({headwords,accepted,frequency,sym,verbosity,corrections=[],allowed=new Set()}){
  const patterns=learnKhmerPatterns(corrections);
  const approvedTargets=new Set(corrections.filter(r=>r?.safe===true&&typeof r.correct==='string').map(r=>canonical(r.correct)));
  const seen=new Map();let budgetExceeded=false;
  const known=w=>accepted.has(w)||allowed.has(w)||approvedTargets.has(w)||(frequency.get(w)||0)>=PREDICTION_LIMITS.protectedFrequency;
  function predict(raw){
    if(!wordShape(raw))return null;
    const word=canonical(raw);
    if(known(word))return null;
    if(seen.has(word))return seen.get(word);
    if(seen.size>=PREDICTION_LIMITS.lookupWords){budgetExceeded=true;return null;}
    const found=new Map(),sourceFreq=frequency.get(word)||0;
    function accept(rawTarget,support=0,method='mark-edit'){
      if(!wordShape(rawTarget))return;
      const target=canonical(rawTarget);
      if(target===word||!(headwords.has(target)||approvedTargets.has(target)))return;
      const targetFreq=frequency.get(target)||0;
      // Do not propose rare entries just because a code point happens to match.
      if(!support&&targetFreq<PREDICTION_LIMITS.minTargetFrequency)return;
      if(sourceFreq>0&&targetFreq<sourceFreq*PREDICTION_LIMITS.minFrequencyRatio&&!support)return;
      if(method==='mark-edit'&&!singleMarkEdit(word,target))return;
      // A relocation may alter meaning, so it is still review-only.
      if(method==='mark-move'&&skeleton(word)!==skeleton(target))return;
      const score=(support?200+Math.min(support,20)*4:method==='mark-edit'?120:105)
        +(headwords.has(target)?12:0)+Math.min(30,Math.log2(Math.max(1,targetFreq))*2)
        +Math.min(10,skeleton(word).length);
      const old=found.get(target);
      if(!old||score>old.score)found.set(target,{target,score,support});
    }
    for(const item of sym.lookup(word,verbosity,1).slice(0,PREDICTION_LIMITS.symspellCandidates))accept(item?.term);
    movedMarkCandidates(word,accept);
    patternCandidates(word,patterns,accept);
    const ranked=[...found.values()].sort((a,b)=>b.score-a.score||compareText(a.target,b.target));
    // Very close, unlearned alternatives are ambiguous. Prefer silence.
    const result=!ranked.length||(ranked.length>1&&!ranked[0].support&&ranked[0].score-ranked[1].score<4)?null:
      {score:ranked[0].score,suggestions:ranked.slice(0,PREDICTION_LIMITS.suggestions).map(x=>x.target),
        ruleId:ranked[0].support?'learned-spelling-pattern':'dictionary-similarity'};
    seen.set(word,result);return result;
  }
  return Object.freeze({known,predict,budgetExceeded:()=>budgetExceeded});
}
// Rank whole-episode groups before limiting. Repeated positions are preserved
// within each selected group; the technical issue cap is enforced by the engine.
export function selectPredictionGroups(groups){
  return [...groups.values()].sort((a,b)=>b.score-a.score||b.count-a.count||
    compareText(a.word,b.word)).slice(0,PREDICTION_LIMITS.groups);
}
