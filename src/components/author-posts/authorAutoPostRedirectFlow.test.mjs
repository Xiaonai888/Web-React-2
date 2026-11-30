import test from 'node:test'
import assert from 'node:assert/strict'
import { AUTO_POST_PENDING_KEY, connectionPolicy, validateAuthorizationUrl } from './authorAutoPostConnectionPolicy.js'
import { beginRedirectConnection, finishRedirectConnection, hasRedirectConnection } from './authorAutoPostRedirectFlow.js'

const origin = 'https://shadow.example'
const state = 'a'.repeat(43)
const urlFor = (platform='facebook', base='https://www.facebook.com/v24.0/dialog/oauth') => `${base}?${new URLSearchParams({state,redirect_uri:`${origin}/author/auto-post/${platform}/callback`})}`
const fixture = (platform='facebook') => {
  const map = new Map(), calls = []
  const storage = { getItem:k=>map.get(k)??null, setItem:(k,v)=>map.set(k,v), removeItem:k=>map.delete(k) }
  const selection = {selectionId:'selection-1',pages:[{externalId:'123',displayName:'Page',token:'not exposed'}],accounts:[{externalId:'456',displayName:'IG'}]}
  const result = {selection}
  const bases={facebook:'https://www.facebook.com/v24.0/dialog/oauth',instagram:'https://www.facebook.com/v24.0/dialog/oauth',threads:'https://threads.net/oauth/authorize',tiktok:'https://www.tiktok.com/v2/auth/authorize/'}
  const api={startFacebook:async()=>({authorizationUrl:urlFor()}),startPlatform:async p=>({authorizationUrl:urlFor(p,bases[p])}),completeFacebook:async v=>{calls.push(v);return result},completePlatform:async(p,v)=>{calls.push([p,v]);return result}}
  const location={origin,assign:u=>calls.push(u)}
  return {storage,calls,api,location,getToken:()=> 'session-token',now:()=>1000,platform}
}
const query=`?state=${state}&code=valid-code`

test('native app option is not invented for web OAuth providers',()=>{for(const p of ['facebook','instagram','tiktok','threads'])assert.deepEqual(connectionPolicy(p).methods,['web']);assert.deepEqual(connectionPolicy('telegram').methods,['web','app']);assert.throws(()=>connectionPolicy('other'))})
test('rejects invalid provider origins, redirects, and duplicate state',()=>{assert.throws(()=>validateAuthorizationUrl('facebook',urlFor('facebook','https://evil.example/oauth'),origin));assert.throws(()=>validateAuthorizationUrl('facebook',urlFor().replace(encodeURIComponent(origin),encodeURIComponent('https://evil.example')),origin));assert.throws(()=>validateAuthorizationUrl('facebook',urlFor()+'&state='+state,origin))})
for(const p of ['facebook','instagram','threads','tiktok'])test(`${p} redirect completes once without opener`,async()=>{const f=fixture(p);await beginRedirectConnection(p,f);assert.equal(hasRedirectConnection(p,f.storage,1000),true);assert.equal(JSON.parse(f.storage.getItem(AUTO_POST_PENDING_KEY)).platform,p);assert.ok(!f.storage.getItem(AUTO_POST_PENDING_KEY).includes('session-token'));const result=await finishRedirectConnection(p,query,f);assert.equal(result.platform,p);assert.equal(f.storage.getItem(AUTO_POST_PENDING_KEY),null);if(p==='facebook'||p==='instagram')assert.deepEqual(result.selection.pages.map(Object.keys),[['externalId','displayName']]);else assert.equal(result.selection,null);await assert.rejects(()=>finishRedirectConnection(p,query,f));assert.equal(f.calls.length,2)})
test('state mismatch does not exchange code',async()=>{const f=fixture();await beginRedirectConnection('facebook',f);await assert.rejects(()=>finishRedirectConnection('facebook','?state='+('b'.repeat(43))+'&code=valid',f));assert.equal(f.calls.length,1)})
test('expired request does not exchange code',async()=>{const f=fixture();await beginRedirectConnection('facebook',f);await assert.rejects(()=>finishRedirectConnection('facebook',query,{...f,now:()=>1000+540000}));assert.equal(f.calls.length,1)})
test('cancel clears pending request without code exchange',async()=>{const f=fixture();await beginRedirectConnection('facebook',f);await assert.rejects(()=>finishRedirectConnection('facebook',`?state=${state}&error=access_denied`,f));assert.equal(f.storage.getItem(AUTO_POST_PENDING_KEY),null);assert.equal(f.calls.length,1)})
test('failed storage does not redirect',async()=>{const f=fixture();f.storage.setItem=()=>{throw new Error('blocked')};await assert.rejects(()=>beginRedirectConnection('facebook',f));assert.equal(f.calls.length,0)})
test('changed account cannot initiate redirect',async()=>{const f=fixture();let n=0;await assert.rejects(()=>beginRedirectConnection('facebook',{...f,getToken:()=>++n===1?'first':'second'}));assert.equal(f.calls.length,0)})
