import test from 'node:test'
import assert from 'node:assert/strict'
import { resolveSellerWebFlags } from '../utils/sellerReleaseConfig.js'
const all = {
  VITE_SHADOW_SELLER_RUNTIME_READY:'true', VITE_SHADOW_SELLER_TRACKING_READY:'true',
  VITE_SHADOW_SELLER_WALLET_READY:'true', VITE_SHADOW_REFERRAL_READ_READY:'true',
  VITE_SHADOW_REFERRAL_WRITE_READY:'true', VITE_SHADOW_REFERRAL_QR_READY:'true',
  VITE_SHADOW_REFERRAL_WITHDRAWAL_READY:'true', VITE_SHADOW_SELLER_AVATAR_READY:'true',
}
test('default disabled',()=>assert.deepEqual(resolveSellerWebFlags(),{ready:false,trackingReady:false,walletReady:false,avatarReady:false}))
test('all explicit flags',()=>assert.deepEqual(resolveSellerWebFlags(all),{ready:true,trackingReady:true,walletReady:true,avatarReady:true}))
test('master gate required for every operation',()=>assert.deepEqual(resolveSellerWebFlags({...all,VITE_SHADOW_SELLER_RUNTIME_READY:'false'}),{ready:false,trackingReady:false,walletReady:false,avatarReady:false}))
test('only exact string true',()=>{for(const value of [true,1,'TRUE','1',' true',undefined])assert.equal(resolveSellerWebFlags({...all,VITE_SHADOW_SELLER_RUNTIME_READY:value}).ready,false)})
test('tracking independently gated',()=>assert.deepEqual(resolveSellerWebFlags({...all,VITE_SHADOW_SELLER_TRACKING_READY:'false'}),{ready:true,trackingReady:false,walletReady:true,avatarReady:true}))
test('every referral and seller wallet prerequisite required',()=>{for(const key of Object.keys(all).filter(k=>k.includes('REFERRAL')||k.includes('WALLET')))assert.equal(resolveSellerWebFlags({...all,[key]:'false'}).walletReady,false,key)})
test('config read-only, no mutation',()=>{const env=Object.freeze({...all});assert.equal(Object.isFrozen(resolveSellerWebFlags(env)),true);assert.deepEqual(env,all)})
test('avatar flag independent and defaults off',()=>{const {VITE_SHADOW_SELLER_AVATAR_READY,...rest}=all;assert.equal(resolveSellerWebFlags(rest).avatarReady,false);assert.equal(resolveSellerWebFlags(rest).walletReady,true)})
test('avatar flag only exact true',()=>{for(const value of [true,1,'TRUE','1',' true',undefined])assert.equal(resolveSellerWebFlags({...all,VITE_SHADOW_SELLER_AVATAR_READY:value}).avatarReady,false)})
test('avatar flag cannot enable seller runtime by itself',()=>assert.equal(resolveSellerWebFlags({VITE_SHADOW_SELLER_AVATAR_READY:'true'}).avatarReady,false))
