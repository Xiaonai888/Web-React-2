import { getReaderSessionIdentity, isActiveReaderSession } from '../utils/readerActiveAccount.js'

export const REGISTRATION_TTL = 30 * 60 * 1000
export const COVER_TTL = 4 * 60 * 1000
const RETAIN_MS = 2 * 60 * 60 * 1000
const MAX_ENTRIES = 180
const MAX_IMAGE_BYTES = 24 * 1024 * 1024
const MAX_REQUEST_MS = 45000
const abortError = () => new DOMException('Canceled', 'AbortError')

// Memory only: private metadata, signed URLs and image blobs are never persisted.
// The factory permits deterministic tests without any real authentication/network.
export function createRegistrationCache({identity=getReaderSessionIdentity, active=isActiveReaderSession, now=Date.now}={}) {
  let owner = '', entries = new Map(), pending = new Map(), generations = new Map(), views = new Map()
  const listeners = new Set()
  const groupKey = (group, key) => JSON.stringify([group,key])
  function scope(token) {
    let who
    try { if (!token || !active(token)) return ''; who = identity(token) } catch { return '' }
    if (!who) return ''
    const next = JSON.stringify([who.userId,who.sessionId,who.deviceId,who.jwtId])
    if (owner !== next) {
      for (const task of pending.values()) task.controller.abort()
      entries = new Map(); pending = new Map(); generations = new Map(); views = new Map(); owner = next
    }
    return next
  }
  const generation = group => generations.get(group) || 0
  function read(token,group,key,ttl=REGISTRATION_TTL) {
    if (!scope(token)) return null
    const id = groupKey(group,key), entry = entries.get(id)
    if (!entry) return null
    const age = now()-entry.time
    if (age<0 || age>RETAIN_MS) { entries.delete(id); return null }
    // LRU: keep the currently visible pages/images in the bounded cache.
    entries.delete(id); entries.set(id,entry)
    return {value:entry.value,age,fresh:age<ttl && entry.generation===generation(group)}
  }
  function store(id,entry) {
    entries.delete(id); entries.set(id,entry)
    let bytes=0
    for (const e of entries.values()) if(e.group==='image') bytes+=e.value?.size||0
    for (const [key,e] of entries) {
      if(bytes<=MAX_IMAGE_BYTES)break
      if(e.group==='image'){bytes-=e.value?.size||0;entries.delete(key)}
    }
    while(entries.size>MAX_ENTRIES) entries.delete(entries.keys().next().value)
  }
  function waitFor(task,signal){
    if(!signal) return task
    if(signal.aborted)return Promise.reject(abortError())
    return new Promise((resolve,reject)=>{
      const abort=()=>{signal.removeEventListener('abort',abort);reject(abortError())}
      signal.addEventListener('abort',abort,{once:true})
      task.then(v=>{signal.removeEventListener('abort',abort);resolve(v)},e=>{signal.removeEventListener('abort',abort);reject(e)})
    })
  }
  async function load(token,group,key,loader,{ttl=REGISTRATION_TTL,signal,retries=1}={}) {
    const current=scope(token)
    if(!current)throw new Error('Account changed. Please sign in again.')
    if(signal?.aborted)throw abortError()
    const cached=read(token,group,key,ttl)
    if(cached?.fresh)return cached.value
    const id=groupKey(group,key), version=generation(group)
    let task=pending.get(id)
    if(!task || task.version!==version){
      const controller=new AbortController()
      task={controller,version,group,promise:null}
      const ownTask=task
      const timer=setTimeout(()=>controller.abort(),MAX_REQUEST_MS)
      task.promise=Promise.resolve().then(()=>loader(controller.signal)).then(value=>{
        if(controller.signal.aborted||!active(token)||owner!==current||generation(group)!==version)throw abortError()
        store(id,{group,value,time:now(),generation:version});return value
      }).finally(()=>{clearTimeout(timer);if(pending.get(id)===ownTask)pending.delete(id)})
      pending.set(id,task)
    }
    // Navigation aborts the caller, not a shared in-flight read; a second tab view can reuse it.
    try{return await waitFor(task.promise,signal)}catch(error){
      // A confirmed write can race a list read. Never publish the old response; retry one read.
      if(retries>0&&!signal?.aborted&&scope(token)===current&&generation(group)!==version)
        return load(token,group,key,loader,{ttl,signal,retries:retries-1})
      throw error
    }
  }
  function invalidate(token,groups){
    const current=scope(token)
    if(!current)return
    const changed=new Set(groups)
    for(const group of changed){
      generations.set(group,generation(group)+1)
      for(const [id,t] of pending)if(t.group===group){pending.delete(id);t.controller.abort()}
      // Keep stale list snapshots for a silent refresh, but never reuse expired private grants/blobs.
      if(['image','covers','draft-details'].includes(group))for(const [id,e] of entries)if(e.group===group)entries.delete(id)
    }
    // Notify only mounted views belonging to the same active session.
    for(const listener of [...listeners]){
      if(listener.owner===current && [...changed].some(group=>listener.groups.has(group))){
        try{listener.callback()}catch{/* keep successful writes independent of UI listeners */}
      }
    }
  }
  function subscribe(token,groups,callback){
    const current=scope(token)
    if(!current)return ()=>{}
    const listener={owner:current,groups:new Set(groups),callback}
    listeners.add(listener)
    return ()=>listeners.delete(listener)
  }
  function readView(token,key){return scope(token)?views.get(key)||null:null}
  function remember(token,key,value){if(scope(token))views.set(key,{...(views.get(key)||{}),...value})}
  return {read,load,invalidate,subscribe,readView,remember}
}
const cache=createRegistrationCache()
export const readRegistrationCache=cache.read
export const loadRegistrationCache=cache.load
export const invalidateRegistrationCache=cache.invalidate
export const subscribeRegistrationCache=cache.subscribe
export const readRegistrationView=cache.readView
export const rememberRegistrationView=cache.remember
export function rememberedCharacterList(token){
  const requested=Math.max(1,Math.min(100,Number(readRegistrationView(token,'characters')?.page)||1))
  let data=null, items=[], page=1
  for(let p=1;p<=requested;p++){
    const entry=readRegistrationCache(token,'characters',p)
    if(!entry)break
    data=entry.value; page=p; items=[...new Map([...items,...data.items].map(row=>[row.id,row])).values()]
    if(!data.has_more)break
  }
  return {page,items,quota:data?.quota||null,more:data?.has_more===true}
}
