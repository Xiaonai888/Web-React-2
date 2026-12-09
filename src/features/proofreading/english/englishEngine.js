import {ENGLISH_VERSION,MAX_TEXT_LENGTH,englishRuns,literalIssues,prepareEnglishOptions} from './englishOptions.js';
const free=x=>x?.free?.();
function scalarOffsets(text){const offsets=[0];let n=0;for(const c of text){n+=c.length;offsets.push(n);}return offsets;}
function lintRange(lint,text,offsets){
  const span=lint.span();try{
    const {start:a,end:b}=span;if(!Number.isInteger(a)||!Number.isInteger(b)||a<0||b<=a||b>=offsets.length)return null;
    const start=offsets[a],end=offsets[b],original=text.slice(start,end);
    // Fail closed if a future Harper release changes its span semantics.
    if(typeof lint.get_problem_text==='function'&&lint.get_problem_text()!==original)return null;
    return {start,end,original};
  }finally{free(span);}
}
// Harper 2.4.0's AnA rule reports Miscellaneous, not Grammar.
// See harper-core/src/linting/an_a.rs at v2.4.0. Match the exact known
// message, not every Miscellaneous or style suggestion. Unknown categories
// remain review-only possible issues.
const category=(lint,message)=>{
  const raw=String(lint.lint_kind?.()??lint.lint_kind_pretty?.()??'');
  if(raw==='Miscellaneous'&&message==='Incorrect indefinite article.')return 'grammar';
  return /spell/i.test(raw)?'spelling':/grammar|agreement|repetition|capitalization|punctuation|word.?choice|usage|article/i.test(raw)?'grammar':'possible';
};
export function createEnglishEngine({linter,version=ENGLISH_VERSION}){
  if(!linter||typeof linter.lint!=='function'||typeof linter.applySuggestion!=='function')throw Error('Invalid Harper linter');
  let customKey=null,closed=false,queue=Promise.resolve();
  async function execute(text,rawOptions){
    if(closed)throw Error('English engine disposed');
    if(typeof text!=='string'||text.length>MAX_TEXT_LENGTH)throw Error(`Expected episode text up to ${MAX_TEXT_LENGTH} UTF-16 units`);
    const options=prepareEnglishOptions(rawOptions),key=JSON.stringify(options.allowedWords);
    if(key!==customKey){await linter.clearWords();if(options.allowedWords.length)await linter.importWords(options.allowedWords);customKey=key;}
    const issues=literalIssues(text,options);let truncated=issues.length>options.maxIssues;
    const allowed=new Set(options.allowedWords.map(w=>w.toLowerCase()));
    if(options.spelling||options.grammar||options.unknown)for(const run of englishRuns(text)){
      if(issues.length>=options.maxIssues){truncated=true;break;}
      const offsets=scalarOffsets(run.text),lints=await linter.lint(run.text,{language:'plaintext'});
      try{for(const lint of lints){
        if(issues.length>=options.maxIssues){truncated=true;break;}
        const range=lintRange(lint,run.text,offsets);if(!range)continue;
        const message=String(lint.message());const kind=category(lint,message);if((kind==='spelling'&&!options.spelling)||(kind==='grammar'&&!options.grammar)||(kind==='possible'&&!options.unknown))continue;
        if(kind==='spelling'&&allowed.has(range.original.toLowerCase()))continue;
        const start=run.start+range.start,end=run.start+range.end;
        if(issues.some(x=>x.start<end&&start<x.end))continue;
        const prefix=run.text.slice(0,range.start),suffix=run.text.slice(range.end),suggestions=[];
        const raw=lint.suggestions();try{for(const s of raw.slice(0,5)){
          // Let Harper apply its own Replace/Remove/InsertAfter semantics, then validate scope.
          const fixed=await linter.applySuggestion(run.text,lint,s);
          if(typeof fixed!=='string'||fixed.length<prefix.length+suffix.length||!fixed.startsWith(prefix)||!fixed.endsWith(suffix))continue;
          const replacement=fixed.slice(prefix.length,fixed.length-suffix.length);
          if(replacement!==range.original&&!suggestions.includes(replacement))suggestions.push(replacement);
        }}finally{for(const s of raw)free(s);}
        issues.push({language:'en',start,end,original:range.original,kind,suggestions,ruleId:'harper-'+kind,confidence:'review',message:message.slice(0,400)});
      }}finally{for(const lint of lints)free(lint);}
    }
    // Literal admin matches are prioritized; overlapping replacements must not both be applied.
    issues.sort((a,b)=>(b.confidence==='safe')-(a.confidence==='safe')||a.start-b.start||b.end-a.end);
    const chosen=[];for(const x of issues){if(text.slice(x.start,x.end)===x.original&&!chosen.some(y=>x.start<y.end&&y.start<x.end))chosen.push(x);}
    chosen.sort((a,b)=>a.start-b.start);return {language:'en',version,issues:chosen.slice(0,options.maxIssues),truncated};
  }
  return Object.freeze({version,scan(text,options){const result=queue.then(()=>execute(text,options));queue=result.catch(()=>{});return result;},async dispose(){closed=true;await queue;await linter.dispose?.();}});
}
// Imported only in the Shadow module worker. WASM is bundled with the app, not a CDN.
export async function loadBundledEnglishEngine(){
  const [{LocalLinter,Dialect},{binaryInlined}]=await Promise.all([import('harper.js'),import('harper.js/binaryInlined')]);
  const linter=new LocalLinter({binary:binaryInlined,dialect:Dialect.American});
  try{await linter.setup();return createEnglishEngine({linter});}catch(e){await linter.dispose?.();throw e;}
}
