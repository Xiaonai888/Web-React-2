import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

const source = (await readFile(new URL('../utils/readerLogout.js', import.meta.url), 'utf8'))
  .replace(/^import .*\n/gm, '')
const tokenKey = 'shadow_reader_token', userKey = 'shadow_reader_user', deviceKey = 'shadow_reader_device_key'
const identity = (token) => token ? {userId: token.split(':')[0], sessionId: token.split(':')[1], jwtId: token.split(':')[2], deviceId: 'device'} : null
function makeStorage(token) {
  const m = new Map([[tokenKey, token], [userKey, 'user'], [deviceKey, 'keep']])
  return {getItem:k=>m.get(k)||null, setItem:(k,v)=>m.set(k,v), removeItem:k=>m.delete(k)}
}
let serial = 0
async function setup(response) {
  globalThis.localStorage = makeStorage('u:s:j:1')
  globalThis.sessionStorage = makeStorage('')
  globalThis.fetch = response
  const mock = `const API_BASE_URL='https://api.example.test';\nconst getActiveReaderToken=()=>sessionStorage.getItem('shadow_reader_token')||localStorage.getItem('shadow_reader_token')||'';\nconst getReaderSessionIdentity=${identity.toString()};\nconst isSameReaderSession=(a,b)=>Boolean(a&&b&&JSON.stringify(getReaderSessionIdentity(a))===JSON.stringify(getReaderSessionIdentity(b)));\n`
  return import(`data:text/javascript;base64,${Buffer.from(mock+source).toString('base64')}#${++serial}`)
}
const ok = () => ({ok:true,status:200,json:async()=>({ok:true})})
test('server logout clears auth only, keeps device key', async()=>{
  const m=await setup(async(url,opts)=>{
    assert.equal(url,'https://api.example.test/api/users/devices/logout')
    assert.deepEqual(JSON.parse(opts.body),{user_id:'u',session_id:'s',jwt_id:'j'})
    return ok()
  })
  assert.deepEqual(await m.logoutActiveReader(),{ok:true,navigate:true})
  assert.equal(localStorage.getItem(tokenKey),null)
  assert.equal(localStorage.getItem(deviceKey),'keep')
})
test('server failure preserves credentials for retry', async()=>{
  const m=await setup(async()=>({ok:false,status:503,json:async()=>({code:'READER_LOGOUT_UNAVAILABLE'})}))
  assert.equal((await m.logoutActiveReader()).ok,false)
  assert.equal(localStorage.getItem(tokenKey),'u:s:j:1')
})
test('network failure preserves credentials', async()=>{
  const m=await setup(async()=>{throw Error('offline')})
  assert.equal((await m.logoutActiveReader()).ok,false)
  assert.equal(localStorage.getItem(tokenKey),'u:s:j:1')
})
test('revoked session can clear local auth', async()=>{
  const m=await setup(async()=>({ok:false,status:401,json:async()=>({code:'READER_SESSION_REVOKED'})}))
  assert.equal((await m.logoutActiveReader()).navigate,true)
})
test('does not erase a different session activated during logout', async()=>{
  const m=await setup(async()=>{localStorage.setItem(tokenKey,'u:new:newj:1');return ok()})
  assert.deepEqual(await m.logoutActiveReader(),{ok:true,navigate:false})
  assert.equal(localStorage.getItem(tokenKey),'u:new:newj:1')
})
test('renewed token for the same session is cleared', async()=>{
  const m=await setup(async()=>{localStorage.setItem(tokenKey,'u:s:j:2');return ok()})
  assert.equal((await m.logoutActiveReader()).navigate,true)
})
test('double click shares one request', async()=>{
  let requests=0
  const m=await setup(async()=>{requests++;return ok()})
  const first=m.logoutActiveReader(), second=m.logoutActiveReader()
  assert.equal(first,second)
  await Promise.all([first,second]);assert.equal(requests,1)
})
