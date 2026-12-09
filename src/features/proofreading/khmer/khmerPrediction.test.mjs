import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash,webcrypto} from 'node:crypto';
import {createKhmerEngine} from './khmerEngine.js';
import {createKhmerPredictionPolicy,learnKhmerPatterns,selectPredictionGroups,PREDICTION_LIMITS,KHMER_SCAN_POLICY_VERSION} from './khmerPrediction.js';
import {makeScanCacheKey} from '../local/scanCache.js';
import {prepareScanSettings,SCAN_SCHEMA} from '../shared/scanSettings.js';
const data={schema:1,version:'fixture',chuon:['ព័ត៌មាន','អារម្មណ៍','ទូរស័ព្ទ','ថ្មី','គាត់','បាន'],
  spelling:[['សំរាប់',6554]],frequency:{'ពត៌មាន':857,'ព័ត៌មាន':9864,'អារម្មណ៍':7148,'ទូរស័ព្ទ':1865},variants:[['សំដី','សម្ដី']]};
class Breaker{getSegments(s){return [s];}}
class Spell{createDictionaryEntry(){}lookup(s){return ({'ពត៌មាន':['ព័ត៌មាន'],'អារម្មណ៏':['អារម្មណ៍'],'លីណា':['លីនា'],'កខគឃ':['ព័ត៌មាន'],'ទូរសព្ទ័':[]})[s]?.map(term=>({term}))??[];}}
function engine(d=data,breaker=Breaker,spell=Spell){return createKhmerEngine({data:d,KhmerBreaker:breaker,SymSpell:spell,Verbosity:{CLOSEST:1}});}
const correction={wrong:'ពត៌មាន',correct:'ព័ត៌មាន',safe:true};
test('frequency-only typo can be predicted but authoritative spelling and variants stay accepted',()=>{
  const r=engine().scan('ពត៌មាន ព័ត៌មាន សំរាប់ សំដី សម្ដី');
  assert.deepEqual(r.issues.map(x=>[x.original,x.suggestions,x.confidence]),[['ពត៌មាន',['ព័ត៌មាន'],'review']]);
});
test('no suggestions, unrelated strings and fiction names remain silent',()=>{
  assert.deepEqual(engine().scan('កខគឃ លីណា កខគឃង').issues,[]);
});
test('mark relocation discovers a real headword even if distance-one SymSpell has no candidates',()=>{
  const r=engine().scan('🙂 ទូរសព្ទ័។');
  assert.equal(r.issues.length,1);assert.deepEqual(r.issues[0].suggestions,['ទូរស័ព្ទ']);
  assert.equal(r.issues[0].confidence,'review');assert.equal('🙂 ទូរសព្ទ័។'.slice(r.issues[0].start,r.issues[0].end),'ទូរសព្ទ័');
});
test('prediction respects local exceptions but exact Admin correction overrides them and unknown toggle',()=>{
  assert.equal(engine().scan('ពត៌មាន',{allowedWords:['ពត៌មាន']}).issues.length,0);
  const r=engine().scan('ពត៌មាន',{allowedWords:['ពត៌មាន'],corrections:[correction],unknown:false});
  assert.equal(r.issues[0].ruleId,'admin-correction');assert.equal(r.issues[0].confidence,'safe');
  assert.equal(engine().scan('ពត៌មាន',{corrections:[correction],spelling:false}).issues.length,0);
});
test('explicit corrections of existing spelling-list entries are honored',()=>{
  const r=engine().scan('សំរាប់',{corrections:[{wrong:'សំរាប់',correct:'សម្រាប់',safe:true}]});
  assert.deepEqual(r.issues[0].suggestions,['សម្រាប់']);
});
test('confirmed corrections later in the text cannot be displaced by guesses',()=>{
  const text='អារម្មណ៏ អារម្មណ៏ ពត៌មាន ពត៌មាន';const r=engine().scan(text,{maxIssues:2,corrections:[correction]});
  assert.deepEqual(r.issues.map(x=>x.original),['ពត៌មាន','ពត៌មាន']);assert.equal(r.truncated,true);
});
test('confirmed groups are not subject to the prediction limit; repeated positions kept',()=>{
  const rules=Array.from({length:25},(_,i)=>({wrong:'កខគ'+String.fromCharCode(0x1780+i),correct:'ព័ត៌មាន',safe:true}));
  const r=engine().scan(rules.map(x=>x.wrong).join(' ')+' '+rules[0].wrong,{corrections:rules});
  assert.equal(r.issues.length,26);assert.equal(r.truncated,false);assert.ok(r.issues.every(x=>x.ruleId==='admin-correction'));
});
test('rank all prediction groups before applying the 20-group cap',()=>{
  const groups=new Map(Array.from({length:25},(_,i)=>['k'+i,{word:'k'+i,score:i,count:1,issues:[]} ]));
  const selected=selectPredictionGroups(groups);assert.equal(selected.length,20);assert.equal(selected[0].word,'k24');assert.ok(!selected.some(x=>x.word==='k0'));
  const words=Array.from({length:25},(_,i)=>'កខ'+String.fromCharCode(0x1780+i)+'គ');
  const targets=words.map(w=>w+'ា');class GroupSpell{createDictionaryEntry(){}lookup(w){return [{term:w+'ា'}];}}
  const d={schema:1,version:'groups',chuon:targets,spelling:[],frequency:Object.fromEntries(targets.map((w,i)=>[w,100*Math.pow(2,i/2)]))};
  const r=engine(d,Breaker,GroupSpell).scan(words.join(' ')+' '+words[24]);
  assert.equal(new Set(r.issues.map(x=>x.original)).size,20);assert.equal(r.issues.filter(x=>x.original===words[24]).length,2);
  assert.ok(!r.issues.some(x=>x.original===words[0]));assert.equal(r.truncated,false);
});
test('never predict an unverified target merely because it is frequent',()=>{
  const policy=createKhmerPredictionPolicy({headwords:new Set(),accepted:new Set(),frequency:new Map([['ព័ត៌មាន',100000]]),sym:{lookup:()=>[{term:'ព័ត៌មាន'}]},verbosity:1});
  assert.equal(policy.predict('ពត៌មាន'),null);
});
test('rare headwords and near-tied alternatives are not automatically suggested',()=>{
  const h=new Set(['ព័ត៌មាន','ពិត៌មាន']);const policy=(freq)=>createKhmerPredictionPolicy({headwords:h,accepted:h,frequency:new Map(freq),sym:{lookup:()=>[...h].map(term=>({term}))},verbosity:1});
  assert.equal(policy([['ព័ត៌មាន',5],['ពិត៌មាន',5]]).predict('ពត៌មាន'),null);
  assert.equal(policy([['ព័ត៌មាន',10000],['ពិត៌មាន',10000]]).predict('ពត៌មាន'),null);
});
test('repeated independent safe Admin examples create only a bounded review pattern',()=>{
  // Synthetic words exercise the mechanism, not Khmer linguistic ground truth.
  const a={wrong:'កខគឃ',correct:'កខាគឃ',safe:true},b={wrong:'ចខគង',correct:'ចខាគង',safe:true};
  assert.equal(learnKhmerPatterns([a,a,{...b,safe:false}]).length,0);
  assert.equal(learnKhmerPatterns([a,b]).length,1);
  const d={schema:1,version:'learned',chuon:['ជខាគញ'],spelling:[],frequency:{}};
  const r=engine(d).scan('ជខគញ',{corrections:[a,b]});
  assert.equal(r.issues[0].ruleId,'learned-spelling-pattern');assert.equal(r.issues[0].confidence,'review');
  assert.deepEqual(r.issues[0].suggestions,['ជខាគញ']);
  assert.equal(engine({...d,chuon:[]}).scan('ជខគញ',{corrections:[a,b]}).issues.length,0);
});
test('unsafe character-cluster split does not generate a fake word',()=>{
  class Bad{getSegments(s){return [s.slice(0,1),s.slice(1)];}}
  const r=engine(data,Bad).scan('អារម្មណ៏');assert.equal(r.segmentationSkipped,1);assert.deepEqual(r.issues,[]);
});
test('no network access for local scan and pattern lookup',()=>{
  const original=globalThis.fetch;globalThis.fetch=()=>{throw Error('network forbidden');};
  try{assert.equal(engine().scan('ពត៌មាន').issues.length,1);}finally{globalThis.fetch=original;}
});
test('new Khmer policy invalidates old cached results while English-only cache stays compatible',async()=>{
  const stable=v=>Array.isArray(v)?v.map(stable):v&&typeof v==='object'?Object.fromEntries(Object.keys(v).sort().map(k=>[k,stable(v[k])])):v;
  for(const l of ['km','en']){
    const settings={languages:{[l]:true}},versions={[l]:'data-version'},accountId='a',episodeId='ep',text='test';
    const oldInputs=[SCAN_SCHEMA,accountId,episodeId,text,stable(prepareScanSettings(settings)),stable(versions)];
    const hash=x=>'a:'+createHash('sha256').update(JSON.stringify(x)).digest('hex');
    const actual=await makeScanCacheKey({accountId,episodeId,text,settings,versions,crypto:webcrypto});
    assert.equal(actual,hash(l==='km'?[...oldInputs,KHMER_SCAN_POLICY_VERSION]:oldInputs));
    if(l==='km')assert.notEqual(actual,hash(oldInputs));
  }
});
