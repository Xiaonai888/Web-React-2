import test from 'node:test'
import assert from 'node:assert/strict'
import {createSellerRuntimeRequest} from '../services/sellerRuntimeRequest.js'
const id='aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee'
const setup=({ready=true,token='reader-token',reply={ok:true,data:{store:null}}}={})=>{
 let current=token,calls=[]
 const request=createSellerRuntimeRequest({ready,baseUrl:'https://example.test',token,getToken:()=>current,fetcher:async(url,init)=>{calls.push({url,init});return {ok:reply.ok,json:async()=>reply}}})
 return {request,calls,change:()=>{current='another'}}
}
test('disabled is zero traffic',async()=>{const s=setup({ready:false});await assert.rejects(s.request({path:'/api/seller/me'}),/SELLER_NOT_READY/);assert.equal(s.calls.length,0)})
test('uses existing origin and bearer with no-store',async()=>{const s=setup();assert.deepEqual(await s.request({path:'/api/seller/me'}),{ok:true,data:{store:null}});assert.equal(s.calls[0].init.headers.Authorization,'Bearer reader-token');assert.equal(s.calls[0].init.cache,'no-store');assert.equal(s.calls[0].init.redirect,'error')})
test('guest public read',async()=>{const s=setup({token:''});await s.request({path:'/api/seller/stores/my-shop',auth:'optional'});assert.equal(s.calls[0].init.headers.Authorization,undefined)})
test('guest owner route fails closed',async()=>{const s=setup({token:''});await assert.rejects(s.request({path:'/api/seller/me'}),/SELLER_UNAUTHORIZED/);assert.equal(s.calls.length,0)})
test('optional auth cannot bypass owner route',async()=>{const s=setup();await assert.rejects(s.request({path:'/api/seller/me',auth:'optional'}),/SELLER_INVALID_REQUEST/)})
test('reject traversal and unknown routes',async()=>{const s=setup();for(const path of ['/api/seller/../admin','/api/seller/me/../../users','/api/seller/me%2f','/api/seller/payments','https://other.test/api/seller/me'])await assert.rejects(s.request({path}),/SELLER_INVALID_REQUEST/);assert.equal(s.calls.length,0)})
test('reject unsupported methods',async()=>{const s=setup();await assert.rejects(s.request({path:'/api/seller/me',method:'POST'}),/SELLER_INVALID_REQUEST/)})
test('owner writes JSON only',async()=>{const s=setup();const body={name:'Test'};await s.request({path:`/api/seller/me/store/${id}`,method:'PUT',body});assert.equal(s.calls[0].init.body,JSON.stringify(body));assert.equal(s.calls[0].init.headers['Content-Type'],'application/json')})
test('reject stale account before request',async()=>{const s=setup();s.change();await assert.rejects(s.request({path:'/api/seller/me'}),/SELLER_SESSION_CHANGED/);assert.equal(s.calls.length,0)})
test('reject stale account after response',async()=>{let token='a';const request=createSellerRuntimeRequest({ready:true,baseUrl:'https://example.test',token,getToken:()=>token,fetcher:async()=>({ok:true,json:async()=>{token='b';return {ok:true,data:{}}}})});await assert.rejects(request({path:'/api/seller/me'}),/SELLER_SESSION_CHANGED/)})
test('guest click only approved path',async()=>{const s=setup({token:''});await s.request({path:'/api/seller/tracking/click',method:'POST',auth:'optional',body:{slug:'shop',storyId:id}});assert.equal(s.calls[0].init.credentials,'include')})
test('aborted requests do not fetch',async()=>{const s=setup();const c=new AbortController();c.abort();await assert.rejects(s.request({path:'/api/seller/me',signal:c.signal}),/SELLER_REQUEST_CANCELED/);assert.equal(s.calls.length,0)})
test('server error exposed only as seller code',async()=>{const s=setup({reply:{ok:false,code:'SELLER_DISABLED',message:'internal DB detail'}});assert.deepEqual(await s.request({path:'/api/seller/me'}),{ok:false,code:'SELLER_DISABLED'})})
