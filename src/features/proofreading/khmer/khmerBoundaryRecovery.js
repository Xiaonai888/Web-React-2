// Conservative boundary repair for a single Aksara run. No network, model,
// mutation of the upstream trie, or rewriting of the author's original text.
export const BOUNDARY_LIMITS=Object.freeze({maxSpan:64,maxAttempts:512,maxChecks:2048,minAnchorFrequency:100});
const key=w=>w.normalize('NFC');
// Avoid a cut immediately before a combining mark, repetition sign or joiner,
// or after a coeng/joiner. Offsets always refer to original UTF-16 code units.
export function isKhmerCut(text,index){
  return Number.isInteger(index)&&index>0&&index<text.length&&
    /^[\u1780-\u17B3]/u.test(text.slice(index))&&
    !/[\u17D2\u200C\u200D]$/u.test(text.slice(0,index));
}
export function createKhmerBoundaryRecovery({policy,headwords,accepted,frequency,corrections,allowPredictions=true}){
  const cache=new Map();let attempts=0,checks=0;
  const isCorrection=w=>corrections.has(key(w));
  const anchor=w=>{const k=key(w);return !isCorrection(w)&&
    (headwords.has(k)||accepted.has(k))&&(frequency.get(k)||0)>=BOUNDARY_LIMITS.minAnchorFrequency;};
  // Recovery is deliberately restricted to one untrusted span, two components,
  // a known neighboring word and exactly one supported correction boundary.
  function split(part){
    const k=key(part);
    if(part.length<5||part.length>BOUNDARY_LIMITS.maxSpan||isCorrection(part)||policy.known(k))return null;
    if(cache.has(part))return cache.get(part);
    if(attempts>=BOUNDARY_LIMITS.maxAttempts)return null;
    attempts++;
    const confirmed=[],predicted=[];let complete=true;
    // If an independent whole-word prediction exists, don't invent a competing
    // speculative split. An exact Admin correction still takes precedence.
    const direct=allowPredictions?policy.predict(k):null;
    for(let i=1;i<part.length;i++){
      if(!isKhmerCut(part,i))continue;
      const left=part.slice(0,i),right=part.slice(i);
      for(const [word,neighbor] of [[left,right],[right,left]]){
        if(!anchor(neighbor))continue;
        if(checks>=BOUNDARY_LIMITS.maxChecks){complete=false;break;}
        checks++;
        if(isCorrection(word))confirmed.push({i,word});
        else if(allowPredictions&&!direct&&!policy.known(key(word))){
          const p=policy.predict(key(word));
          if(p?.suggestions.length)predicted.push({i,word});
        }
      }
      if(!complete)break;
    }
    const candidates=confirmed.length?confirmed:predicted;
    const result=complete&&candidates.length===1?[part.slice(0,candidates[0].i),part.slice(candidates[0].i)]:null;
    cache.set(part,result);return result;
  }
  function recover(segments){
    const out=[];
    for(const part of segments){
      const parts=split(part);
      if(parts)for(const text of parts)out.push({text,recovered:true});
      else out.push({text:part,recovered:false});
    }
    return out;
  }
  return Object.freeze({recover,stats:()=>({attempts,checks})});
}
