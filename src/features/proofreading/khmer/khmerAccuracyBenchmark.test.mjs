import test from 'node:test';
import assert from 'node:assert/strict';
import {KHMER_ACCURACY_CASES,runKhmerAccuracy} from './khmerAccuracyBenchmark.mjs';
import {runKhmerQuality} from './khmerQualityReport.mjs';
import {learnKhmerPatterns,createKhmerPredictionPolicy} from './khmerPrediction.js';
import {prepareKhmerOptions} from './khmerRules.js';
import {validateRelease} from '../integration/publishedDictionaryValidation.js';
const output=(issues=[],extra={})=>({language:'km',issues,truncated:false,segmentationSkipped:0,...extra});
const hit=(g,suggestions=g.targets)=>({language:'km',start:g.start,end:g.end,original:g.original,kind:'possible',confidence:'review',suggestions,ruleId:'dictionary-similarity'});
const sample=KHMER_ACCURACY_CASES.find(c=>c.id==='repeated-typo');
const [first,second]=sample.gold;
const scanner=scan=>({version:'fixture',wordCount:1,scan});
test('seed corpus has unique IDs, bounded original spans, clean and typo cases, distinct profiles',()=>{
  assert.ok(KHMER_ACCURACY_CASES.length>=30);
  assert.equal(new Set(KHMER_ACCURACY_CASES.map(c=>c.id)).size,KHMER_ACCURACY_CASES.length);
  for(const c of KHMER_ACCURACY_CASES)for(const g of c.gold)assert.equal(c.text.slice(g.start,g.end),g.original);
  const r=runKhmerAccuracy(scanner(()=>output()));assert.equal(r.hardFailures,0);assert.equal(r.complete,true);
  assert.equal(r.profiles.prediction.metrics.recall,0);assert.equal(r.profiles.prediction.metrics.precision,null);
  assert.equal(r.profiles.exceptions.metrics.recall,null);
});
test('exact detection, missed occurrence, false positive and wrong suggestion counted separately',()=>{
  const fp={start:0,end:4,original:sample.text.slice(0,4),targets:['គាត់']};
  const r=runKhmerAccuracy(scanner(()=>output([hit(fp),hit(first,['អារម្មណ៍','ព័ត៌មាន'])])),{cases:[sample]});
  const m=r.profiles.prediction.metrics;
  assert.deepEqual([m.tp,m.fp,m.fn,m.top1,m.top3,m.precision,m.recall,m.endToEndTop1],[1,1,1,0,1,0.5,0.5,0]);
  assert.deepEqual(r.cases[0].missed,[second]);
});
test('merged span is a boundary error, not a true positive',()=>{
  const wrong={...first,end:first.end+1,original:sample.text.slice(first.start,first.end+1)};
  const r=runKhmerAccuracy(scanner(()=>output([hit(wrong)])),{cases:[sample]});
  assert.equal(r.profiles.prediction.metrics.boundaryErrors,1);assert.equal(r.profiles.prediction.metrics.tp,0);assert.equal(r.profiles.prediction.metrics.fn,2);
});
test('incomplete scans excluded from metrics and never marked complete',()=>{
  const r=runKhmerAccuracy(scanner(()=>output([hit(first)],{segmentationSkipped:1})),{cases:[sample]});
  assert.equal(r.complete,false);assert.equal(r.profiles.prediction.scored,0);assert.equal(r.profiles.prediction.incomplete,1);assert.equal(r.profiles.prediction.expectedErrors,2);assert.equal(r.profiles.prediction.metrics.recall,null);
});
test('malformed output, empty guesses and unapproved safe correction fail the gate',()=>{
  for(const x of [hit(first,[]),{...hit(first),end:first.end+1},{...hit(first),confidence:'safe'}]){
    const r=runKhmerAccuracy(scanner(()=>output([x])),{cases:[sample]});assert.equal(r.hardFailures,1);assert.equal(r.complete,false);
  }
  const r=runKhmerQuality(scanner(()=>output([{...hit(first),confidence:'safe'}])),{cases:[],benchmarks:[],accuracy:true});assert.equal(r.failed,1);assert.equal(r.cases[0].id,'accuracy-invariants');
});
test('correction chains and cycles rejected before use, including published releases',()=>{
  const a={wrong:'ពត៌មាន',correct:'ព័ត៌មាន',safe:true},b={wrong:'ព័ត៌មាន',correct:'ពិត៌មាន',safe:true};
  assert.throws(()=>prepareKhmerOptions({corrections:[a,b]}),/target is also marked wrong/);
  assert.throws(()=>prepareKhmerOptions({corrections:[a,{...b,correct:a.wrong}]}),/target is also marked wrong/);
  const blank={allowedWords:[],corrections:[],grammarRules:[]};assert.throws(()=>validateRelease({schema:1,km:{...blank,corrections:[a,b]},en:blank}));
  assert.equal(prepareKhmerOptions({corrections:[a],allowedWords:[a.wrong]}).corrections.length,1);
});
const a={wrong:'កខគឃ',correct:'កខាគឃ',safe:true},b={wrong:'ចខគង',correct:'ចខាគង',safe:true};
test('conflicting patterns, duplicates with unsafe evidence and accepted variants do not generalize',()=>{
  assert.equal(learnKhmerPatterns([a,b]).length,1);
  assert.equal(learnKhmerPatterns([a,b,{...a,safe:false}]).length,0);
  assert.equal(learnKhmerPatterns([a,b,{wrong:'ញខគជ',correct:'ញខិគជ',safe:true}]).length,0);
  assert.equal(learnKhmerPatterns([a,b],new Set([a.wrong])).length,0);
  assert.equal(learnKhmerPatterns([a,b,{wrong:a.correct,correct:'កខាគង',safe:true}]).length,0);
});
test('never propose an Admin-marked wrong target, even when in Chuon Nath',()=>{
  const target='ព័ត៌មាន',headwords=new Set([target]);
  const p=createKhmerPredictionPolicy({headwords,accepted:headwords,frequency:new Map([[target,10000]]),sym:{lookup:()=>[{term:target}]},verbosity:1,corrections:[{wrong:target,correct:'ពិត៌មាន',safe:true}]});
  assert.equal(p.predict('ពត៌មាន'),null);
});
