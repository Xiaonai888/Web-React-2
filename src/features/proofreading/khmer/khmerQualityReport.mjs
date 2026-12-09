import {performance} from 'node:perf_hooks';
import {KHMER_CASES,makeBenchmarkText} from './khmerQualityCases.mjs';
import {runKhmerAccuracy} from './khmerAccuracyBenchmark.mjs';
// Fail on invalid offsets, overlapping results, unsafe suggestion types, or regressions.
export function validateScanResult(text,result){
  if(!result||!Array.isArray(result.issues)||result.language!=='km'||typeof result.truncated!=='boolean'||!Number.isInteger(result.segmentationSkipped)||result.segmentationSkipped<0)throw Error('Invalid result envelope');
  let end=0;
  for(const x of result.issues){
    if(!Number.isInteger(x.start)||!Number.isInteger(x.end)||x.start<end||x.end<=x.start||x.end>text.length||text.slice(x.start,x.end)!==x.original)throw Error('Invalid, stale or overlapping UTF-16 offsets');
    if(x.language!=='km'||!['spelling','grammar','possible'].includes(x.kind)||!['safe','review'].includes(x.confidence)||typeof x.ruleId!=='string'||!Array.isArray(x.suggestions)||x.suggestions.some(s=>typeof s!=='string'||!s.length))throw Error('Invalid issue shape');
    if(x.confidence==='safe'&&(x.kind!=='spelling'||x.ruleId!=='admin-correction'||x.suggestions.length!==1))throw Error('Unapproved safe correction');
    end=x.end;
  }
  return result;
}
export function runKhmerQuality(scanner,{cases=KHMER_CASES,benchmarks=[10,100,500],accuracy=cases===KHMER_CASES}={}){
  const rows=[];
  for(const c of cases){
    const start=performance.now();
    try{
      const r=validateScanResult(c.text,scanner.scan(c.text,c.options));const ex=c.expect||{};
      if(ex.noIssues&&r.issues.length)throw Error('Expected no issues');
      if(ex.forbiddenRule&&r.issues.some(x=>x.ruleId===ex.forbiddenRule))throw Error('Unexpected literal rule match');
      if(ex.forbiddenOriginal&&r.issues.some(x=>x.original===ex.forbiddenOriginal))throw Error('Allowed word was flagged');
      if(ex.issue&&!r.issues.some(x=>x.original===ex.issue.original&&x.kind===ex.issue.kind&&x.confidence===ex.issue.confidence&&x.suggestions.includes(ex.issue.suggestion)))throw Error('Required correction not detected');
      rows.push({id:c.id,status:c.observe?'observed':'passed',issues:r.issues.length,segmentationSkipped:r.segmentationSkipped,truncated:r.truncated,ms:Math.round(performance.now()-start),details:r.issues.slice(0,8)});
    }catch(e){rows.push({id:c.id,status:'failed',error:e.message,ms:Math.round(performance.now()-start)});}
  }
  const timings=[];
  for(const n of benchmarks){const text=makeBenchmarkText(n);const start=performance.now();const r=validateScanResult(text,scanner.scan(text));timings.push({utf16Units:text.length,ms:Math.round(performance.now()-start),issues:r.issues.length,segmentationSkipped:r.segmentationSkipped,truncated:r.truncated});}
  // Native gate automatically runs the diagnostic corpus. Only invalid output
  // fails the build at this stage; linguistic scores must first be baselined.
  const accuracyReport=accuracy?runKhmerAccuracy(scanner,{validate:validateScanResult}):null;
  if(accuracyReport?.hardFailures)rows.push({id:'accuracy-invariants',status:'failed',error:JSON.stringify(accuracyReport.cases.filter(c=>c.status==='failed'))});
  return {accuracy:accuracyReport,version:scanner.version,wordCount:scanner.wordCount,passed:rows.filter(r=>r.status==='passed').length,failed:rows.filter(r=>r.status==='failed').length,observed:rows.filter(r=>r.status==='observed').length,cases:rows,benchmarks:timings};
}
