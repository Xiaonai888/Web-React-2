import {getActiveReaderToken,getReaderSessionIdentity,getActiveReaderUser} from '../utils/readerActiveAccount.js'

// Display hints only. Never used by a route, eligibility check or owner API.
const KEY='shadow_profile_switcher_display_v1'
const DISPLAY_TTL=30*86400000
const SUMMARY_TTL=30000
const FRAME_TTL=60000
const COUNT_TTL=20000
const STORE_COUNT_TTL=60000
const MAX_ACCOUNTS=4
const UUID=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i
const SLUG=/^[a-z0-9][a-z0-9_-]{2,39}$/
const memory=new Map()
const fallbackOnly=new Set()
const requests=new Map()
let requestToken=''
const now=()=>Date.now()
const text=(value,max=160)=>typeof value==='string'?value.trim().slice(0,max):''
const count=value=>Number.isSafeInteger(value)&&value>=0?value:null
function image(value){
  if(typeof value!=='string'||value.length>2048)return ''
  try{
    const url=new URL(value)
    return url.protocol==='https:'&&!url.username&&!url.password&&!url.hash?url.href:''
  }catch{return ''}
}
function activeAccount(token=getActiveReaderToken()){
  if(!token||getActiveReaderToken()!==token)return null
  const id=getReaderSessionIdentity(token)?.userId
  return typeof id==='string'&&UUID.test(id)?id.toLowerCase():null
}
function fresh(at,ttl){
  return Number.isFinite(at)&&at<=now()&&now()-at<ttl
}
function reader(value){
  if(!value||typeof value!=='object')return null
  return {name:text(value.name),avatar_url:image(value.avatar_url||value.avatarUrl)}
}
function author(value){
  const username=text(value?.page_username,120)
  if(!username)return null
  return {page_username:username,page_name:text(value.page_name||value.name),avatar_url:image(value.avatar_url||value.profile_image_url||value.logo_url)}
}
function store(value){
  if(value?.status!=='active'||typeof value.id!=='string'||!UUID.test(value.id)||typeof value.slug!=='string'||!SLUG.test(value.slug))return null
  return {id:value.id,slug:value.slug,status:'active',name:text(value.name,100),avatarUrl:image(value.avatarUrl)}
}
function sanitize(raw){
  if(!raw||typeof raw!=='object')return {}
  const result={}
  if(fresh(raw.summary?.savedAt,DISPLAY_TTL)){
    result.summary={savedAt:raw.summary.savedAt,at:raw.summary.at,reader:reader(raw.summary.reader),author:author(raw.summary.author)}
  }
  if(fresh(raw.frame?.at,DISPLAY_TTL))result.frame={at:raw.frame.at,url:image(raw.frame.url)}
  if(fresh(raw.store?.at,DISPLAY_TTL))result.store={at:raw.store.at,value:store(raw.store.value),count:count(raw.store.count)}
  if(fresh(raw.readerCount?.at,COUNT_TTL))result.readerCount={at:raw.readerCount.at,value:count(raw.readerCount.value)}
  return result
}
function readAll(){
  try{
    const raw=JSON.parse(localStorage.getItem(KEY)||'[]')
    if(Array.isArray(raw))return raw.filter(item=>UUID.test(item?.id||'')).slice(0,MAX_ACCOUNTS)
  }catch{}
  return []
}
function record(id){
  const stored=fallbackOnly.has(id)?undefined:readAll().find(item=>item.id===id)?.value
  // Re-read storage so another tab's update is visible. Memory is the fallback
  // for blocked storage/private mode.
  return sanitize(stored??memory.get(id))
}
function patch(token,changes){
  const id=activeAccount(token)
  if(!id)return false
  const next=sanitize({...record(id),...changes})
  memory.delete(id);memory.set(id,next)
  while(memory.size>MAX_ACCOUNTS){const oldest=memory.keys().next().value;memory.delete(oldest);fallbackOnly.delete(oldest)}
  try{
    const list=readAll().filter(item=>item.id!==id)
    localStorage.setItem(KEY,JSON.stringify([{id,value:next},...list].slice(0,MAX_ACCOUNTS)))
    fallbackOnly.delete(id)
  }catch{fallbackOnly.add(id)}
  return true
}
export function readProfileSwitcherCache(token=getActiveReaderToken()){
  const id=activeAccount(token)
  if(!id)return {}
  const value=record(id)
  return {
    summary:value.summary,
    frameUrl:value.frame?.url,
    store:value.store?.value,
    storeCount:fresh(value.store?.at,STORE_COUNT_TTL)?value.store.count:null,
    readerCount:fresh(value.readerCount?.at,COUNT_TTL)?value.readerCount.value:null,
  }
}
// Existing owner/Me UI already knows this identity. Seed a display hint only;
// the next Store opening still verifies it via the authenticated summary.
export function rememberSwitcherAuthor(token,page){
  const id=activeAccount(token),next=author(page)
  if(!id||!next)return
  const existing=record(id).summary
  if(existing?.author&&JSON.stringify(existing.author)===JSON.stringify(next))return
  if(existing&&!existing.author&&fresh(existing.at,SUMMARY_TTL)&&page?.is_owner!==true)return
  patch(token,{summary:{savedAt:now(),at:0,reader:existing?.reader||reader(getActiveReaderUser()),author:next}})
}
// Reuse an existing authenticated Me response. Display-only cache, not permission.
export function rememberSwitcherSummary(token,data){
  const id=activeAccount(token)
  if(!id||String(data?.user?.id||'').toLowerCase()!==id||typeof data.has_author_page!=='boolean')return false
  const nextAuthor=data.has_author_page?author(data.author_page):null
  if(data.has_author_page&&!nextAuthor)return false
  return patch(token,{summary:{at:now(),savedAt:now(),reader:reader(data.user),author:nextAuthor}})
}
export function rememberSwitcherFrame(token,data){
  if(!activeAccount(token)||!data||data.ok===false)return false
  return patch(token,{frame:{at:now(),url:image(data.frame?.image_url)}})
}
export function rememberSwitcherReaderCount(token,value){
  if(count(value)!==null)patch(token,{readerCount:{at:now(),value}})
}
export function rememberSwitcherStore(account,result){
  const token=getActiveReaderToken()
  if(activeAccount(token)!==account||!result||!Object.hasOwn(result,'store'))return
  patch(token,{store:{at:now(),value:store(result.store),count:count(result.storeNotificationCount)}})
}
export function forgetSwitcherStore(account){
  const token=getActiveReaderToken()
  if(activeAccount(token)===account)patch(token,{store:undefined})
}

