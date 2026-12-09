import test from 'node:test';
import assert from 'node:assert/strict';
import {createLazyTargetLookup,createScanSegmenter,RUNTIME_LIMITS} from './khmerRuntime.js';
import {createKhmerEngine} from './khmerEngine.js';
import {MAX_TEXT_LENGTH} from './khmerRules.js';
const wrong='ពត៌មាន',correct='ព័ត៌មាន',otherWrong='អារម្មណ៏',otherCorrect='អារម្មណ៍';
const data={schema:1,version:'runtime-fixture',chuon:[correct,'បាន','គាត់','កខគឃ'],spelling:[[otherCorrect,7148]],frequency:{[wrong]:857,[correct]:9864,[otherCorrect]:7148}};
// Reproduce the important native SymSpell contract: exact dictionary matches
// short-circuit CLOSEST. This fake is not a native segmentation benchmark.
function fixture(){
  let builds=0,calls=0;const indexed=new Set();
  class Spell{constructor(){builds++;}createDictionaryEntry(w){indexed.add(w);}lookup(w){if(indexed.has(w))return [{term:w}];return indexed.has(correct)&&w===wrong?[{term:correct}]:[];}}
  class Breaker{getSegments(w){calls++;return [w];}}
  const engine=createKhmerEngine({data,KhmerBreaker:Breaker,SymSpell:Spell,Verbosity:{CLOSEST:1,ALL:2}});
  return {engine,indexed,stats:()=>({builds,calls})};
}
test('index is lazy and clean/admin-only/disabled scans do not allocate it',()=>{
  const f=fixture();assert.equal(f.stats().builds,0);
  f.engine.scan(correct);f.engine.scan(wrong,{unknown:false,corrections:[{wrong,correct,safe:true}]});
  f.engine.scan(wrong,{spelling:false,grammar:false});assert.equal(f.stats().builds,0);
});
test('frequency-only typo cannot shadow verified target; index reused, not built per episode',()=>{
  const f=fixture();const r=f.engine.scan(wrong);
  assert.deepEqual(r.issues[0].suggestions,[correct]);assert.equal(r.issues[0].confidence,'review');
  assert.deepEqual([...f.indexed],[correct]);assert.equal(f.stats().builds,1);
  f.engine.scan(wrong);assert.equal(f.stats().builds,1);
});
test('Admin-approved non-headword target can be predicted without expanding static index',()=>{
  const f=fixture();assert.equal(f.engine.scan(otherWrong).issues.length,0);
  const r=f.engine.scan(otherWrong,{corrections:[{wrong:'អារមណ៍',correct:otherCorrect,safe:true}]});
  assert.deepEqual(r.issues[0].suggestions,[otherCorrect]);assert.equal(r.issues[0].confidence,'review');
  assert.equal(f.indexed.has(otherCorrect),false);
  assert.equal(f.engine.scan(otherWrong).issues.length,0);
});
test('failed lazy initialization can retry without retaining a partial index',()=>{
  let tries=0;class Spell{constructor(){if(++tries===1)throw Error('fixture');}createDictionaryEntry(){}lookup(){return [];}}
  const s=createLazyTargetLookup({SymSpell:Spell,headwords:new Set([correct]),frequency:new Map([[correct,100]]),isTarget:()=>true,minFrequency:100});
  assert.throws(()=>s.lookup(wrong),/fixture/);assert.deepEqual(s.lookup(wrong),[]);assert.equal(tries,2);
});
test('repeated segmentation cached only for one scan, preserving offsets',()=>{
  const f=fixture(),word='កខគឃង',text='🙂 '+word+' '+word;
  f.engine.scan(text);assert.equal(f.stats().calls,1);f.engine.scan(text);assert.equal(f.stats().calls,2);
});
test('segment cache is bounded and rejects invalid results and oversized runs',()=>{
  let calls=0;const s=createScanSegmenter({getSegments(w){calls++;return w==='invalid'?['bad']:[w];}});
  for(let i=0;i<RUNTIME_LIMITS.segmentCacheEntries+10;i++)s.getSegments(String(i));
  assert.equal(s.stats().entries,RUNTIME_LIMITS.segmentCacheEntries);
  const before=calls;s.getSegments('0');s.getSegments('invalid');s.getSegments('invalid');
  const long='a'.repeat(RUNTIME_LIMITS.segmentCacheSpan+1);s.getSegments(long);s.getSegments(long);
  assert.equal(calls-before,4);
});
test('direct engine rejects overlong input and disabled checks do not segment',()=>{
  const f=fixture();assert.throws(()=>f.engine.scan('a'.repeat(MAX_TEXT_LENGTH+1)),/UTF-16 units/);
  assert.deepEqual(f.engine.scan('កខគឃង',{spelling:false,grammar:false}).issues,[]);assert.equal(f.stats().calls,0);
});
