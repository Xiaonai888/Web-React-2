import { loadBundledKhmerEngine } from './khmerEngine.js';
import { MAX_TEXT_LENGTH, prepareKhmerOptions, scanKhmerPhrases } from './khmerRules.js';
// Preserve original UTF-16 offsets. Prefer validated safe corrections over overlapping advice.
const priority = x => x.confidence === 'safe' ? 3 : x.kind === 'grammar' ? 2 : 1;
function mergeIssues(text, issues, limit) {
  const valid=issues.filter(x=>Number.isInteger(x.start)&&Number.isInteger(x.end)&&x.start>=0&&x.end>x.start&&x.end<=text.length&&text.slice(x.start,x.end)===x.original);
  // At most 2,000 candidates; no unbounded scan of the manuscript.
  valid.sort((a,b)=>priority(b)-priority(a)||a.start-b.start||b.end-a.end);
  const chosen=[];
  for(const x of valid) {
    if(!chosen.some(y=>x.start<y.end&&x.end>y.start)) chosen.push(x);
  }
  chosen.sort((a,b)=>a.start-b.start||a.end-b.end);
  return {issues:chosen.slice(0,limit),truncated:chosen.length>limit};
}
export function createKhmerScanner(engine) {
  if (!engine || typeof engine.scan !== 'function') throw new Error('Invalid Khmer engine');
  return Object.freeze({
    version:engine.version,
    wordCount:engine.wordCount,
    scan(text, rawOptions) {
      if(typeof text!=='string'||text.length>MAX_TEXT_LENGTH) throw new Error(`Expected episode text up to ${MAX_TEXT_LENGTH} UTF-16 units`);
      const options=prepareKhmerOptions(rawOptions);
      const base=engine.scan(text,options);
      const phrases=options.grammar?scanKhmerPhrases(text,options.grammarRules,options.maxIssues):{issues:[],truncated:false};
      const merged=mergeIssues(text,[...base.issues,...phrases.issues],options.maxIssues);
      return {...base,issues:merged.issues,truncated:base.truncated||phrases.truncated||merged.truncated};
    }
  });
}
export async function loadKhmerScanner() { return createKhmerScanner(await loadBundledKhmerEngine()); }
