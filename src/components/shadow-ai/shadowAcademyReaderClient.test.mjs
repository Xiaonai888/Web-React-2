import test from 'node:test'
import assert from 'node:assert/strict'
import { createAcademyReaderClient,validateAcademyChatInput,academyChatAppend } from './shadowAcademyReaderClient.js'
const input={message:'សួស្តី',language:'km',storyLanguage:'Khmer'}
const response=(data,status=200)=>({ok:status===200,status,json:async()=>data})
const good={ok:true,language:'km',kind:'greeting',text:'សួស្តី!',external_requests:0}
const factory=(fetchImpl,getToken=()=> 'token',extra={})=>createAcademyReaderClient({baseUrl:'https://example.test',getToken,isSameSession:(a,b)=>a===b,fetchImpl,...extra})
test('one explicit POST, selected story language, no storage',async()=>{let n=0;const send=factory(async(url,opts)=>{n++;assert.equal(url,'https://example.test/api/shadow-ai/academy/message');assert.equal(opts.method,'POST');assert.equal(opts.headers.Authorization,'Bearer token');assert.deepEqual(JSON.parse(opts.body),{...input,storyId:null,variant:0});return response(good)});assert.equal((await send(input)).text,good.text);assert.equal(n,1)})
test('no token, no request',async()=>{await assert.rejects(factory(()=>assert.fail(),()=> '')(input),{status:401})})
test('invalid input rejected before request',async()=>{for(const v of [{...input,language:'fr'},{...input,storyLanguage:'km'},{...input,message:'x'.repeat(2001)},{...input,storyId:'bad'}])await assert.rejects(factory(()=>assert.fail())(v),{status:400})})
test('account switch during response rejects',async()=>{let token='token';await assert.rejects(factory(async()=>{token='other';return response(good)},()=>token)(input),{status:401})})
test('account switch during body parsing rejects',async()=>{let token='token';await assert.rejects(factory(async()=>({...response(good),json:async()=>{token='other';return good}}),()=>token)(input),{status:401})})
test('renewal for same session accepted',async()=>{let token='t1';const send=factory(async()=>{token='t2';return response(good)},()=>token,{isSameSession:(a,b)=>a.startsWith('t')&&b.startsWith('t')});assert.equal((await send(input)).text,good.text)})
test('no retry on disabled or rate limit',async()=>{let n=0;const send=factory(async()=>{n++;return response({ok:false,code:'SHADOW_AI_ACADEMY_RATE_LIMITED'},429)});await assert.rejects(send(input),{status:429});assert.equal(n,1)})
test('invalid response rejected',async()=>{for(const v of [{...good,external_requests:1},{...good,language:'en'},{...good,stories:Array(6).fill({})},{...good,text:''}])await assert.rejects(factory(async()=>response(v))(input),{code:'SHADOW_AI_ACADEMY_UNAVAILABLE'})})
test('story cards strip unused fields',async()=>{const row={story_id:'12345678-1234-1234-1234-123456789abc',title:'Test',language:'Khmer',total_episodes:5,completed:true,fully_free:true,internal:'secret'};const r=await factory(async()=>response({...good,stories:[row]}))(input);assert.equal(r.stories[0].title,'Test');assert.equal(Object.hasOwn(r.stories[0],'internal'),false)})
test('pre-aborted signal sends no request',async()=>{const c=new AbortController();c.abort();await assert.rejects(factory(()=>assert.fail())(input,{signal:c.signal}),{code:'SHADOW_AI_ACADEMY_CANCELLED'})})
test('timeout aborts without retries',async()=>{let n=0;const send=factory(async(_,o)=>{n++;return new Promise((_,reject)=>o.signal.addEventListener('abort',()=>reject(new Error('aborted')),{once:true}))},undefined,{timeoutMs:10});await assert.rejects(send(input),{code:'SHADOW_AI_ACADEMY_TIMEOUT'});assert.equal(n,1)})
test('history bound is ten and no mutation',()=>{const old=Array.from({length:10},(_,i)=>i);assert.deepEqual(academyChatAppend(old,10),[1,2,3,4,5,6,7,8,9,10]);assert.equal(old[0],0);assert.equal(validateAcademyChatInput({...input,message:'  hello  '}).message,'hello')})
