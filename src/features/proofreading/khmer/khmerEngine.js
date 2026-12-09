// Local scanner. No HTTP, storage, DOM or server dependencies in scan().
// Offsets are UTF-16 positions in the original unchanged text.
import {createKhmerPredictionPolicy,selectPredictionGroups,isKhmerPredictionWord,PREDICTION_LIMITS} from './khmerPrediction.js';
import {createKhmerBoundaryRecovery} from './khmerBoundaryRecovery.js';
import {createKhmerContext} from './khmerContext.js';
import {createLazyTargetLookup,createScanSegmenter} from './khmerRuntime.js';
import {MAX_TEXT_LENGTH} from './khmerRules.js';
const KH_RUN=/[\u1780-\u17D3\u17D7\u17DD\u200C\u200D]+/gu;
const KH_WORD=/^[\u1780-\u17D3\u17D7\u17DD\u200C\u200D]+$/u;
const KH_LETTER=/[\u1780-\u17B3]/u;
const isWord=w=>typeof w==='string'&&KH_WORD.test(w)&&KH_LETTER.test(w);
const key=w=>w.normalize('NFC');
const issue=(start,original,kind,suggestions,ruleId,confidence='review')=>({language:'km',start,end:start+original.length,original,kind,suggestions,ruleId,confidence});
export function createKhmerEngine({data,KhmerBreaker,KhmerBoundaryTagger,SymSpell,Verbosity}) {
  if(data?.schema!==1||!Array.isArray(data.chuon)||!Array.isArray(data.spelling))throw Error('Invalid Khmer dictionary package');
  const words=new Set(),headwords=new Set(),accepted=new Set();const freq=new Map();
  const add=(w,n=1)=>{if(!isWord(w))return;w=key(w);words.add(w);freq.set(w,Math.max(n,freq.get(w)||0));};
  for(const w of data.chuon){add(w);if(isWord(w)){headwords.add(key(w));accepted.add(key(w));}}
  for(const [w,n] of data.spelling){add(w,n);if(isWord(w))accepted.add(key(w));}
  for(const [w,n] of Object.entries(data.frequency||{}))if(Number.isFinite(n)&&n>0)add(w,n);
  // Alternative spellings are not automatically treated as errors.
  for(const row of data.variants||[])for(const w of row){add(w);if(isWord(w))accepted.add(key(w));}
  // Keep a separate coverage check: never silently drop a compiler-approved headword.
  if(data.compilerVersion>=2&&data.chuon.some(w=>!words.has(key(w))))throw Error('Compiled Chuon Nath word lost at runtime');
  const breaker=new KhmerBreaker([...freq].map(([word,frequency])=>({word,frequency})));
  if(data.tagger?.weights&&KhmerBoundaryTagger)breaker.setBoundaryTagger(new KhmerBoundaryTagger(data.tagger.weights));
  const sym=createLazyTargetLookup({SymSpell,headwords,frequency:freq,isTarget:isKhmerPredictionWord,minFrequency:PREDICTION_LIMITS.minTargetFrequency});
  function scan(text,{spelling=true,grammar=true,unknown=true,allowedWords=[],corrections=[],maxIssues=1000}={}) {
    if(typeof text!=='string'||text.length>MAX_TEXT_LENGTH)throw new TypeError(`Expected plain text up to ${MAX_TEXT_LENGTH} UTF-16 units`);
    if(!Number.isInteger(maxIssues)||maxIssues<1||maxIssues>10000)throw Error('Invalid issue limit');
    const allowed=new Set(allowedWords.filter(isWord).map(key));
    const correctionMap=new Map();
    for(const item of corrections)if(isWord(item?.wrong)&&isWord(item?.correct)&&key(item.correct)!==key(item.wrong))correctionMap.set(key(item.wrong),item);
    const policy=createKhmerPredictionPolicy({headwords,accepted,frequency:freq,sym,
      verbosity:Verbosity.ALL??Verbosity.CLOSEST,corrections:[...correctionMap.values()],allowed});
    const boundary=createKhmerBoundaryRecovery({policy,headwords,accepted,frequency:freq,corrections:correctionMap,allowPredictions:spelling&&unknown});
    const context=spelling&&unknown?createKhmerContext({text,accepted,corrections:correctionMap}):null;
    const segmenter=createScanSegmenter(breaker);
    const safeConfirmed=[],reviewConfirmed=[],repetitions=[],groups=new Map();let truncated=false,segmentationSkipped=0;
    // Separate explicit corrections from speculative matches. Never let a
    // low-confidence guess consume the cap before a later Admin correction.
    const emit=(list,x)=>{if(list.length>=maxIssues){truncated=true;return;}list.push(x);};
    const addPrediction=(word,prediction,x,evidence)=>{
      let group=groups.get(word);
      if(!group){group={word,score:prediction.score,count:0,issues:[]};groups.set(word,group);}
      group.score=Math.max(group.score,prediction.score);
      group.count++;
      if(group.issues.length<maxIssues)group.issues.push({x,prediction,evidence});
    };
    if(!spelling&&!grammar)return {language:'km',version:data.version,issues:[],truncated:false,segmentationSkipped:0};
    let previous=null;
    for(const m of text.matchAll(KH_RUN)) {
      const run=m[0],base=m.index;
      if(run.length>12000){segmentationSkipped++;previous=null;continue;}
      // Aksara returns segments. Only map exact original substrings: never guess offsets.
      const runKey=key(run);
      // Exact accepted headwords and user rules take precedence over a heuristic split.
      // This also preserves full forms ending in the Khmer repetition sign U+17D7.
      let segments=words.has(runKey)||allowed.has(runKey)||correctionMap.has(runKey)?[run]:segmenter.getSegments(run);
      if(!Array.isArray(segments)||segments.some(s=>typeof s!=='string'||!s)||segments.join('')!==run){segmentationSkipped++;previous=null;continue;}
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
      // A split inside a combining sequence is not a spelling error. Fail
      // closed rather than suggest a replacement of a broken Khmer cluster.
      if(segments.some((part,i)=>i>0&&(/^[\p{M}\u200C\u200D]/u.test(part)||/[\u17D2\u200C\u200D]$/u.test(segments[i-1])))){
        segmentationSkipped++;previous=null;continue;
      }
      const reviewed=spelling?boundary.recover(segments):segments.map(text=>({text,recovered:false}));
      let offset=base;
      for(let i=0;i<reviewed.length;i++) {
        const {text:segment,recovered}=reviewed[i];
        if(!segment){continue;}
        const start=offset;offset+=segment.length;
        const w=key(segment);
        if(!isWord(segment)){previous=null;continue;}
        const trusted=policy.known(w);
        const correction=correctionMap.get(w);
        const current={word:w,start,end:offset,original:segment,recovered,correction:!!correction};
        const next=reviewed[i+1];
        const right=next?{word:key(next.text),start:offset,end:offset+next.text.length,recovered:next.recovered}:null;
        context?.observe(previous,current);
        const evidence=context?.evidence(previous,right,current);
        // Published exact corrections take precedence over local exceptions.
        if(spelling&&correction) {
          const safe=correction.safe===true&&!recovered;
          emit(safe?safeConfirmed:reviewConfirmed,issue(start,segment,'spelling',[correction.correct],'admin-correction',safe?'safe':'review'));
        } else if(spelling&&unknown&&!trusted&&!evidence?.nameCue) {
          const prediction=policy.predict(w);
          if(prediction)addPrediction(w,{...prediction,score:prediction.score-(recovered?12:0)},{...issue(start,segment,'possible',prediction.suggestions,prediction.ruleId),message:recovered?'សំណើផ្អែកលើការបំបែកពាក្យឡើងវិញ និងពាក្យជិតខាងក្នុងវចនានុក្រម។ សូមពិនិត្យបរិបទ។':prediction.ruleId==='learned-spelling-pattern'?'សំណើផ្អែកលើទម្រង់កំហុសដែលបានផ្ទៀងផ្ទាត់ និងពាក្យក្នុងវចនានុក្រម។ សូមពិនិត្យបរិបទ។':'សំណើផ្អែកលើភាពស្រដៀងអក្ខរាវិរុទ្ធ និងប្រេកង់ពាក្យក្នុងវចនានុក្រម។ សូមពិនិត្យបរិបទ។'},evidence);
        }
        if(grammar&&previous&&previous.word===w&&trusted&&!correction&&!previous.correction&&segment.length>=2&&/^[\s\u200B]*$/u.test(text.slice(previous.end,start))) {
          // Repetition may be intentional in fiction; review only. Don't auto-delete.
          emit(repetitions,issue(previous.start,text.slice(previous.start,offset),'grammar',[previous.original],'possible-repetition'));
        }
        previous=current;
      }
    }
    const issues=[...safeConfirmed];
    for(const x of reviewConfirmed)emit(issues,x);
    // Rank existing guesses after collecting local accepted word-pair evidence.
    for(const group of groups.values()){
      group.score=-Infinity;
      group.issues=group.issues.map(({x,prediction,evidence})=>{
        const ranked=context.rank(prediction,evidence);
        group.score=Math.max(group.score,ranked.score);
        return {...x,suggestions:ranked.suggestions,message:ranked.localPairEvidence?`${x.message} មានគំរូពាក្យជិតខាងដែលត្រូវគ្នាក្នុងអត្ថបទនេះ។`:x.message};
      });
    }
    // Keep explicit/repetition checks ahead of predictions. A group cap is a
    // deliberate display policy, not a partial engine failure. The overall
    // technical result cap and lookup budget still mark the result partial.
    for(const x of repetitions)emit(issues,x);
    for(const group of selectPredictionGroups(groups)){
      if(group.count>group.issues.length)truncated=true;
      for(const x of group.issues)emit(issues,x);
    }
    issues.sort((a,b)=>a.start-b.start||a.end-b.end);
    truncated ||= policy.budgetExceeded();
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
