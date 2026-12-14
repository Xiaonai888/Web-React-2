import test from 'node:test'
import assert from 'node:assert/strict'
import { createSearchSubmitGate, fetchSearchFirstPage } from '../src/utils/searchSubmitFlow.js'
const title='កម្មសិទ្ធិអាល់ដូស៍', phrase=`រកចំណងជើង ${title}`
const row={id:'4c80648d-092e-40d3-84cf-c1ab125d6b28',title}
const sections=stories=>({readers:[],pages:[],stories,other_language_stories:[],pdfs:[],posts:[]})
const routes=[
  ['story','/api/public/stories',{search:phrase,language:'Khmer',story_type:'novel',sort:'popular'}],
  ['genre','/api/public/stories',{search:phrase,language:'Khmer',genre_pagination:'1',genre_filter:'completed',genre:'Romance'}],
  ['discover','/api/discover-search',{q:phrase,language:'Khmer',type:'all'}],
]
const respond=data=>({ok:true,json:async()=>data})
for(const [name,path,params] of routes){
  test(`${name}: explicit submit + verified learning GET preserves every filter and makes exactly two requests`,async()=>{
    const gate=createSearchSubmitGate(), scope=JSON.stringify(params)
    gate.submit(phrase,scope)
    const ticket=gate.take(phrase,scope)
    const url=new URL(path,'https://example.test');url.search=new URLSearchParams(params).toString()
    const calls=[]
    const original=name==='discover'?{ok:true,type:'all',sections:sections([]),results:[],search_correction_candidate:title}:{ok:true,stories:[],pagination:{has_more:false},search_correction_candidate:title}
    const corrected=name==='discover'?{ok:true,type:'all',sections:sections([row]),results:[row]}:{ok:true,stories:[row],pagination:{has_more:true,next_cursor:'verified-cursor'}}
    const headers={Authorization:'Bearer test'}
    const result=await fetchSearchFirstPage({url:url.toString(),gate,ticket,fetchOptions:{headers},fetchImpl:async(u,o)=>{
      calls.push(new URL(u));assert.equal(o.headers,headers)
      return respond(calls.length===1?original:corrected)
    }})
    assert.equal(calls.length,2)
    assert.equal(calls[0].searchParams.get('search_submit'),'1')
    const retry=calls[1].searchParams
    assert.equal(retry.get('search_learn_from'),phrase)
    assert.equal(retry.has('search_submit'),false)
    for(const [k,v] of Object.entries(params))assert.equal(retry.get(k),['q','search'].includes(k)?title:v)
    assert.equal(result.correction,title);assert.equal(result.data,corrected)
    if(name==='genre'){
      assert.equal(gate.publishHandoff(ticket,title,corrected),true)
      assert.equal(gate.takeHandoff(title,scope).pagination.next_cursor,'verified-cursor')
      assert.equal(gate.takeHandoff(title,scope),null)
    }
  })
}
