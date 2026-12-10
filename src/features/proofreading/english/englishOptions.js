// Local-only options; Admin data is literal, never executable regex or code.
export const MAX_TEXT_LENGTH=250000;
export const ENGLISH_VERSION='harper-2.4.0-shadow-v3';
const word=/^[\p{Script=Latin}\p{M}]+(?:['’-][\p{Script=Latin}\p{M}]+)*$/u;
const phrase=/^[\p{Script=Latin}\p{M}0-9 .,'’!?;:\-]+$/u;
const valid=(v,max,pattern)=>typeof v==='string'&&v.length>0&&v.length<=max&&v===v.trim()&&pattern.test(v);
function list(v,max){if(v===undefined)return [];if(!Array.isArray(v)||v.length>max)throw Error('Invalid English rule list');return v;}
export function prepareEnglishOptions(o={}){
  if(!o||typeof o!=='object'||Array.isArray(o))throw Error('Invalid English options');
  const allowedWords=[...new Set(list(o.allowedWords,20000).map(w=>{if(!valid(w,128,word))throw Error('Invalid English allowed word');return w.normalize('NFC');}))].sort();
  const parse=(items,max,pattern,length)=>{
    const m=new Map();for(const r of list(items,max)){
      if(!valid(r?.wrong,length,pattern)||!valid(r?.correct,length,pattern)||r.wrong===r.correct)throw Error('Invalid English correction');
      const old=m.get(r.wrong);if(old&&old.correct!==r.correct)throw Error('Conflicting English correction');
      m.set(r.wrong,{wrong:r.wrong,correct:r.correct,safe:r.safe===true&&(!old||old.safe)});
    }return [...m.values()];
  };
  const maxIssues=o.maxIssues??1000;if(!Number.isInteger(maxIssues)||maxIssues<1||maxIssues>1000)throw Error('Invalid English issue limit');
  return {spelling:o.spelling!==false,grammar:o.grammar!==false,unknown:o.unknown!==false,allowedWords,corrections:parse(o.corrections,20000,word,128),grammarRules:parse(o.grammarRules,2000,phrase,256),maxIssues};
}
// Isolate Latin text at other scripts/emoji; preserve original offsets. Skip URLs and email.
const RUN=/[\p{Script=Latin}\u0300-\u036f0-9\p{Zs}\t\r\n.,!?;:'’“”"()\-–—/]+/gu;
const URL=/https?:\/\/[^\s]+|www\.[^\s]+|[\w.+-]+@[\w.-]+\.[a-z]{2,}/giu;
export function* englishRuns(text){
  // Mask URL ranges without changing UTF-16 length, then split at paragraph boundaries.
  const masked=text.replace(URL,m=>'\u0000'.repeat(m.length));
  for(const m of masked.matchAll(RUN)){
    const run=m[0];for(const part of run.matchAll(/[^\r\n]+/g)){
      const value=part[0];if(!/\p{Script=Latin}/u.test(value))continue;
      // Bound processing; use whitespace to avoid slicing ordinary words.
      let p=0;while(p<value.length){let end=Math.min(p+4000,value.length);
        if(end<value.length){const split=value.lastIndexOf(' ',end);if(split>p)end=split+1;else {const next=value.indexOf(' ',end);p=next<0?value.length:next+1;continue;}}
        const chunk=value.slice(p,end);if(/\p{Script=Latin}/u.test(chunk))yield {text:chunk,start:m.index+part.index+p};p=end;
      }
    }
  }
}
export function literalIssues(text,options){
  const allowed=new Set(options.allowedWords.map(w=>w.toLowerCase()));const groups=new Map();
  for(const [kind,rules] of [['spelling',options.spelling?options.corrections:[]],['grammar',options.grammar?options.grammarRules:[]]])for(const r of rules){
    if(kind==='spelling'&&allowed.has(r.wrong.toLowerCase()))continue;
    const variants = [{...r}];

if (
  kind === 'spelling' &&
  /^[a-z]+$/.test(r.wrong) &&
  /^[a-z]+$/.test(r.correct)
) {
  const titleCase = value =>
    value[0].toUpperCase() + value.slice(1);

  variants.push(
    {
      ...r,
      wrong: titleCase(r.wrong),
      correct: titleCase(r.correct),
      safe: false
    },
    {
      ...r,
      wrong: r.wrong.toUpperCase(),
      correct: r.correct.toUpperCase(),
      safe: false
    }
  );
}

const seen = new Set();

for (const item of variants) {
  if (seen.has(item.wrong)) continue;
  seen.add(item.wrong);

  const first = item.wrong[0];

  if (!groups.has(first)) {
    groups.set(first, []);
  }

  groups.get(first).push({kind,...item});
}
  }
  const out=[];const boundary=/[\p{L}\p{M}\p{N}'’]/u;
  for(const run of englishRuns(text)){for(let i=0;i<run.text.length;i++){
    if(i&&boundary.test(run.text[i-1]))continue;
    for(const r of groups.get(run.text[i])||[]){const end=i+r.wrong.length;if(!run.text.startsWith(r.wrong,i)||(end<run.text.length&&boundary.test(run.text[end])))continue;
      out.push({language:'en',start:run.start+i,end:run.start+end,original:r.wrong,kind:r.kind,suggestions:[r.correct],ruleId:'admin-english-'+r.kind,confidence:r.kind==='spelling'&&r.safe?'safe':'review'});
      if(out.length>options.maxIssues)return out;
    }
  }}return out;
}
