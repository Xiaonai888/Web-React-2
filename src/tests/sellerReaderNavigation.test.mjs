import test from 'node:test'
import assert from 'node:assert/strict'
import {sellerReaderContext,sellerReaderBack,sellerReaderAuthState,readSellerReaderAuthState} from '../utils/sellerReaderNavigation.js'
import {sellerReturnState,sellerStoreViewState,sellerReaderPath,sellerBookPath} from '../utils/sellerNavigation.js'
const id='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',other='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',ep='cccccccc-cccc-4ccc-8ccc-cccccccccccc'
const slug='my-store',path=sellerReaderPath(id,ep)
const original={...sellerReturnState(slug,id),...sellerStoreViewState(slug,{category:'pdf',keyword:'title',language:'km',page:3,scrollY:1234})}
test('valid same-story context',()=>assert.deepEqual(sellerReaderContext(original,id),original))
test('normal reader unaffected',()=>assert.equal(sellerReaderContext({returnSource:'discover'},id),null))
test('different story rejected',()=>assert.equal(sellerReaderContext(original,other),null))
test('bad version rejected',()=>assert.equal(sellerReaderContext({...original,sellerReturn:{...original.sellerReturn,version:2}},id),null))
test('unsafe slug rejected',()=>assert.equal(sellerReaderContext({...original,sellerReturn:{...original.sellerReturn,slug:'//evil.test'}},id),null))
test('only allowlisted state survives',()=>assert.deepEqual(sellerReaderContext({...original,token:'x',returnTo:'https://evil.test',sellerReturn:{...original.sellerReturn,buyer:'x'}},id),original))
test('return directly to book with store filters',()=>assert.deepEqual(sellerReaderBack(original,id),{path:sellerBookPath(slug,id),state:{sellerStoreView:original.sellerStoreView}}))
test('back without valid context leaves existing navigation intact',()=>assert.equal(sellerReaderBack(null,id),null))
test('auth round trip',()=>assert.deepEqual(readSellerReaderAuthState(sellerReaderAuthState(path,original)),{returnTo:path,returnState:original}))
test('reject other story in auth path',()=>assert.equal(sellerReaderAuthState(sellerReaderPath(other,ep),original),null))
test('reject external path and protocol relative path',()=>{for(const p of ['https://evil.test'+path,'//evil.test'+path,path+'?x=1',path+'/extra',path+'#x'])assert.equal(sellerReaderAuthState(p,original),null)})
test('reject noncanonical or invalid episode ID',()=>{assert.equal(sellerReaderAuthState('/story/'+id+'/episode/x',original),null);assert.equal(sellerReaderAuthState(path.toUpperCase(),original),null)})
test('unrelated store view discarded',()=>{const x=sellerReaderContext({...original,sellerStoreView:{...original.sellerStoreView,slug:'other-store'}},id);assert.equal(x.sellerStoreView.category,'all');assert.equal(x.sellerStoreView.scrollY,0)})
test('malformed or absent auth state safe',()=>{for(const x of [null,undefined,{},'x',{returnTo:path,returnState:null}])assert.equal(readSellerReaderAuthState(x),null)})
