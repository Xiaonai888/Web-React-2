// Conservative local spelling predictions. Frequency is evidence, not a dictionary.
// No model, network, storage, user-text collection, or executable Admin rules.
export const KHMER_SCAN_POLICY_VERSION = 'khmer-prediction-v5-local-runtime';
export const PREDICTION_LIMITS = Object.freeze({groups:20, suggestions:3, lookupWords:4096,
  wordLength:48, minTargetFrequency:100, protectedFrequency:2000, minFrequencyRatio:8,
  learnedPatterns:32, minPatternExamples:2, symspellCandidates:64, markMoveDistance:4});
const mark = c => !!c && /\p{M}/u.test(c);
const skeleton = w => w.replace(/\p{M}/gu,'');
const canonical = w => w.normalize('NFC');
export const isKhmerPredictionWord = w => typeof w==='string' && w.length>=4 && w.length<=PREDICTION_LIMITS.wordLength &&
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
// A target that is itself marked wrong is not an authority. Conflicting
// mappings and duplicate unsafe entries never supply learning evidence.
function correctionEvidence(corrections){
  const entries=new Map(),conflicts=new Set(),wrongWords=new Set();
  for(const r of corrections){
    if(typeof r?.wrong!=='string'||typeof r?.correct!=='string')continue;
    const wrong=canonical(r.wrong),correct=canonical(r.correct);
    if(!wrong||!correct||wrong===correct)continue;
    wrongWords.add(wrong);
    const old=entries.get(wrong);
    if(old&&old.correct!==correct)conflicts.add(wrong);
    entries.set(wrong,{wrong,correct,safe:r.safe===true&&(!old||old.safe)});
  }
  const eligible=[...entries.values()].filter(r=>r.safe&&!conflicts.has(r.wrong)&&!wrongWords.has(r.correct));
  return {eligible,wrongWords};
}
// Only distinct, explicitly safe Admin pairs can support a generalized pattern.
// Never generalize an edit of an accepted source (it may be a contextual variant).
// Reject competing replacements for the same literal edit and its surroundings.
export function learnKhmerPatterns(corrections=[],protectedWords=new Set()){
  const evidence=new Map(),{eligible}=correctionEvidence(corrections);
  for(const r of eligible){
    if(!isKhmerPredictionWord(r.wrong)||!isKhmerPredictionWord(r.correct)||protectedWords.has(r.wrong))continue;
    const a=r.wrong,b=r.correct,d=difference(a,b);
    if(d.old.length>3||d.replacement.length>3||(!d.left&&!d.right)||
      ![...d.old,...d.replacement].some(mark))continue;
    const id=JSON.stringify([d.old,d.left,d.right]);
    if(!evidence.has(id))evidence.set(id,new Map());
    const alternatives=evidence.get(id);
    if(!alternatives.has(d.replacement))alternatives.set(d.replacement,{...d,examples:new Set()});
    alternatives.get(d.replacement).examples.add(a);
  }
  return [...evidence.values()].filter(x=>x.size===1).map(x=>x.values().next().value)
    .filter(x=>x.examples.size>=PREDICTION_LIMITS.minPatternExamples)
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
  const {eligible,wrongWords}=correctionEvidence(corrections);
  let patterns,adminBySkeleton;
  const approvedTargets=new Set(eligible.map(r=>r.correct));
  // Approved targets outside the static headword index remain eligible. Build
  // a bounded per-scan lookup lazily, using the same target/frequency rules.
  function adminCandidates(word){
    if(!adminBySkeleton){
      adminBySkeleton=new Map();
      for(const target of approvedTargets){
        if(headwords.has(target)||!isKhmerPredictionWord(target)||(frequency.get(target)||0)<PREDICTION_LIMITS.minTargetFrequency)continue;
        const k=skeleton(target);
        if(!adminBySkeleton.has(k))adminBySkeleton.set(k,[]);
        const bucket=adminBySkeleton.get(k);bucket.push(target);
        bucket.sort((a,b)=>(frequency.get(b)||0)-(frequency.get(a)||0)||compareText(a,b));
        if(bucket.length>PREDICTION_LIMITS.symspellCandidates)bucket.pop();
      }
    }
    return adminBySkeleton.get(skeleton(word))||[];
  }
  const seen=new Map();let budgetExceeded=false;
  const known=w=>accepted.has(w)||allowed.has(w)||approvedTargets.has(w)||(frequency.get(w)||0)>=PREDICTION_LIMITS.protectedFrequency;
  function predict(raw){
    if(!isKhmerPredictionWord(raw))return null;
    const word=canonical(raw);
    if(known(word)||wrongWords.has(word))return null;
    if(seen.has(word))return seen.get(word);
    if(seen.size>=PREDICTION_LIMITS.lookupWords){budgetExceeded=true;return null;}
    const found=new Map(),sourceFreq=frequency.get(word)||0;
    function accept(rawTarget,support=0,method='mark-edit'){
      if(!isKhmerPredictionWord(rawTarget))return;
      const target=canonical(rawTarget);
      if(target===word||wrongWords.has(target)||!(headwords.has(target)||approvedTargets.has(target)))return;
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
    for(const target of adminCandidates(word))accept(target);
    movedMarkCandidates(word,accept);
    patterns??=learnKhmerPatterns(corrections,accepted);
    patternCandidates(word,patterns,accept);
    const ranked=[...found.values()].sort((a,b)=>b.score-a.score||compareText(a.target,b.target));
    // Very close, unlearned alternatives are ambiguous. Prefer silence.
    const result=!ranked.length||(ranked.length>1&&ranked[0].support===ranked[1].support&&ranked[0].score-ranked[1].score<4)?null:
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
