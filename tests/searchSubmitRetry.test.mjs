import test from 'node:test'
import assert from 'node:assert/strict'
import { prepareSearchSubmitUrl as prepare, verifySearchSubmitCorrection as verify } from '../src/utils/searchSubmitRetry.js'
const title='កម្មសិទ្ធិអាល់ដូស៍'
const url=prepare('https://example.com/api/public/stories?search='+encodeURIComponent('រកចំណងជើង '+title)+'&genre=Romance&language=Khmer&genre_pagination=1',true)
const originalData={ok:true,stories:[],search_correction_candidate:title}
const hit={ok:true,stories:[{id:'1',title}]}
const respond=data=>async()=>({ok:true,json:async()=>data})
test('flag only on explicit supported first page',()=>{assert.match(url,/search_submit=1/);assert.equal(new URL(prepare(url,false)).searchParams.has('search_submit'),false);assert.equal(new URL(prepare(url+'&cursor=abc',true)).searchParams.has('search_submit'),false)})
test('verified retry retains filters and headers, strips flag and returns corrected cursor context',async()=>{
 const r=await verify({url,originalData,submitted:true,fetchOptions:{headers:{Authorization:'Bearer test'}},fetchImpl:async(u,o)=>{const p=new URL(u).searchParams;assert.equal(p.get('genre'),'Romance');assert.equal(p.get('language'),'Khmer');assert.equal(p.get('genre_pagination'),'1');assert.equal(p.get('search'),title);assert.equal(p.has('search_submit'),false);assert.equal(o.headers.Authorization,'Bearer test');return {ok:true,json:async()=>hit}}})
 assert.equal(r.correction,title);assert.equal(r.data,hit)
})
test('no retry on typing, pagination, results, absent hint or abort',async()=>{
 for(const overrides of [{submitted:false},{url:url+'&cursor=x'},{originalData:{...originalData,stories:[{}]}},{originalData:{ok:true,stories:[]}},{fetchOptions:{signal:{aborted:true}}}])assert.equal(await verify({url,originalData,submitted:true,fetchImpl:()=>assert.fail('unexpected fetch'),...overrides}),null)
})
test('unrelated title and failed retry cannot replace original result',async()=>{
 for(const fetchImpl of [respond({ok:true,stories:[{id:'1',title:'Other'}]}),async()=>({ok:false}),async()=>{throw Error('network')}])assert.equal(await verify({url,originalData,submitted:true,fetchImpl}),null)
})
test('Discover verifies preferred language stories only',async()=>{
 const sections={readers:[],pages:[],stories:[],other_language_stories:[],pdfs:[],posts:[]}
 const d={ok:true,type:'all',results:[],sections,search_correction_candidate:title}
 const u=prepare('https://example.com/api/discover-search?q=search+for+title&type=all&language=Khmer',true)
 assert.equal(await verify({url:u,originalData:d,submitted:true,fetchImpl:respond({ok:true,sections:{stories:[],other_language_stories:hit.stories}})}),null)
 assert.equal((await verify({url:u,originalData:d,submitted:true,fetchImpl:respond({ok:true,sections:{stories:hit.stories}})})).correction,title)
})
