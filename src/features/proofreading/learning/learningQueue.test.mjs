import test from 'node:test';
import assert from 'node:assert/strict';
import {candidateWord,collectLearningCandidates,mergeQueue,pruneQueue,selectBatch,QUEUE_LIMIT,QUEUE_TTL_MS} from './learningCandidates.js';
import {createLocalLearningQueue} from './localLearningQueue.js';
const issue=(original,extra={})=>({language:'en',original,confidence:'review',kind:'spelling',ruleId:'harper-spelling',...extra});
const result=issues=>({status:'ok',engines:{en:{status:'ok'},km:{status:'ok'}},issues});
const options={consent:true};
test('consent required, only candidate words retained',()=>{
 const r=result([issue('recieve'),issue('recieve'),issue('Recieve'),issue('abc@example.com'),issue('https://example.com'),issue('She go'),issue('typo',{ruleId:'admin-english-spelling'}),issue('other',{kind:'grammar'}),issue('safe',{confidence:'safe'}),issue('អារម្មណ៏',{language:'km',kind:'possible',ruleId:'dictionary-similarity',start:5,message:'private',suggestions:['អារម្មណ៍']})]);
 assert.deepEqual(collectLearningCandidates(r),[]);
 assert.deepEqual(collectLearningCandidates(r,options),[{language:'en',word:'recieve'},{language:'km',word:'អារម្មណ៏'}]);
});
test('known, ignored and already corrected words are excluded',()=>{
 const r=result([issue('recieve'),issue('shadow'),issue('receive')]);
 assert.deepEqual(collectLearningCandidates(r,{...options,allowedWords:{en:['Shadow']},corrections:{en:[{wrong:'recieve',correct:'receive'}]}}),[]);
});
test('failed engine ignored and unsafe text rejected',()=>{
 const r=result([issue('recieve')]);r.engines.en.status='error';assert.deepEqual(collectLearningCandidates(r,options),[]);
 for(const w of ['ALEX','a1b','a b','a-b','ខ្មែរabc','aa','a'.repeat(65)])assert.equal(candidateWord('en',w),null);
});
test('queue deduplicates and does not extend TTL on repeat scans',()=>{
 const w={language:'en',word:'recieve'},t=1000;
 const a=mergeQueue([], [w,w],t);assert.equal(a.length,1);
 assert.deepEqual(mergeQueue(a,[w],t+100),a);
 assert.deepEqual(pruneQueue(a,t+QUEUE_TTL_MS),[]);
});
test('queue and batch bounded, strips unexpected fields',()=>{
 const words=Array.from({length:400},(_,i)=>({language:'en',word:'word'+String.fromCharCode(97+Math.floor(i/26))+String.fromCharCode(97+i%26),episode:'private'}));
 const a=mergeQueue([],words,1000);assert.equal(a.length,QUEUE_LIMIT);assert.equal(selectBatch(a,1000).length,20);
 assert.deepEqual(Object.keys(selectBatch(a,1000)[0]),['language','word']);
 assert.deepEqual(Object.keys(a[0]),['language','word','firstSeen']);
});
test('storage unavailable fails closed; no consent no storage access',async()=>{
 const q=createLocalLearningQueue('account',{indexedDB:null});
 assert.equal((await q.collect(result([issue('recieve')]),options)).persisted,false);
 const denied=createLocalLearningQueue('account',{indexedDB:{open(){throw Error('must not open');}}});
 assert.deepEqual(await denied.collect(result([issue('recieve')])),{persisted:false,count:0,batch:[]});
 assert.throws(()=>createLocalLearningQueue(''));
});
