import test from 'node:test'
import assert from 'node:assert/strict'
import {sellerPdfPurchasePath,sellerPdfPurchaseTarget} from '../utils/sellerPdfPurchaseNavigation.js'
import {sellerStoreViewState} from '../utils/sellerNavigation.js'
const story='00000000-0000-4000-8000-000000000001',product='00000000-0000-4000-8000-000000000002'
const pdf={productId:product,authorPageUsername:'dark_moon',priceUsd:'3.00'}
const expected=`/author/page/dark_moon/store/product/${product}`
test('purchase uses existing Author Store product page, not owned PDF reader',()=>assert.equal(sellerPdfPurchasePath(pdf),expected))
test('missing or malformed product ID hides purchase',()=>{for(const productId of [undefined,null,'../x','abc'])assert.equal(sellerPdfPurchasePath({...pdf,productId}),null)})
test('missing or unsafe author page slug hides purchase',()=>{for(const authorPageUsername of [undefined,null,'','..','/admin','a/b','a%2fb','@author','https://evil.example','A B','A','a?b','a#x'])assert.equal(sellerPdfPurchasePath({...pdf,authorPageUsername}),null)})
test('target preserves canonical return and store scroll',()=>{const v=sellerStoreViewState('moonbooks',{page:2,scrollY:400,category:'pdf'});const r=sellerPdfPurchaseTarget(pdf,'moonbooks',story,v);assert.equal(r.path,expected);assert.equal(r.state.from,`/seller/store/moonbooks/book/${story}`);assert.deepEqual(r.state.sellerStoreView,v.sellerStoreView);assert.equal(r.state.sellerReturn.storyId,story);assert.deepEqual(r.state.sellerPdfReturn,{version:1,productId:product,authorPageUsername:'dark_moon'})})
test('invalid story or seller identifier cannot become a return target',()=>{assert.equal(sellerPdfPurchaseTarget(pdf,'../admin',story),null);assert.equal(sellerPdfPurchaseTarget(pdf,'moonbooks','bad'),null)})
test('unrelated route state, prices and identity never copied',()=>{const r=sellerPdfPurchaseTarget({...pdf,priceUsd:'0.01',ownerUserId:'fake'},'moonbooks',story,{returnTo:'https://evil.example',token:'secret',sellerStoreView:{version:1,slug:'otherstore',scrollY:999}});assert.equal(r.state.token,undefined);assert.equal(r.state.returnTo,undefined);assert.equal(r.state.priceUsd,undefined);assert.equal(r.state.ownerUserId,undefined);assert.equal(r.state.sellerStoreView.scrollY,0)})
