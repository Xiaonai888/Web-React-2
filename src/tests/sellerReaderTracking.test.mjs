import test from 'node:test'
import assert from 'node:assert/strict'
import {createSellerReaderTracking} from '../utils/sellerReaderTracking.js'
import {sellerReturnState} from '../utils/sellerNavigation.js'
const story='aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'
const other='bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'
const state=sellerReturnState('my-store',story)
const defaults={ready:true,authenticated:true,state,storyId:story}
const ok=tracked=>({ok:true,data:{tracked}})
function setup(overrides={}){
  const calls=[]
  const request=async args=>{calls.push(args);return ok(true)}
  const tracker=createSellerReaderTracking({...defaults,request,...overrides})
  return {tracker,calls}
}
test('normal non-seller reading does not call claim or change payload',async()=>{
  const {tracker,calls}=setup({state:null})
  assert.deepEqual(await tracker.viewBody('qualified'),{mode:'qualified'});assert.equal(calls.length,0)
})
test('disabled guest and offline paths do not call claim',async()=>{
  for(const opts of [{ready:false},{authenticated:false},{online:false},{request:null}]){
    const {tracker,calls}=setup(opts)
    assert.deepEqual(await tracker.viewBody('qualified'),{mode:'qualified'});assert.equal(calls.length,0)
  }
})
test('mismatched story and malformed navigation are ignored',async()=>{
  for(const opts of [{storyId:other},{state:{sellerReturn:{version:9,slug:'my-store',storyId:story}}},{state:{sellerReturn:{version:1,slug:'https://evil.example',storyId:story}}}]){
    const {tracker,calls}=setup(opts);assert.equal(await tracker.claimOnce(),false);assert.equal(calls.length,0)
  }
})
test('uses only the existing authenticated claim endpoint and canonical story ID',async()=>{
  const {tracker,calls}=setup();assert.equal(await tracker.claimOnce(),true)
  assert.equal(calls.length,1);assert.equal(calls[0].path,'/api/seller/tracking/claim');assert.equal(calls[0].method,'POST');assert.equal(calls[0].auth,'required');assert.deepEqual(calls[0].body,{storyId:story});assert.ok(calls[0].signal instanceof AbortSignal)
})
test('fast payload unchanged while claim starts',async()=>{
  let release;let calls=0
  const {tracker}=setup({request:()=>{calls++;return new Promise(r=>{release=r})}})
  assert.deepEqual(await tracker.viewBody('fast'),{mode:'fast'});assert.equal(calls,1)
  release(ok(true));assert.equal(await tracker.claimOnce(),true)
})
test('qualified waits for existing claim and adds only a workload hint',async()=>{
  let release;let calls=0;let finished=false
  const {tracker}=setup({request:()=>{calls++;return new Promise(r=>{release=r})}})
  await tracker.viewBody('fast')
  const task=tracker.viewBody('qualified').then(x=>{finished=true;return x})
  await Promise.resolve();assert.equal(finished,false)
  release(ok(true));assert.deepEqual(await task,{mode:'qualified',sellerTracking:true});assert.equal(calls,1)
})
test('claim is shared across repeated calls and never retried in this scope',async()=>{
  const {tracker,calls}=setup()
  assert.deepEqual(await Promise.all([tracker.claimOnce(),tracker.claimOnce(),tracker.claimOnce()]),[true,true,true]);await tracker.viewBody('qualified');assert.equal(calls.length,1)
})
test('no guest attribution is ordinary and does not prevent an existing attribution hint',async()=>{
  const {tracker}=setup({request:async()=>ok(false)})
  assert.equal(await tracker.claimOnce(),false);assert.deepEqual(await tracker.viewBody('qualified'),{mode:'qualified',sellerTracking:true})
})
test('network failure never blocks reading or retries',async()=>{
  let n=0;const {tracker}=setup({request:async()=>{n++;throw new Error('lost')}})
  assert.deepEqual(await tracker.viewBody('qualified'),{mode:'qualified',sellerTracking:true});assert.equal(await tracker.claimOnce(),false);assert.equal(n,1)
})
test('unresolved request is bounded and aborted',async()=>{
  let signal;const {tracker}=setup({timeoutMs:15,request:({signal:s})=>{signal=s;return new Promise(()=>{})}})
  assert.deepEqual(await tracker.viewBody('qualified'),{mode:'qualified',sellerTracking:true});assert.equal(signal.aborted,true);assert.equal(await tracker.claimOnce(),false)
})
test('dispose cancels claim and suppresses marker from stale reader context',async()=>{
  let signal;const {tracker}=setup({request:({signal:s})=>{signal=s;return new Promise(()=>{})}})
  const p=tracker.viewBody('qualified');await Promise.resolve();tracker.dispose()
  assert.equal(signal.aborted,true);assert.deepEqual(await p,{mode:'qualified'});assert.equal(await tracker.claimOnce(),false)
})
test('dispose before start never sends a request',async()=>{
  const {tracker,calls}=setup();tracker.dispose();assert.deepEqual(await tracker.viewBody('qualified'),{mode:'qualified'});assert.equal(calls.length,0)
})
test('unexpected mode is unchanged and does not trigger claim',async()=>{
  const {tracker,calls}=setup();assert.deepEqual(await tracker.viewBody('unexpected'),{mode:'unexpected'});assert.equal(calls.length,0)
})