// At most one lookup per resource per active session, with a short retry
// cooldown and hard timeout. No token is stored on disk.
function fetchOnce(kind,baseUrl,token,ttl,accept){
  const id=activeAccount(token)
  if(!id)return Promise.resolve()
  if(requestToken!==token){
    for(const entry of requests.values())entry.controller?.abort()
    requests.clear();requestToken=token
  }
  if(fresh(record(id)[kind]?.at,ttl))return Promise.resolve()
  const existing=requests.get(kind)
  if(existing?.pending)return existing.pending
  if(existing&&fresh(existing.at,10000))return Promise.resolve()
  const controller=new AbortController()
  const entry={at:now(),controller,pending:null}
  requests.set(kind,entry)
  const path=kind==='summary'?'/api/users/me/summary':'/api/profile-frames/selection'
  entry.pending=(async()=>{
    const timer=setTimeout(()=>controller.abort(),8000)
    try{
      const response=await fetch(baseUrl+path,{signal:controller.signal,cache:'no-store',headers:{Authorization:'Bearer '+token}})
      if(controller.signal.aborted||activeAccount(token)!==id)return
      if(response.status===401||response.status===403){
        // Summary auth rejection invalidates all display hints for this account.
        if(kind==='summary')requests.get('frame')?.controller?.abort()
        patch(token,kind==='summary'?{summary:undefined,frame:undefined,store:undefined,readerCount:undefined}:{frame:undefined})
        return
      }
      if(!response.ok)return
      const data=await response.json()
      if(controller.signal.aborted||activeAccount(token)!==id||data?.ok===false)return
      accept(data,id)
    }catch{/* A network failure must not erase known display metadata. */}
    finally{
      clearTimeout(timer)
      if(requests.get(kind)===entry){entry.pending=null;entry.controller=null}
    }
  })()
  return entry.pending
}
export function refreshSwitcherSummary(baseUrl,token){
  return fetchOnce('summary',baseUrl,token,SUMMARY_TTL,(data,id)=>{
    if(id===activeAccount(token))rememberSwitcherSummary(token,data)
  })
}
export function refreshSwitcherFrame(baseUrl,token){
  return fetchOnce('frame',baseUrl,token,FRAME_TTL,data=>{
    rememberSwitcherFrame(token,data)
  })
}
