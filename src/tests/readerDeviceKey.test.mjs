import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { webcrypto } from 'node:crypto'

const source = await readFile(new URL('../utils/readerDeviceKey.js', import.meta.url), 'utf8')
const KEY = 'shadow_reader_device_key'
const oldKey = 'ab'.repeat(32)
let serial = 0
function storage() {
  const data = new Map()
  return { getItem: k => data.get(k) ?? null, setItem: (k,v) => data.set(k,v), clear: () => data.clear() }
}
function env() {
  const local = storage(), session = storage()
  let cookie = ''
  Object.defineProperties(globalThis, {
    localStorage: { configurable:true, value:local }, sessionStorage: { configurable:true, value:session },
    navigator: { configurable:true, value:{ userAgent:'iPhone', platform:'iPhone' } },
    window: { configurable:true, value:{ screen:{width:390,height:844,colorDepth:24} } },
    document: { configurable:true, value:{ get cookie(){return cookie}, set cookie(v){cookie=v.split(';')[0]} } },
    crypto: { configurable:true, value:webcrypto },
    indexedDB: { configurable:true, writable:true, value:undefined },
  })
  return {local,session,clearCookie:()=>{cookie=''}}
}
function load() { return import(`data:text/javascript;base64,${Buffer.from(source).toString('base64')}#${++serial}`) }
// Minimal asynchronous IndexedDB stand-in for testing the recovery contract.
function installMockDB() {
  let record, created = false
  let queue = Promise.resolve()
  globalThis.indexedDB = { open() {
    const req = {}
    queueMicrotask(()=>{
      req.result = {
        objectStoreNames: { contains:()=>created }, createObjectStore:()=>{created=true}, close(){},
        transaction() {
          const tx = { abort(){tx.onabort?.()} }
          let unlock
          const ready = queue
          queue = new Promise(resolve=>{unlock=resolve})
          tx.objectStore = ()=>({get(){
            const get = {}
            ready.then(()=>{
              get.result = record; get.onsuccess?.()
              queueMicrotask(()=>{tx.oncomplete?.();unlock()})
            })
            return get
          },put(value){record=value}})
          return tx
        }
      }
      if(!created) req.onupgradeneeded?.()
      req.onsuccess?.()
    })
    return req
  }}
}
test('preserves existing random key across reloads and login calls', async()=>{
  const {local}=env();local.setItem(KEY,oldKey)
  assert.equal(await (await load()).getReaderDeviceKey(),oldKey)
  assert.equal(await (await load()).getReaderDeviceKey(),oldKey)
})
test('restores from IndexedDB after all three mirror stores disappear', async()=>{
  const {local,session,clearCookie}=env();installMockDB()
  local.setItem(KEY,oldKey)
  assert.equal(await (await load()).getReaderDeviceKey(),oldKey)
  local.clear();session.clear();clearCookie()
  assert.equal(await (await load()).getReaderDeviceKey(),oldKey)
  assert.equal(local.getItem(KEY),oldKey)
})
test('concurrent initialization returns a single key with IndexedDB',async()=>{
  env();installMockDB()
  const a=await load(),b=await load()
  const keys=await Promise.all([a.getReaderDeviceKey(),a.getReaderDeviceKey(),b.getReaderDeviceKey()])
  assert.equal(new Set(keys).size,1)
  assert.match(keys[0],/^[a-f0-9]{64}$/)
})
test('stale server response does not replace established key',async()=>{
  const {local}=env();local.setItem(KEY,oldKey)
  const a=await load();await a.getReaderDeviceKey()
  assert.equal(a.persistReaderDeviceKey('cd'.repeat(32)),oldKey)
  assert.equal(local.getItem(KEY),oldKey)
})
test('cookie recovers identity when local and session storage are cleared',async()=>{
  const {local,session}=env();local.setItem(KEY,oldKey)
  await (await load()).getReaderDeviceKey()
  local.clear();session.clear()
  assert.equal(await (await load()).getReaderDeviceKey(),oldKey)
})
test('new browser without stored identity receives a distinct random key',async()=>{
  env();const a=await (await load()).getReaderDeviceKey()
  env();const b=await (await load()).getReaderDeviceKey()
  assert.notEqual(a,b)
})
