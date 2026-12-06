import test from 'node:test'
import assert from 'node:assert/strict'
import { buildSellerOnboardingState, sellerOnboardingDestination } from '../utils/sellerOnboardingReturn.js'
import { sellerReaderAuthState } from '../utils/sellerReaderNavigation.js'
import { sellerReturnState, sellerStoreViewState, sellerReaderPath } from '../utils/sellerNavigation.js'
const story = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
const ep = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'
const reader = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc'
const other = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd'
const path = sellerReaderPath(story, ep)
const ctx = {...sellerReturnState('my-store',story),...sellerStoreViewState('my-store',{category:'pdf',page:2,scrollY:400})}
const auth = sellerReaderAuthState(path,ctx)
const state = buildSellerOnboardingState(auth,reader)
const destination = {path,state:ctx}
test('register to Mine preserves safe return',()=>assert.deepEqual(state,{sellerOnboardingReturn:{version:1,readerId:reader,...auth}}))
test('finish onboarding returns exact episode',()=>assert.deepEqual(sellerOnboardingDestination(state,reader),destination))
test('explicit continue returns exact episode',()=>assert.deepEqual(sellerOnboardingDestination(state,reader,'continue'),destination))
test('skip returns exact episode',()=>assert.deepEqual(sellerOnboardingDestination(state,reader,'skip'),destination))
test('settings remains existing flow',()=>assert.equal(sellerOnboardingDestination(state,reader,'settings'),null))
test('ordinary registration stays Mine',()=>assert.equal(buildSellerOnboardingState(null,reader),null))
test('ordinary Mine onboarding stays Mine',()=>assert.equal(sellerOnboardingDestination(null,reader),null))
test('different account cannot resume',()=>assert.equal(sellerOnboardingDestination(state,other),null))
test('missing or invalid account cannot resume',()=>{for(const id of [null,undefined,'','invalid'])assert.equal(sellerOnboardingDestination(state,id),null)})
test('external URL rejected',()=>assert.equal(buildSellerOnboardingState({...auth,returnTo:'https://evil.test'},reader),null))
test('tampered target rejected',()=>assert.equal(sellerOnboardingDestination({sellerOnboardingReturn:{...state.sellerOnboardingReturn,returnTo:sellerReaderPath(other,ep)}},reader),null))
test('invalid version rejected',()=>assert.equal(sellerOnboardingDestination({sellerOnboardingReturn:{...state.sellerOnboardingReturn,version:2}},reader),null))
test('no private or extraneous metadata forwarded',()=>assert.deepEqual(sellerOnboardingDestination(buildSellerOnboardingState({...auth,token:'x',returnState:{...ctx,token:'x',buyer:other}},reader),reader),destination))
