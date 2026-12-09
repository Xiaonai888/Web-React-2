// Bounded in-memory helpers. No network or persistent manuscript cache.
export const RUNTIME_LIMITS=Object.freeze({segmentCacheEntries:256,segmentCacheSpan:128});

// The index is constructed once per worker, on the first eligible lookup.
// Only plausible, authoritative targets are indexed: a frequency-only typo
// must not appear as an exact SymSpell match and hide the real correction.
export function createLazyTargetLookup({SymSpell,headwords,frequency,isTarget,minFrequency}){
  let index;
  function getIndex(){
    if(index)return index;
    const next=new SymSpell(1,7,1);
    for(const word of headwords){
      const count=frequency.get(word)||0;
      if(count>=minFrequency&&isTarget(word))next.createDictionaryEntry(word,count);
    }
    index=next;return index;
  }
  return Object.freeze({lookup:(...args)=>getIndex().lookup(...args)});
}

// Aksara is deterministic for a fixed bundled dictionary. Reuse exact short
// runs within ONE scan only. Preserve malformed results for the caller's
// existing fail-closed checks, but never cache malformed or long runs.
export function createScanSegmenter(breaker){
  const cache=new Map();
  function getSegments(run){
    if(cache.has(run))return cache.get(run);
    const result=breaker.getSegments(run);
    if(run.length<=RUNTIME_LIMITS.segmentCacheSpan&&cache.size<RUNTIME_LIMITS.segmentCacheEntries&&
      Array.isArray(result)&&result.length&&result.every(x=>typeof x==='string'&&x)&&result.join('')===run){
      const saved=Object.freeze(result.slice());cache.set(run,saved);return saved;
    }
    return result;
  }
  return Object.freeze({getSegments,stats:()=>({entries:cache.size})});
}
