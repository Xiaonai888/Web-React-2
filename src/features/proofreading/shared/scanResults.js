import {LANGUAGES,SCAN_SCHEMA} from './scanSettings.js';
import {scanPriority,limitSpeculativeIssues} from './scanPriority.js';
const KINDS=new Set(['spelling','grammar','possible']);
const isHigh=c=>c>=0xD800&&c<=0xDBFF;
const isLow=c=>c>=0xDC00&&c<=0xDFFF;
export function validTextBoundary(text,i){
  if(!Number.isInteger(i)||i<0||i>text.length)return false;
  if(i===0||i===text.length)return true;
  if(isHigh(text.charCodeAt(i-1))&&isLow(text.charCodeAt(i)))return false;
  // Never split a combining mark or a Khmer coeng/consonant pair.
  if(/\p{M}/u.test(String.fromCodePoint(text.codePointAt(i)))||text[i-1]==='\u17d2')return false;
  if(/[\u200c\u200d]/u.test(text[i])||/[\u200c\u200d]/u.test(text[i-1]))return false;
  return true;
}
function normalizeIssue(text,x,language){
  if(!x||x.language!==language||!KINDS.has(x.kind)||!validTextBoundary(text,x.start)||!validTextBoundary(text,x.end)||x.end<=x.start||text.slice(x.start,x.end)!==x.original)return null;
  const suggestions=Array.isArray(x.suggestions)?[...new Set(x.suggestions.filter(s=>typeof s==='string'&&s.length<=4096&&s!==x.original&&!/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/u.test(s)))].slice(0,5):[];
  const confidence=x.kind==='spelling'&&x.confidence==='safe'&&suggestions.length===1&&suggestions[0].length>0?'safe':'review';
  return {id:`${language}:${x.start}:${x.end}`,language,start:x.start,end:x.end,original:x.original,kind:x.kind,suggestions,confidence,ruleId:String(x.ruleId??'unknown').slice(0,120),message:typeof x.message==='string'?x.message.slice(0,400):''};
}
export function combineScanResults(text,settings,entries={}){
  const candidates=[],engines={};let discarded=0,truncated=false,complete=0,enabled=0;
  for(const language of LANGUAGES){
    if(!settings.languages[language]){engines[language]={status:'disabled'};continue;}
    enabled++;
    const entry=entries[language],result=entry?.result;
    if(entry?.error||!result||result.language!==language||!Array.isArray(result.issues)||typeof result.version!=='string'||!result.version){engines[language]={status:'error',error:String(entry?.error||'Invalid engine response').slice(0,300)};continue;}
    complete++;
    const skipped=Number.isSafeInteger(result.segmentationSkipped)&&result.segmentationSkipped>0?result.segmentationSkipped:0;
    engines[language]={status:'ok',version:result.version,segmentationSkipped:skipped,truncated:result.truncated===true};
    truncated ||= result.truncated===true||skipped>0||result.issues.length>1000;
    for(const raw of result.issues.slice(0,1000)){
      const item=normalizeIssue(text,raw,language);
      if(item)candidates.push(item);else discarded++;
    }
  }
  candidates.sort((a,b)=>scanPriority(b)-scanPriority(a)||a.start-b.start||b.end-a.end||a.language.localeCompare(b.language));
  const chosen=[];let overlaps=0;
  for(const x of candidates){if(chosen.some(y=>x.start<y.end&&y.start<x.end)){overlaps++;continue;}chosen.push(x);}
  // Limit guesses only, then enforce the technical cap while still in priority
  // order. Sort by document position only AFTER selecting the retained issues.
  const retained=limitSpeculativeIssues(chosen,{unknown:settings.unknown!==false});
  const issues=retained.slice(0,settings.maxIssues);
  issues.sort((a,b)=>a.start-b.start||a.end-b.end);
  truncated ||= retained.length>issues.length||discarded>0;
  return {schema:SCAN_SCHEMA,status:enabled===0?'disabled':complete===0?'error':complete<enabled||truncated?'partial':'ok',engines,issues,truncated,discarded,overlaps,counts:{total:issues.length,safe:issues.filter(x=>x.confidence==='safe').length,review:issues.filter(x=>x.confidence!=='safe').length,spelling:issues.filter(x=>x.kind==='spelling').length,grammar:issues.filter(x=>x.kind==='grammar').length,possible:issues.filter(x=>x.kind==='possible').length}};
}
