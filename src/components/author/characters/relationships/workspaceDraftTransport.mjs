import {id,integer,draftError} from './workspaceDraftModel.mjs'
// Future route adapter: mount these paths in the existing authenticated owner router.
// No bearer token, signed media grant or storage key is written into IndexedDB.
export function createWorkspaceDraftApi({baseUrl,token,isActive,fetchImpl=globalThis.fetch}){
  const root=`${String(baseUrl||'').replace(/\/+$/,'')}/api/author-character-relationships/workspace`
  function active(){if(!token||!isActive(token))throw draftError('CR_LOGIN_REQUIRED','Account changed. Please sign in again.')}
  async function request(path,{method='GET',body,signal}={}){
    active();const response=await fetchImpl(root+path,{method,signal,cache:'no-store',redirect:'error',headers:{Authorization:`Bearer ${token}`,...(body===undefined?{}:{'Content-Type':'application/json'})},...(body===undefined?{}:{body:JSON.stringify(body)})});active();const data=await response.json().catch(()=>null);active()
    if(!response.ok||data?.ok!==true)throw Object.assign(draftError(data?.code||'CR_SERVICE_UNAVAILABLE',data?.message||'Workspace request not confirmed.'),{status:response.status});return data
  }
  const draft=x=>`/drafts/${id(x)}`
  return {
    get:(x,signal)=>request(draft(x),{signal}),find:(x,signal)=>request(`/structures/${id(x)}/draft`,{signal}),list:(page=1,signal)=>request(`/drafts?page=${integer(page,1,10)}`,{signal}),
    put:(x,body,signal)=>request(draft(x),{method:'PUT',body,signal}),discard:(x,body,signal)=>request(draft(x),{method:'DELETE',body,signal}),publish:(x,body,signal)=>request(`${draft(x)}/publish`,{method:'POST',body,signal}),
    base:(x,page=1,signal)=>request(`/structures/${id(x)}/base?page=${integer(page,1,500)}`,{signal}),
  }
}
