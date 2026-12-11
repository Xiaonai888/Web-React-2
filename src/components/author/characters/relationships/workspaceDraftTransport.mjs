import {id,integer,draftError} from './workspaceDraftModel.mjs'
import { invalidateRegistrationCache } from '../../../../services/characterRegistrationCache.mjs'
// Mounted in the existing authenticated owner router.
// No bearer token, signed media grant or storage key is written into IndexedDB.
// Back off only for read-only graph pages. Never automatically repeat a mutation.
function waitForRateLimit(ms,signal){
  return new Promise((resolve,reject)=>{
    if(signal?.aborted){reject(new DOMException('Canceled','AbortError'));return}
    const abort=()=>{clearTimeout(timer);signal?.removeEventListener('abort',abort);reject(new DOMException('Canceled','AbortError'))}
    const timer=setTimeout(()=>{signal?.removeEventListener('abort',abort);resolve()},ms)
    signal?.addEventListener('abort',abort,{once:true})
  })
}
function retryDelay(response){
  const raw=response.headers?.get('Retry-After')
  let seconds=raw&&/^\d+$/.test(raw)?Number(raw):raw?Math.ceil((Date.parse(raw)-Date.now())/1000):60
  if(!Number.isFinite(seconds))seconds=60
  return Math.max(1,Math.min(120,seconds))*1000+250
}
export function createWorkspaceDraftApi({baseUrl,token,isActive,fetchImpl=globalThis.fetch,wait=waitForRateLimit}){
  const root=`${String(baseUrl||'').replace(/\/+$/,'')}/api/author-character-relationships/workspace`
  function active(){if(!token||!isActive(token))throw draftError('CR_LOGIN_REQUIRED','Account changed. Please sign in again.')}
  async function request(path,{method='GET',body,signal}={}){
    active();const response=await fetchImpl(root+path,{method,signal,cache:'no-store',redirect:'error',headers:{Authorization:`Bearer ${token}`,...(body===undefined?{}:{'Content-Type':'application/json'})},...(body===undefined?{}:{body:JSON.stringify(body)})});active();const data=await response.json().catch(()=>null);active()
    if(!response.ok||data?.ok!==true)throw Object.assign(draftError(data?.code||'CR_SERVICE_UNAVAILABLE',data?.message||'Workspace request not confirmed.'),{status:response.status,...(response.status===429?{retryDelayMs:retryDelay(response)}:{})});
    if(method==='PUT'||method==='DELETE')invalidateRegistrationCache(token,['drafts','draft-details'])
    if(method==='POST'&&path.endsWith('/publish'))invalidateRegistrationCache(token,['structures','drafts','covers','draft-details'])
    return data
  }
  async function base(x,page=1,signal){
    const path=`/structures/${id(x)}/base?page=${integer(page,1,500)}`
    for(let attempt=0;;attempt++){
      active();if(signal?.aborted)throw new DOMException('Canceled','AbortError')
      try{return await request(path,{signal})}catch(error){
        if(error?.status!==429||attempt>=3||signal?.aborted)throw error
        await wait(error.retryDelayMs,signal)
      }
    }
  }
  const draft=x=>`/drafts/${id(x)}`
  return {
    get:(x,signal)=>request(draft(x),{signal}),find:(x,signal)=>request(`/structures/${id(x)}/draft`,{signal}),list:(page=1,signal)=>request(`/drafts?page=${integer(page,1,10)}`,{signal}),
    put:(x,body,signal)=>request(draft(x),{method:'PUT',body,signal}),discard:(x,body,signal)=>request(draft(x),{method:'DELETE',body,signal}),publish:(x,body,signal)=>request(`${draft(x)}/publish`,{method:'POST',body,signal}),
    base,
  }
}
