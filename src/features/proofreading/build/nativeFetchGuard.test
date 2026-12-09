import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeFetchGuard} from './verifyDictionaryBuild.mjs';
const url='data:application/wasm;base64,AGFzbQEAAAA=';
test('embedded WASM is instantiated locally without calling network fetch',async()=>{
  const guard=createNativeFetchGuard();guard.allowHarper({url});
  const response=await guard.fetch(url);
  assert.equal(response.headers.get('content-type'),'application/wasm');
  const {instance}=await WebAssembly.instantiateStreaming(response);
  assert(instance instanceof WebAssembly.Instance);
  assert.deepEqual(guard.report(),{networkAttempts:0,localWasmLoads:1});
});
test('deny arbitrary URLs, data URLs and non-GET requests even during initialization',async()=>{
  const guard=createNativeFetchGuard();guard.allowHarper({url});
  for(const input of ['https://example.invalid/harper.wasm','http://localhost/a.wasm','file:///tmp/harper.wasm','data:text/plain,hello',url+'A'])await assert.rejects(guard.fetch(input),/Network forbidden/);
  await assert.rejects(guard.fetch(url,{method:'POST'}),/Network forbidden/);
  assert.deepEqual(guard.report(),{networkAttempts:6,localWasmLoads:0});
});
test('deny all fetches before initialization and after sealing',async()=>{
  const guard=createNativeFetchGuard();await assert.rejects(guard.fetch(url),/Network forbidden/);
  guard.allowHarper({url});await guard.fetch(new URL(url));guard.seal();await assert.rejects(guard.fetch(url),/Network forbidden/);
  assert.deepEqual(guard.report(),{networkAttempts:2,localWasmLoads:1});
});
test('reject remote binary module configuration and malformed WASM bytes',async()=>{
  const guard=createNativeFetchGuard();assert.throws(()=>guard.allowHarper({url:'https://example.invalid/wasm'}),/not a bundled/);
  const bad='data:application/wasm;base64,AAAA';guard.allowHarper({url:bad});await assert.rejects(guard.fetch(bad),/Invalid bundled/);
});
