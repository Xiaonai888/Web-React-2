import test from 'node:test'
import assert from 'node:assert/strict'
import {readWelcomeGift,giftForScope,readerGiftScope} from '../src/utils/referralWelcomeGiftEvent.js'
import {claimReferralWelcomeGift} from '../src/services/referralWelcomeGiftClaim.js'
const userId='aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',mailId='bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',scope='reader:session:device:jwt'
const gift={mailId,coins:20000,vouchers:100,claimed:false}
const result={ok:true,already_claimed:false,coins:20000,vouchers:100,mail:{id:mailId,user_id:userId,reference_id:'referral_welcome_gift_v1',claimed_at:'2026-12-15T00:00:00Z'},wallet:{user_id:userId}}
const args={baseUrl:'https://example.invalid',token:'token',userId,mailId,isCurrent:()=>true}
test('valid bind response opens gift; legacy, claimed and altered amounts do not',()=>{
 assert.deepEqual(readWelcomeGift({everBound:true,welcomeGift:gift}),{mailId,coins:20000,vouchers:100})
 for(const bad of [{everBound:true},{everBound:false,welcomeGift:gift},{everBound:true,welcomeGift:{...gift,claimed:true}},{everBound:true,welcomeGift:{...gift,coins:1}}])assert.equal(readWelcomeGift(bad),null)
})
test('session scope isolation',()=>{
 assert.equal(readerGiftScope({userId:'reader',sessionId:'session',deviceId:'device',jwtId:'jwt'}),scope)
 assert.equal(readerGiftScope({userId}), '')
 assert.equal(giftForScope({...gift,userScope:'different'},scope),null)
 assert.equal(giftForScope({...gift,userScope:scope},scope).mailId,mailId)
})
test('one authenticated PATCH; no client amounts',async()=>{
 let n=0; const data=await claimReferralWelcomeGift({...args,fetcher:async(url,init)=>{n++;assert.equal(url,`https://example.invalid/api/mails/${mailId}/claim`);assert.equal(init.method,'PATCH');assert.equal(init.headers.Authorization,'Bearer token');assert.equal(init.body,undefined);return {ok:true,json:async()=>result}}})
 assert.equal(n,1);assert.equal(data.coins,20000)
})
test('rejects wrong account, partial grant and old response',async()=>{
 for(const bad of [{...result,coins:0},{...result,mail:{...result.mail,user_id:mailId}},{ok:true,mail:result.mail}])await assert.rejects(claimReferralWelcomeGift({...args,fetcher:async()=>({ok:true,json:async()=>bad})}),/INVALID_RESPONSE/)
})
test('changed session never sends or accepts result',async()=>{
 let n=0;await assert.rejects(claimReferralWelcomeGift({...args,isCurrent:()=>false,fetcher:async()=>{n++}}),/SESSION_CHANGED/);assert.equal(n,0)
 let active=true;await assert.rejects(claimReferralWelcomeGift({...args,isCurrent:()=>active,fetcher:async()=>{active=false;return {ok:true,json:async()=>result}}}),/SESSION_CHANGED/)
})
test('replay accepted, server failure never retried',async()=>{
 let n=0;const data=await claimReferralWelcomeGift({...args,fetcher:async()=>({ok:true,json:async()=>({...result,already_claimed:true})})});assert.equal(data.already_claimed,true)
 await assert.rejects(claimReferralWelcomeGift({...args,fetcher:async()=>{n++;return {ok:false,json:async()=>({ok:false})}}}),/CLAIM_FAILED/);assert.equal(n,1)
})
