import test from 'node:test'
import assert from 'node:assert/strict'
import { fetchPurchasedPdfDownload } from '../utils/privatePdfDirectDownload.js'
const endpoint='https://api.example.test/api/author-store/downloads/1/pdf?mode=download'
const grant={ok:true,delivery:'r2_worker',download_url:'https://files.example.test/pdf',download_token:'abc.def',pdf_version:2,expires_at:'2026-12-15T12:00:00Z'}
const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{'Content-Type':'application/json'}})
const pdf=(version=2)=>new Response('%PDF-1.7',{headers:{'Content-Type':'application/pdf','X-Shadow-Pdf-Version':String(version)}})
function fixture(responses, extra={}){const calls=[];return {calls,run:()=>fetchPurchasedPdfDownload(endpoint,{token:'reader-secret',fetchImpl:async(url,opts)=>{calls.push({url,opts});const r=responses.shift();if(r instanceof Error)throw r;return r},...extra})}}
test('direct flow sends no reader token to Worker and returns file version',async()=>{const f=fixture([json(grant),pdf()]);const r=await f.run();assert.equal(await r.text(),'%PDF-1.7');assert.equal(f.calls.length,2);assert.equal(new URL(f.calls[0].url).searchParams.get('delivery'),'direct');assert.equal(f.calls[0].opts.headers.Authorization,'Bearer reader-secret');assert.equal(f.calls[1].opts.body,grant.download_token);assert.equal(f.calls[1].opts.headers.Authorization,undefined);assert.equal(f.calls[1].opts.credentials,'omit');assert.equal(f.calls[1].opts.redirect,'error')})
test('disabled flag returns legacy PDF without another request',async()=>{const f=fixture([pdf()]);assert.equal(await (await f.run()).text(),'%PDF-1.7');assert.equal(f.calls.length,1)})
test('expired purchase preserves HTTP 410',async()=>{const f=fixture([json({ok:false},410)]);assert.equal((await f.run()).status,410);assert.equal(f.calls.length,1)})
test('invalid grant URL rejected before sending token',async()=>{const f=fixture([json({...grant,download_url:'http://files.example.test/pdf'})]);await assert.rejects(f.run(),/Invalid PDF/);assert.equal(f.calls.length,1)})
test('invalid grant shape rejected',async()=>{const f=fixture([json({...grant,download_token:'invalid'})]);await assert.rejects(f.run(),/Invalid PDF/);assert.equal(f.calls.length,1)})
test('Worker network failure does not retry via Render',async()=>{const f=fixture([json(grant),Error('network')]);await assert.rejects(f.run(),/network/);assert.equal(f.calls.length,2)})
test('Worker rejection is returned without fallback',async()=>{const f=fixture([json(grant),new Response('Denied',{status:403})]);assert.equal((await f.run()).status,403);assert.equal(f.calls.length,2)})
test('mismatched version rejected',async()=>{const f=fixture([json(grant),pdf(3)]);await assert.rejects(f.run(),/version/);assert.equal(f.calls.length,2)})
test('non-PDF worker response rejected',async()=>{const f=fixture([json(grant),json({ok:true})]);await assert.rejects(f.run(),/version or file/);assert.equal(f.calls.length,2)})
test('account change prevents Worker request',async()=>{let n=0;const f=fixture([json(grant)],{isCurrent:()=>++n<2});await assert.rejects(f.run(),/session changed/);assert.equal(f.calls.length,1)})
test('aborted operation does not fetch',async()=>{const c=new AbortController();c.abort();const f=fixture([],{signal:c.signal});await assert.rejects(f.run(),{name:'AbortError'});assert.equal(f.calls.length,0)})
test('read-only mode cannot use helper',async()=>{await assert.rejects(fetchPurchasedPdfDownload(endpoint.replace('download','read').replace('mode=download','mode=read'),{token:'x'}),/Invalid PDF download mode/)})
