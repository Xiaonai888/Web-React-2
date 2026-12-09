import test from 'node:test'
import assert from 'node:assert/strict'
import { createCharacterImageQueue } from '../src/utils/characterImageQueue.mjs'
const tick = () => new Promise(resolve=>setImmediate(resolve))
const deferred=()=>{let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b});return {promise,resolve,reject}}
test('at most four active jobs across a large batch',async()=>{
  const enqueue=createCharacterImageQueue(4);let active=0,peak=0
  const result=await Promise.all(Array.from({length:120},(_,i)=>enqueue(async()=>{active++;peak=Math.max(peak,active);await tick();active--;return i})))
  assert.equal(peak,4);assert.equal(result.length,120);assert.equal(active,0)
})
test('waiting abort removes job and never invokes task',async()=>{
  const enqueue=createCharacterImageQueue(1),hold=deferred(),controller=new AbortController();let ran=false
  const first=enqueue(()=>hold.promise);const second=enqueue(()=>{ran=true},controller.signal)
  const rejected=assert.rejects(second,{name:'AbortError'});controller.abort();await rejected;hold.resolve();await first;assert.equal(ran,false)
})
test('running abort does not release slot prematurely',async()=>{
  const enqueue=createCharacterImageQueue(1),hold=deferred(),controller=new AbortController();let next=false
  const first=enqueue(()=>hold.promise,controller.signal);const rejected=assert.rejects(first,{name:'AbortError'})
  await tick();controller.abort();const second=enqueue(()=>{next=true});await tick();assert.equal(next,false)
  hold.resolve();await rejected;await second;assert.equal(next,true)
})
test('already aborted request is rejected',async()=>{const c=new AbortController();c.abort();await assert.rejects(createCharacterImageQueue()(()=>assert.fail('must not run'),c.signal),{name:'AbortError'})})
test('failed task releases slot',async()=>{const enqueue=createCharacterImageQueue(1);await assert.rejects(enqueue(()=>{throw Error('failure')}),/failure/);assert.equal(await enqueue(()=>42),42)})
test('invalid arguments are rejected',async()=>{assert.throws(()=>createCharacterImageQueue(0));await assert.rejects(createCharacterImageQueue()(null),TypeError)})
