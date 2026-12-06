import test from 'node:test'
import assert from 'node:assert/strict'
import { sellerWalletTarget,sellerWalletPaymentTarget,sellerWalletBack } from '../utils/sellerWalletNavigation.js'
const reader='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
const other='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'
const state={sellerWalletReturn:{version:1,readerId:reader}}
test('disabled by default',()=>{assert.equal(sellerWalletTarget('transfer',reader),null);assert.equal(sellerWalletBack('withdraw',state,reader),null);assert.equal(sellerWalletPaymentTarget(state,reader),null)})
test('transfer goes to canonical shared wallet',()=>assert.deepEqual(sellerWalletTarget('transfer',reader,true),{path:'/me/referral/transfer',state}))
test('withdraw goes to canonical shared wallet',()=>assert.deepEqual(sellerWalletTarget('withdraw',reader,true),{path:'/me/referral/withdraw',state}))
test('reject unsupported action and invalid account',()=>{for(const action of ['payment','https://evil.test','overview',null])assert.equal(sellerWalletTarget(action,reader,true),null);for(const id of [null,'',undefined,'reader',{}])assert.equal(sellerWalletTarget('withdraw',id,true),null)})
test('transfer and withdraw back to Seller finance',()=>{for(const page of ['transfer','withdraw'])assert.deepEqual(sellerWalletBack(page,state,reader,true),{path:'/seller/manage/finance'})})
test('QR detour preserves validated context',()=>{const qr=sellerWalletPaymentTarget(state,reader,true);assert.deepEqual(qr,{path:'/me/referral/payment',state});const back=sellerWalletBack('payment',qr.state,reader,true);assert.deepEqual(back,{path:'/me/referral/withdraw',state});assert.deepEqual(sellerWalletBack('withdraw',back.state,reader,true),{path:'/seller/manage/finance'})})
test('normal referral visit unchanged',()=>{assert.equal(sellerWalletBack('withdraw',null,reader,true),null);assert.equal(sellerWalletPaymentTarget({},reader,true),null);assert.equal(sellerWalletBack('overview',state,reader,true),null)})
test('account switch cannot reuse old seller context',()=>{assert.equal(sellerWalletBack('withdraw',state,other,true),null);assert.equal(sellerWalletPaymentTarget(state,other,true),null)})
test('unknown version rejected',()=>assert.equal(sellerWalletBack('transfer',{sellerWalletReturn:{version:2,readerId:reader}},reader,true),null))
test('never copy arbitrary URLs or payment data',()=>{const dirty={...state,returnTo:'https://evil.test',sellerWalletReturn:{...state.sellerWalletReturn,url:'//evil.test',amount:100}};assert.deepEqual(sellerWalletPaymentTarget(dirty,reader,true),{path:'/me/referral/payment',state});assert.deepEqual(sellerWalletBack('withdraw',dirty,reader,true),{path:'/seller/manage/finance'})})
test('normalize UUID case and return only new safe context',()=>assert.deepEqual(sellerWalletTarget('transfer',reader.toUpperCase(),true),{path:'/me/referral/transfer',state}))
