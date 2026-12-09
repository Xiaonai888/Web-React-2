import test from 'node:test';
import assert from 'node:assert/strict';
import {createKhmerBoundaryRecovery,isKhmerCut,BOUNDARY_LIMITS} from './khmerBoundaryRecovery.js';
import {createKhmerEngine} from './khmerEngine.js';
const typo='ទូរសព្ទ័',correct='ទូរស័ព្ទ',neighbor='ថ្មី';
const data={schema:1,version:'boundary-fixture',chuon:[correct,neighbor,'គាត់','ព័ត៌មាន'],spelling:[],frequency:{[correct]:1865,[neighbor]:9609,'គាត់':113437,'ព័ត៌មាន':9864}};
class Breaker{getSegments(text){return [text];}}
class Spell{createDictionaryEntry(){}lookup(w){return w==='ពត៌មាន'?[{term:'ព័ត៌មាន'}]:[];}}
function engine(d=data){return createKhmerEngine({data:d,KhmerBreaker:Breaker,SymSpell:Spell,Verbosity:{CLOSEST:1}});}
const admin={wrong:typo,correct,safe:true};
test('recovers a glued typo with a known suffix, preserving exact offsets',()=>{
 const text='🙂 '+typo+neighbor+'។';const r=engine().scan(text);
 assert.equal(r.issues.length,1);const x=r.issues[0];assert.equal(x.original,typo);assert.equal(text.slice(x.start,x.end),typo);assert.deepEqual(x.suggestions,[correct]);assert.equal(x.confidence,'review');
});
test('recovers a glued typo with a known prefix',()=>{
 const r=engine().scan('គាត់ពត៌មាន');assert.equal(r.issues.length,1);assert.equal(r.issues[0].original,'ពត៌មាន');assert.equal(r.issues[0].start,'គាត់'.length);
});
test('keeps known full words and does not split a personal exception',()=>{
 const w=typo+neighbor;assert.equal(engine({...data,chuon:[...data.chuon,w]}).scan(w).issues.length,0);assert.equal(engine().scan(w,{allowedWords:[w]}).issues.length,0);
});
test('a guessed boundary never makes an Admin correction automatically safe',()=>{
 const e=engine();assert.equal(e.scan(typo,{corrections:[admin]}).issues[0].confidence,'safe');
 const r=e.scan(typo+neighbor,{corrections:[admin],unknown:false});assert.equal(r.issues.length,1);assert.equal(r.issues[0].ruleId,'admin-correction');assert.equal(r.issues[0].original,typo);assert.equal(r.issues[0].confidence,'review');
});
test('does not recover unsupported unknown strings or use rare frequency-only anchors',()=>{
 assert.equal(engine().scan('លីណា'+neighbor).issues.length,0);
 assert.equal(engine({...data,chuon:[correct],frequency:{[correct]:1865,[neighbor]:9609}}).scan(typo+neighbor).issues.length,0);
 assert.equal(engine().scan(typo+neighbor,{unknown:false}).issues.length,0);
 assert.equal(engine().scan(typo+neighbor,{spelling:false}).issues.length,0);
});
test('never cuts before a mark or after coeng, joiner, or before repetition sign',()=>{
 for(const s of ['កា','ក្'+'រ','ក\u200Dរ','កៗ']){for(let i=1;i<s.length;i++)assert.equal(isKhmerCut(s,i),false,s);}
 assert.equal(isKhmerCut('កខ',1),true);
});
test('multiple supported boundaries abstain; direct prediction wins over speculative split',()=>{
 const s='កខគឃង';const anchors=new Set(['ក','កខ']);const frequency=new Map([...anchors].map(w=>[w,500]));
 const p={known:w=>anchors.has(w),predict:w=>['ខគឃង','គឃង'].includes(w)?{suggestions:['កខ']}:null};
 const r=createKhmerBoundaryRecovery({policy:p,headwords:anchors,accepted:anchors,frequency,corrections:new Map()});assert.deepEqual(r.recover([s]),[{text:s,recovered:false}]);
 const direct={...p,predict:w=>({suggestions:['កខ']})};const r2=createKhmerBoundaryRecovery({policy:direct,headwords:anchors,accepted:anchors,frequency,corrections:new Map()});assert.deepEqual(r2.recover([s]),[{text:s,recovered:false}]);
});
test('boundary work is bounded, repeated spans cached, original text preserved',()=>{
 const a=new Set(['ក']);const r=createKhmerBoundaryRecovery({policy:{known:()=>false,predict:()=>null},headwords:a,accepted:a,frequency:new Map([['ក',500]]),corrections:new Map()});
 const text=Array.from({length:700},(_,i)=>'កខគ'+String.fromCharCode(0x1780+i%33)+String.fromCharCode(0x1780+Math.floor(i/33))+'ឃ');const out=r.recover(text);assert.equal(out.map(x=>x.text).join(''),text.join(''));assert.ok(r.stats().attempts<=BOUNDARY_LIMITS.maxAttempts);assert.ok(r.stats().checks<=BOUNDARY_LIMITS.maxChecks);const before=r.stats();r.recover(text.slice(0,10));assert.deepEqual(r.stats(),before);
});
