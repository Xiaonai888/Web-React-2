// Local scanner. No HTTP, storage, DOM or server dependencies in scan().
// Offsets are UTF-16 positions in the original unchanged text.
const KH_RUN=/[\u1780-\u17D3\u17D7\u17DD\u200C\u200D]+/gu;
const KH_WORD=/^[\u1780-\u17D3\u17D7\u17DD\u200C\u200D]+$/u;
const KH_LETTER=/[\u1780-\u17B3]/u;
const isWord=w=>typeof w==='string'&&KH_WORD.test(w)&&KH_LETTER.test(w);
const key=w=>w.normalize('NFC');
const issue=(start,original,kind,suggestions,ruleId,confidence='review')=>({language:'km',start,end:start+original.length,original,kind,suggestions,ruleId,confidence});
export function createKhmerEngine({data,KhmerBreaker,KhmerBoundaryTagger,SymSpell,Verbosity}) {
  if(data?.schema!==1||!Array.isArray(data.chuon)||!Array.isArray(data.spelling))throw Error('Invalid Khmer dictionary package');
  const words=new Set();const freq=new Map();
  const add=(w,n=1)=>{if(!isWord(w))return;w=key(w);words.add(w);freq.set(w,Math.max(n,freq.get(w)||0));};
  for(const w of data.chuon)add(w);
  for(const [w,n] of data.spelling)add(w,n);
  for(const [w,n] of Object.entries(data.frequency||{}))if(Number.isFinite(n)&&n>0)add(w,n);
  // Alternative spellings are not automatically treated as errors.
  for(const row of data.variants||[])for(const w of row)add(w);
  // Keep a separate coverage check: never silently drop a compiler-approved headword.
  if(data.compilerVersion>=2&&data.chuon.some(w=>!words.has(key(w))))throw Error('Compiled Chuon Nath word lost at runtime');
  const breaker=new KhmerBreaker([...freq].map(([word,frequency])=>({word,frequency})));
  if(data.tagger?.weights&&KhmerBoundaryTagger)breaker.setBoundaryTagger(new KhmerBoundaryTagger(data.tagger.weights));
  // Distance 1 is deliberate for the initial mobile RAM budget. Broader search is a later benchmark decision.
  const sym=new SymSpell(1,7,1);
  for(const [w,n] of freq)sym.createDictionaryEntry(w,n);
  function scan(text,{spelling=true,grammar=true,unknown=true,allowedWords=[],corrections=[],maxIssues=1000}={}) {
    if(typeof text!=='string')throw new TypeError('Expected plain text');
    if(!Number.isInteger(maxIssues)||maxIssues<1||maxIssues>10000)throw Error('Invalid issue limit');
    const allowed=new Set(allowedWords.filter(isWord).map(key));
    const correctionMap=new Map();
    for(const item of corrections)if(isWord(item?.wrong)&&isWord(item?.correct)&&key(item.correct)!==key(item.wrong))correctionMap.set(key(item.wrong),item);
    const issues=[];let truncated=false;let segmentationSkipped=0;
    const emit=x=>{if(issues.length>=maxIssues){truncated=true;return false;}issues.push(x);return true;};
    let previous=null;
    for(const m of text.matchAll(KH_RUN)) {
      if(truncated)break;
      const run=m[0],base=m.index;
      if(run.length>12000){segmentationSkipped++;previous=null;continue;}
      // Aksara returns segments. Only map exact original substrings: never guess offsets.
      const runKey=key(run);
      // Exact accepted headwords and user rules take precedence over a heuristic split.
      // This also preserves full forms ending in the Khmer repetition sign U+17D7.
      let segments=words.has(runKey)||allowed.has(runKey)||correctionMap.has(runKey)?[run]:breaker.getSegments(run);
      if(!Array.isArray(segments)||segments.join('')!==run){segmentationSkipped++;previous=null;continue;}
      // Upstream may return U+17D7 as a separate token. Rejoin only when the
      // resulting original span is an accepted word or an explicit user rule.
      const joined=[];
      for(const part of segments){
        const last=joined.at(-1);
        const combined=last&&key(last+part);
        if(last&&part.startsWith('ៗ')&&(words.has(combined)||allowed.has(combined)||correctionMap.has(combined)))joined[joined.length-1]=last+part;
        else joined.push(part);
      }
      segments=joined;
      let offset=base;
      for(const segment of segments) {
        if(!segment){continue;}
        const start=offset;offset+=segment.length;
        const w=key(segment);
        if(!isWord(segment)){previous=null;continue;}
        const trusted=allowed.has(w)||words.has(w)||breaker.isKnownWord?.(w);
        const correction=correctionMap.get(w);
        if(spelling&&!allowed.has(w)&&correction) {
          emit(issue(start,segment,'spelling',[correction.correct],'admin-correction',correction.safe===true?'safe':'review'));
        } else if(spelling&&unknown&&!trusted&&segment.length>=2) {
          const candidates=sym.lookup(w,Verbosity.CLOSEST,1).filter(x=>x.term!==w&&words.has(x.term)).slice(0,5).map(x=>x.term);
          emit(issue(start,segment,'possible',candidates,'unknown-word'));
        }
        if(grammar&&previous&&previous.word===w&&trusted&&segment.length>=2&&/^[\s\u200B]*$/u.test(text.slice(previous.end,start))) {
          // Repetition may be intentional in fiction; review only. Don't auto-delete.
          emit(issue(previous.start,text.slice(previous.start,offset),'grammar',[previous.original],'possible-repetition'));
        }
        previous={word:w,start,end:offset,original:segment};
        if(truncated)break;
      }
    }
    return {language:'km',version:data.version,issues,truncated,segmentationSkipped};
  }
  return Object.freeze({scan,version:data.version,wordCount:words.size});
}
// Vite resolves these local assets after running installSources.mjs.
// Call this inside a module Web Worker in the next batch; never at app startup.
export async function loadBundledKhmerEngine() {
  const [{KhmerBreaker},{KhmerBoundaryTagger},{SymSpell,Verbosity},{default:data}]=await Promise.all([
    import('./vendor/aksara/lib/khmer-breaker.ts'),
    import('./vendor/aksara/lib/khmer-kcc-tagger.ts'),
    import('./vendor/aksara/public/lib/symspell-browser.js'),
    import('./generated/khmer-data.json'),
  ]);
  return createKhmerEngine({data,KhmerBreaker,KhmerBoundaryTagger,SymSpell,Verbosity});
}
