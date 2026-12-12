import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createPurchasedPdfCache, purchasedPdfRemainingDays, PURCHASED_PDF_CACHE_MS } from '../utils/purchasedPdfProtectionCache.js'
const a={accountId:'a',sessionId:'s1'}, b={accountId:'b',sessionId:'s2'}
const start=Date.parse('2026-12-12T00:00:00Z'), end=start+90*86400000
const item={id:'pdf1',pdf_removed_at:new Date(start).toISOString(),protection_expires_at:new Date(end).toISOString()}
const page={ok:true,downloads:[item],has_more:false,next_cursor:null}
const fresh=()=>createPurchasedPdfCache({storage:()=>null})
test('countdown is local, exact cutoff, normal books have no countdown',()=>{
  assert.equal(purchasedPdfRemainingDays(item,start),90)
  assert.equal(purchasedPdfRemainingDays(item,end-1),1)
  assert.equal(purchasedPdfRemainingDays(item,end),0)
  assert.equal(purchasedPdfRemainingDays({},start),null)
})
test('coalesces requests for same account, separates accounts',async()=>{
  const cache=fresh();let count=0
  const fetchPage=async()=>{count++;return page}
  await Promise.all([cache.load({scope:a,fetchPage}),cache.load({scope:a,fetchPage})])
  assert.equal(count,1)
  await cache.load({scope:a,fetchPage});assert.equal(count,1)
  await cache.load({scope:b,fetchPage});assert.equal(count,2)
})
test('refreshes at 30 minutes; removes expired entries even on cache hit',async()=>{
  let time=end-1000,count=0;const cache=createPurchasedPdfCache({now:()=>time,storage:()=>null})
  const fetchPage=async()=>{count++;return page}
  assert.equal((await cache.load({scope:a,fetchPage})).downloads.length,1)
  time=end;assert.equal((await cache.load({scope:a,fetchPage})).downloads.length,0);assert.equal(count,1)
  time+=PURCHASED_PDF_CACHE_MS;await cache.load({scope:a,fetchPage});assert.equal(count,2)
})
test('invalidated in-flight request cannot repopulate cache',async()=>{
  const cache=fresh();let resolve
  const pending=cache.load({scope:a,fetchPage:()=>new Promise(r=>{resolve=r})})
  await Promise.resolve();cache.invalidate(a);resolve(page)
  await assert.rejects(pending,{name:'AbortError'})
  let count=0;await cache.load({scope:a,fetchPage:async()=>{count++;return page}});assert.equal(count,1)
})
test('failed and malformed responses are not cached',async()=>{
  const cache=fresh();let count=0
  await assert.rejects(cache.load({scope:a,fetchPage:async()=>{throw new Error('network')}}),/network/)
  await assert.rejects(cache.load({scope:a,fetchPage:async()=>({ok:true,downloads:[]})}),/Invalid/)
  await cache.load({scope:a,fetchPage:async()=>{count++;return page}});assert.equal(count,1)
})
