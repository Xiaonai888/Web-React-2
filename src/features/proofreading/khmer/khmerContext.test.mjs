import test from 'node:test';
import assert from 'node:assert/strict';
import {createKhmerContext,CONTEXT_LIMITS} from './khmerContext.js';
import {createKhmerEngine} from './khmerEngine.js';
import {createKhmerScanner} from './khmerScanner.js';
const wrong='ពត៌មាន',correct='ព័ត៌មាន';
const data={schema:1,version:'context-fixture',chuon:['លោក','ឈ្មោះ','គាត់',correct,'អារម្មណ៍'],spelling:[],frequency:{[correct]:9864,'អារម្មណ៍':7148,'គាត់':10000}};
class Breaker{getSegments(text){return [text];}}
class Spell{createDictionaryEntry(){}lookup(w){return w===wrong?[{term:correct}]:w==='អារម្មណ៏'?[{term:'អារម្មណ៍'}]:[];}}
const engine=()=>createKhmerEngine({data,KhmerBreaker:Breaker,SymSpell:Spell,Verbosity:{CLOSEST:1}});
const rule={wrong,correct,safe:true};
const token=(word,start,extra={})=>({word,start,end:start+word.length,...extra});
test('name cues suppress guesses, not explicit Admin corrections; punctuation breaks cue',()=>{
 const e=engine();assert.equal(e.scan('លោក '+wrong).issues.length,0);assert.equal(e.scan('ឈ្មោះ '+wrong).issues.length,0);
 assert.equal(e.scan('លោក។ '+wrong).issues[0].original,wrong);
 assert.equal(e.scan('លោក\n'+wrong).issues[0].original,wrong);
 const r=e.scan('លោក '+wrong,{corrections:[rule]});assert.equal(r.issues[0].confidence,'safe');
});
test('accepted local word pair can reorder existing candidates without adding a candidate',()=>{
 const a='គាត់',b='ព័ត៌មាន',c='អារម្មណ៍',text=a+' '+b+'។ '+a+' '+wrong;
 const ctx=createKhmerContext({text,accepted:new Set([a,b,c]),corrections:new Map()});
 const first=token(a,0),second=token(b,a.length+1);ctx.observe(first,second);
 const start=text.lastIndexOf(a),left=token(a,start),current=token(wrong,start+a.length+1);
 const prediction={score:130,suggestions:[c,b],ruleId:'dictionary-similarity'};
 const ranked=ctx.rank(prediction,ctx.evidence(left,null,current));
 assert.deepEqual(ranked.suggestions,[b,c]);assert.equal(ranked.localPairEvidence,true);assert.equal(ranked.score,130+CONTEXT_LIMITS.neighborBonus+CONTEXT_LIMITS.pairBonus);
 assert.deepEqual(prediction.suggestions,[c,b]);
});
test('marked-wrong and recovered tokens never supply pair evidence; punctuation and newline block it',()=>{
 for(const [gap,recovered,marked] of [[' ',true,false],[' ',false,true],['។ ',false,false],['\n',false,false]]){
  const a='គាត់',b=correct,text=a+gap+b,ctx=createKhmerContext({text,accepted:new Set([a,b]),corrections:new Map(marked?[[b,rule]]:[])});
  ctx.observe(token(a,0),token(b,a.length+gap.length,{recovered}));assert.equal(ctx.stats().pairs,0);
 }
});
test('later safe correction wins over earlier review when engine cap is reached',()=>{
 const e=engine(),r=e.scan('អារម្មណ៏ '+wrong,{maxIssues:1,corrections:[{wrong:'អារម្មណ៏',correct:'អារម្មណ៍',safe:false},rule]});
 assert.equal(r.issues[0].original,wrong);assert.equal(r.issues[0].confidence,'safe');assert.equal(r.truncated,true);
});
test('scanner cap honors Admin priority over earlier grammar suggestion',()=>{
 const e=engine(),scan=createKhmerScanner(e);const r=scan.scan('បានបាន។ '+wrong,{maxIssues:1,grammarRules:[{wrong:'បានបាន',correct:'បាន'}],corrections:[{...rule,safe:false}]});
 assert.equal(r.issues[0].ruleId,'admin-correction');assert.equal(r.truncated,true);
});
test('local context does not upgrade speculative issue confidence or require network',()=>{
 const old=globalThis.fetch;globalThis.fetch=()=>{throw Error('network forbidden');};
 try{const text='គាត់ '+correct+'។ គាត់ '+wrong;const r=engine().scan(text);assert.equal(r.issues.length,1);assert.equal(r.issues[0].confidence,'review');assert.equal(r.issues[0].original,wrong);assert.deepEqual(r.issues[0].suggestions,[correct]);assert.match(r.issues[0].message,/គំរូពាក្យជិតខាង/);}finally{globalThis.fetch=old;}
});
