// Metadata only, never a grant to read/download a PDF.
// One cache shared by Library preview and Purchased collection.
import { getActiveReaderToken, getReaderSessionIdentity, isActiveReaderSession } from './readerActiveAccount.js'
export const PURCHASED_PDF_CACHE_MS = 30 * 60 * 1000
const DAY = 86400000
const PREFIX = 'shadow_purchased_pdf_page_v1:'
const MAX_PAGES = 30
export function purchasedPdfRemainingDays(item, now = Date.now()) {
  if (!item?.pdf_removed_at) return null
  const end = Date.parse(item.protection_expires_at || '')
  return Number.isFinite(end) ? Math.max(0, Math.ceil((end - now) / DAY)) : 0
}
function pageView(page, now) {
  return { ...page, downloads: page.downloads.filter(item => purchasedPdfRemainingDays(item, now) !== 0) }
}
function valid(page) {
  return page?.ok === true && Array.isArray(page.downloads) && page.downloads.length <= 20 &&
    typeof page.has_more === 'boolean' && (!page.has_more || (typeof page.next_cursor?.id === 'string' && Number.isFinite(Date.parse(page.next_cursor.created_at))))
}
function scopeKey(scope) {
  if (!scope?.accountId || !scope?.sessionId) throw new Error('Sign in to view purchased PDFs')
  return `${PREFIX}${encodeURIComponent(scope.accountId)}:${encodeURIComponent(scope.sessionId)}:`
}
function keyFor(scope, cursor) {
  return scopeKey(scope) + (cursor ? encodeURIComponent(JSON.stringify([cursor.created_at,cursor.id])) : 'first')
}
export function createPurchasedPdfCache({ now = Date.now, storage = () => { try { return globalThis.sessionStorage } catch { return null } } } = {}) {
  const pages = new Map(), pending = new Map()
  function store() { try { return storage() } catch { return null } }
  function remove(key) { pages.delete(key); try { store()?.removeItem(key) } catch {} }
  function read(key) {
    let entry = pages.get(key)
    if (!entry) { try { entry = JSON.parse(store()?.getItem(key) || 'null') } catch {} }
    if (!valid(entry?.page) || !Number.isFinite(entry.savedAt) || now() < entry.savedAt || now() - entry.savedAt >= PURCHASED_PDF_CACHE_MS) { remove(key); return null }
    return entry.page
  }
  function save(key,page) {
    const entry = {savedAt:now(),page}
    pages.delete(key); pages.set(key,entry)
    while (pages.size > MAX_PAGES) remove(pages.keys().next().value)
    // Never persist a direct legacy/public/signed file URL in browser storage.
    if (page.downloads.some(item => item.pdf_file_url || item.pdf_storage_key)) return
    try {
      const s=store(); if (!s) return
      s.setItem(key,JSON.stringify(entry))
      const entries=[]
      for(let i=0;i<s.length;i++){const k=s.key(i);if(k?.startsWith(PREFIX)){let at=0;try{at=JSON.parse(s.getItem(k)||'{}').savedAt||0}catch{}entries.push([k,at])}}
      entries.sort((a,b)=>b[1]-a[1]);for(const [k] of entries.slice(MAX_PAGES)) s.removeItem(k)
    } catch {}
  }
  async function load({scope,cursor=null,fetchPage,force=false}) {
    const key=keyFor(scope,cursor)
    if (!force) { const page=read(key);if(page)return pageView(page,now()) }
    if (pending.has(key)) return pageView(await pending.get(key),now())
    const request=Promise.resolve().then(fetchPage).then(page=>{
      if (!valid(page)) throw new Error('Invalid purchased PDF page')
      if (pending.get(key) !== request) throw Object.assign(new Error('Purchased PDF cache invalidated'),{name:'AbortError'})
      save(key,page);return page
    })
    pending.set(key,request)
    try{return pageView(await request,now())}finally{if(pending.get(key)===request)pending.delete(key)}
  }
  function invalidate(scope) {
    const prefix=scope ? scopeKey(scope) : PREFIX
    for (const key of [...pages.keys()]) if(key.startsWith(prefix))remove(key)
    for (const key of [...pending.keys()]) if(key.startsWith(prefix))pending.delete(key)
    try {const s=store();if(!s)return;const keys=[];for(let i=0;i<s.length;i++){const key=s.key(i);if(key?.startsWith(prefix))keys.push(key)}for(const key of keys)s.removeItem(key)}catch{}
  }
  return {load,invalidate}
}
const shared=createPurchasedPdfCache()
// Call only when Purchased/Downloads is opened; do not prefetch on startup.
export async function loadPurchasedPdfPage({apiBaseUrl,accountId,cursor=null,force=false,token=getActiveReaderToken()}={}) {
  const identity=getReaderSessionIdentity(token)
  if (!identity || identity.userId!==String(accountId) || !isActiveReaderSession(token)) throw new Error('Sign in to view purchased PDFs')
  const scope={accountId:identity.userId,sessionId:identity.sessionId}
  const data=await shared.load({scope,cursor,force,fetchPage:async()=>{
    const params=new URLSearchParams({limit:'20'})
    if(cursor)params.set('cursor',JSON.stringify(cursor))
    const response=await fetch(`${String(apiBaseUrl).replace(/\/$/,'')}/api/author-store/downloads/my?${params}`,{headers:{Authorization:`Bearer ${token}`},cache:'no-store'})
    const body=await response.json().catch(()=>null)
    if(!response.ok||body?.ok!==true){if(response.status===401||response.status===403)shared.invalidate(scope);throw new Error(body?.message||'Unable to load purchased PDFs')}
    if(!isActiveReaderSession(token))throw Object.assign(new Error('Reader account changed'),{name:'AbortError'})
    return body
  }})
  if(!isActiveReaderSession(token))throw Object.assign(new Error('Reader account changed'),{name:'AbortError'})
  return data
}
export function invalidatePurchasedPdfCache(token=getActiveReaderToken()) {
  const identity=getReaderSessionIdentity(token)
  if(identity)shared.invalidate({accountId:identity.userId,sessionId:identity.sessionId})
  else shared.invalidate()
}
