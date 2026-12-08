import test from 'node:test'
import assert from 'node:assert/strict'
import { inspectUploadBody, isSignedR2Put, installWebUploadMonitor, getWebUploadSnapshot } from '../utils/webUploadMonitor.js'
const signed = `https://account.r2.cloudflarestorage.com/bucket/key?X-Amz-Signature=${'a'.repeat(64)}`
const api = 'https://shadow-backend-kucw.onrender.com/api/media-direct/user/init'
const file = new Blob(['file'], { type: 'image/webp' })
const form = new FormData(); form.append('file', file, 'test.webp')
const meta = new FormData(); meta.append('image_url', 'https://example.com/image.webp')
function fixture() {
  const calls = []
  class Xhr extends EventTarget {
    open(method,url) { this.url = String(url); this.method = method }
    setRequestHeader() {}
    send(body) { calls.push({ xhr: true, body }); if (this.failSend) throw Error('send failed'); if (!this.defer) this.complete() }
    complete() { this.responseURL = this.target || this.url; this.status = this.testStatus ?? 200; this.dispatchEvent(new Event('loadend')) }
  }
  const realm = { Blob, FormData, ArrayBuffer, ReadableStream, Request, Headers, XMLHttpRequest: Xhr, location: { href: 'https://web.example/' }, fetch: async (input,init) => { calls.push({ input,init }); if (init?.signal?.aborted) throw Error('aborted'); return { ok: !String(input).includes('/failed?') } } }
  installWebUploadMonitor(realm)
  return { realm, calls, snap: () => getWebUploadSnapshot(realm) }
}
test('binary vs metadata types', () => {
  for (const body of [null,undefined,'{}',meta,new URLSearchParams('a=b')]) assert.equal(inspectUploadBody(body),null)
  assert.deepEqual(inspectUploadBody(file),{kind:'binary',bytes:4})
  assert.deepEqual(inspectUploadBody(form),{kind:'multipart',bytes:4})
  assert.deepEqual(inspectUploadBody(new Uint8Array(7)),{kind:'binary',bytes:7})
  assert.deepEqual(inspectUploadBody(new ArrayBuffer(8)),{kind:'binary',bytes:8})
  assert.equal(inspectUploadBody(new ReadableStream()).kind,'opaque')
})
test('signed R2 host and method', () => {
  assert.equal(isSignedR2Put(signed,'PUT'),true)
  for (const url of [api,signed.replace('https:','http:'),signed.replace('.com/','.com.evil/'),signed.replace('.com/','.com:8443/'),signed.replace('account.','a.b.'),signed.replace('https://','https://user@'),signed+'#hash',signed.split('?')[0],signed+'&X-Amz-Signature=abc']) assert.equal(isSignedR2Put(url,'PUT'),false,url)
  assert.equal(isSignedR2Put(signed,'POST'),false)
})
test('install once and no changes to JSON, URL-only multipart or GET',async()=>{
  const {realm,calls,snap}=fixture(); const installed=realm.fetch; assert.equal(installWebUploadMonitor(realm),true); assert.equal(realm.fetch,installed)
  for(const [url,init] of [[api,{method:'POST',body:'{}'}],[api,{method:'POST',body:meta}],[api,undefined],['https://cdn.example/file',undefined]]) { await realm.fetch(url,init); assert.equal(calls.at(-1).init,init) }
  assert.equal(snap().attempted,0); assert.equal(snap().xhrGuard,true)
})
test('file forms and raw binary blocked before network',async()=>{
  const {realm,calls,snap}=fixture()
  for(const body of [form,file,new Uint8Array(3),new ArrayBuffer(4),new ReadableStream()]) await assert.rejects(realm.fetch(api,{method:'POST',body}),{code:'WEB_UPLOAD_DESTINATION_BLOCKED'})
  assert.equal(calls.length,0); assert.equal(snap().blocked,5); assert.equal(snap().blockedBytes,15)
})
test('opaque Request and header override',async()=>{
  const {realm,calls}=fixture(); const opaque=new Request(api,{method:'POST',body:form})
  await assert.rejects(realm.fetch(opaque),{code:'WEB_UPLOAD_DESTINATION_BLOCKED'})
  await assert.rejects(realm.fetch(new Request(api,{method:'POST',body:file}),{body:null}),{code:'WEB_UPLOAD_DESTINATION_BLOCKED'})
  const json=new Request(api,{method:'POST',body:'{}',headers:{'Content-Type':'application/json'}})
  await realm.fetch(json); assert.equal(calls.length,1)
})
test('R2 PUT preserves progress caller and enforces fetch credential/redirect policy',async()=>{
  const {realm,calls,snap}=fixture(); const headers={'Content-Type':'image/webp'}; await realm.fetch(signed,{method:'PUT',body:file,headers,credentials:'include',redirect:'follow'})
  const init=calls[0].init; assert.equal(init.body,file); assert.equal(init.headers,headers); assert.equal(init.credentials,'omit'); assert.equal(init.redirect,'error'); assert.equal(init.referrerPolicy,'no-referrer'); assert.equal(snap().succeeded,1); assert.equal(snap().acceptedBytes,4)
  await assert.rejects(realm.fetch(signed,{method:'PUT',body:file,headers:{Authorization:'Bearer token'}}),{code:'WEB_UPLOAD_DESTINATION_BLOCKED'})
})
test('fetch failure and abort settle exactly once',async()=>{
  const {realm,snap}=fixture(); await realm.fetch(signed.replace('/key?','/failed?'),{method:'PUT',body:file}); const a=new AbortController();a.abort();await assert.rejects(realm.fetch(signed,{method:'PUT',body:file,signal:a.signal}));assert.equal(snap().failed,2);assert.equal(snap().active,0)
})
test('XHR direct and metadata accepted; file to Render blocked',()=>{
  const {realm,calls,snap}=fixture();const x=new realm.XMLHttpRequest();x.open('PUT',signed);x.send(file);x.open('POST',api);x.send(meta);assert.throws(()=>x.send(file),{code:'WEB_UPLOAD_DESTINATION_BLOCKED'});assert.equal(calls.length,2);assert.equal(snap().succeeded,1);assert.equal(snap().blocked,1)
})
test('XHR auth and withCredentials blocked; open resets header state',()=>{
  const {realm,snap}=fixture();const x=new realm.XMLHttpRequest();x.open('PUT',signed);x.setRequestHeader('Authorization','Bearer x');assert.throws(()=>x.send(file),{code:'WEB_UPLOAD_DESTINATION_BLOCKED'});x.open('PUT',signed);x.withCredentials=true;assert.throws(()=>x.send(file),{code:'WEB_UPLOAD_DESTINATION_BLOCKED'});x.withCredentials=false;x.send(file);assert.equal(snap().succeeded,1);assert.equal(snap().blocked,2)
})
test('XHR HTTP, cross-origin redirect, throw and reuse counted',()=>{
  const {realm,snap}=fixture();const x=new realm.XMLHttpRequest();x.open('PUT',signed);x.testStatus=500;x.send(file);x.open('PUT',signed);x.testStatus=200;x.target=api;x.send(file);x.open('PUT',signed);x.failSend=true;assert.throws(()=>x.send(file));x.failSend=false;x.target=null;x.defer=true;x.open('PUT',signed);x.send(file);assert.equal(snap().active,1);x.open('GET',api);assert.equal(snap().active,0);assert.equal(snap().failed,4)
})
test('counters only; no URL or token; accounting invariant',async()=>{
  const {realm,snap}=fixture();await realm.fetch(signed,{method:'PUT',body:file});assert.equal(snap().attempted,snap().active+snap().failed+snap().succeeded);assert.equal(JSON.stringify(snap()).includes('https://'),false);assert.ok(Object.isFrozen(snap()))
})

test('Private character upload accepts signed path and required headers', async () => {
  const { realm, calls, snap } = fixture()

  const url = `https://account.r2.cloudflarestorage.com/shadow-character-private-media/test.webp?X-Amz-Signature=${'a'.repeat(64)}`

  await realm.fetch(url, {
    method: 'PUT',
    body: file,
    headers: {
      'Content-Type': 'image/webp',
      'Cache-Control': 'private, no-store'
    }
  })

  assert.equal(snap().succeeded, 1)
  assert.equal(snap().blocked, 0)
  assert.equal(calls.length, 1)
  assert.equal(calls[0].init.credentials, 'omit')
})

test('Blocked upload does not expose storage provider', async () => {
  const { realm } = fixture()

  await assert.rejects(
    realm.fetch(api, {
      method: 'POST',
      body: file
    }),
    error => {
      assert.equal(error.code, 'WEB_UPLOAD_DESTINATION_BLOCKED')
      assert.equal(
        error.message,
        'Unable to upload file. Please try again.'
      )
      return true
    }
  )
})
