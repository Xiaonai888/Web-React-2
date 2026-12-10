import {useEffect,useMemo,useRef,useState,useCallback} from 'react'
import {API_BASE_URL} from '../../../../config/api'
import {getReaderSessionIdentity,isActiveReaderSession} from '../../../../utils/readerActiveAccount'
import {createDraft,restoreServerDraft,editMetadata,appendOperations,undoDraft,redoDraft,draftError,needsSync} from './workspaceDraftModel.mjs'
import {createWorkspaceDraftApi} from './workspaceDraftTransport.mjs'
import {createWorkspaceLocalStore,workspaceLocalKey} from './workspaceLocalStore.mjs'
import {createWorkspaceSaveQueue} from './workspaceSaveQueue.mjs'
import {replayWorkspaceGraph} from './workspaceGraphReplay.mjs'
import {createWorkspaceCoverApi} from './workspaceCoverTransport.mjs'
import {selectNewDraft,validateSelectedDraft} from './workspaceLibrary.mjs'
const empty=()=>({complete:true,revision:null,limit:100,used:0,items:[],connections:[],structure:{name:'',visibility:'private',cover_id:null}})
export async function loadWorkspaceBase(api,id,signal){
  if(!id)return empty()
  let first,items=[],connections=[]
  for(let page=1;page<=500;page++){
    const r=await api.base(id,page,signal)
    if(!first)first=r
    if(r.page!==page||r.revision!==first.revision||r.used!==first.used||r.limit!==first.limit||r.structure?.id!==id||!Array.isArray(r.items)||!Array.isArray(r.connections))throw draftError('CR_REVISION_CONFLICT')
    items.push(...r.items);connections.push(...r.connections)
    if(items.length>first.used||connections.length>30000)throw draftError('CR_BASE_INCOMPLETE')
    if(!r.has_more){if(items.length!==first.used)throw draftError('CR_BASE_INCOMPLETE');const base={...first,complete:true,items,connections};replayWorkspaceGraph(base,[]);return base}
  }
  throw draftError('CR_BASE_INCOMPLETE')
}
const graphFor=(base,d)=>replayWorkspaceGraph(base,d.content.operations,{availableIds:d.content.operations.filter(o=>o.action==='add').map(o=>o.character_id)})
export default function useWorkspaceEditor({id,token,selectedDraft=null,onDiscardSelected,onPublished}){
  const active=useCallback(()=>isActiveReaderSession(token),[token])
  const api=useMemo(()=>createWorkspaceDraftApi({baseUrl:API_BASE_URL,token,isActive:isActiveReaderSession}),[token])
  const coverApi=useMemo(()=>createWorkspaceCoverApi({baseUrl:API_BASE_URL,token,isActive:isActiveReaderSession}),[token])
  const store=useMemo(()=>createWorkspaceLocalStore(),[])
  const key=useMemo(()=>workspaceLocalKey(String(getReaderSessionIdentity(token)?.userId||''),id),[token,id])
  const [base,setBase]=useState(null),[draft,setDraft]=useState(null),[restore,setRestore]=useState(null),[status,setStatus]=useState('dirty'),[error,setError]=useState(''),[loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[reload,setReload]=useState(0)
  const queue=useRef(null),mounted=useRef(false),busyRef=useRef(false),baseRef=useRef(null),generation=useRef(0),callback=useRef(onPublished);callback.current=onPublished
  const fresh=b=>createDraft({draftId:crypto.randomUUID(),structureId:id,baseRevision:b.revision,name:b.structure.name,coverId:b.structure.cover_id})
  function start(d,g){queue.current?.stop();generation.current=g;const q=createWorkspaceSaveQueue({initial:d,generation:g,key,store,api,isActive:active,onChange:setDraft,onStatus:s=>{setStatus(s.kind);if(s.error)setError(s.error.message)}});queue.current=q;setDraft(d);setRestore(null);setStatus(d.pendingPublish?'error':d.version?'server-draft-saved':d.past.length?'local-saved':d.structure_id?'published':'dirty');q.start()}
  useEffect(()=>{
    mounted.current=true;const c=new AbortController();setLoading(true);setError('');setDraft(null);setRestore(null);setBase(null);queue.current?.stop();queue.current=null
    ;(async()=>{
      const local=await store.read(key)
      const newDraftId=id?null:selectNewDraft(local,selectedDraft)
      // A confirmed publication left on disk must never be applied again.
      if(local?.draft?.published){await store.remove(key,local.generation);if(!c.signal.aborted&&active())callback.current(local.draft.published,false);return}
      const b=await loadWorkspaceBase(api,id,c.signal)
      if(c.signal.aborted||!active())return
      baseRef.current=b;setBase(b)
      const remote=id?await api.find(id,c.signal):newDraftId?await api.get(newDraftId,c.signal):{draft:null}
      if(!id&&newDraftId&&remote.draft)validateSelectedDraft(remote.draft,newDraftId)
      if(!id&&selectedDraft&&!remote.draft&&!local?.draft)throw draftError('CR_DRAFT_NOT_FOUND','New draft is unavailable. Return to Drafts and refresh.')
      if(c.signal.aborted||!active())return
      if(local?.draft||remote.draft){setRestore({local,remote:remote.draft});return}
      start(fresh(b),0)
    })().catch(e=>{if(!c.signal.aborted)setError(e.message)}).finally(()=>{if(!c.signal.aborted)setLoading(false)})
    return()=>{mounted.current=false;c.abort();queue.current?.stop();queue.current=null}
  },[api,key,reload,selectedDraft])
  async function action(fn){if(busyRef.current||!active())return;busyRef.current=true;setBusy(true);setError('');try{return await fn()}catch(e){if(mounted.current)setError(e.message||'Workspace request failed.')}finally{busyRef.current=false;if(mounted.current)setBusy(false)}}
  function restoreLocal(){return action(async()=>{
    const l=restore.local,r=restore.remote,b=baseRef.current
    let d=l?.draft||restoreServerDraft(r)
    if(d.structure_id!==id)throw draftError('CR_DRAFT_CONFLICT')
    // A publish receipt retry is allowed even if the base revision has advanced.
    if(!d.pendingPublish){if(d.base_revision!==b.revision||r?.stale)throw draftError('CR_REVISION_CONFLICT','Published structure changed. Keep or discard the old draft explicitly.');if(l&&r&&(r.id!==d.id||r.version>d.version+1||r.version>d.version&&!d.pendingSync))throw draftError('CR_DRAFT_CONFLICT','Another device changed this draft.');graphFor(b,d)}
    start(d,l?.generation||0)
  })}
  async function discardStored(local,remote){
    if(local?.draft?.pendingPublish||local?.draft?.published)throw draftError('CR_PUBLISH_PENDING','Retry the pending Save before discarding.')
    if(remote)await api.discard(remote.id,{expected_version:remote.version})
    if(local)await store.remove(key,local.generation)
  }
  function discardRestore(){return action(async()=>{await discardStored(restore.local,restore.remote);if(selectedDraft){onDiscardSelected?.();return}start(fresh(baseRef.current),0)})}
  const graph=useMemo(()=>{if(!base||!draft)return null;try{return graphFor(base,draft)}catch{return null}},[base,draft])
  function edit(fn){try{const q=queue.current;if(!q||busyRef.current)throw draftError('CR_DRAFT_LOCKED');q.edit(d=>{const next=fn(d);graphFor(baseRef.current,next);return next});setStatus('dirty');setError('');return true}catch(e){setError(e.message);return false}}
  function metadata(p){return edit(d=>editMetadata(d,p))}
  function operation(o){return edit(d=>appendOperations(d,Array.isArray(o)?o:[o]))}
  function publish(visibility,leave=false){return action(async()=>{const q=queue.current;if(!q)throw draftError('CR_DRAFT_LOCKED');const result=await q.publish(visibility);const row=await store.read(key);if(row?.draft?.published?.id===result.id)await store.remove(key,row.generation);q.stop();if(mounted.current&&active())callback.current(result,leave)})}
  function flushAndLeave(fn){return action(async()=>{if(queue.current)await queue.current.flushLocal();if(mounted.current&&active())fn()})}
  function discardAndLeave(fn){return action(async()=>{const q=queue.current;if(q){await q.flushLocal();q.stop();const l=await store.read(key),r=await api.get(q.getState().id);try{await discardStored(l,r.draft)}catch(e){setReload(n=>n+1);throw e}}if(mounted.current&&active())fn()})}
  const dirty=Boolean(draft&&(draft.pendingSync||draft.pendingPublish||draft.version||needsSync(draft)||draft.past.length||draft.future.length))
  useEffect(()=>{if(!dirty)return;const handler=e=>{e.preventDefault();e.returnValue=''};window.addEventListener('beforeunload',handler);return()=>window.removeEventListener('beforeunload',handler)},[dirty])
  useEffect(()=>{const hide=()=>{if(document.visibilityState==='hidden')void queue.current?.flushLocal().catch(()=>{})};document.addEventListener('visibilitychange',hide);return()=>document.removeEventListener('visibilitychange',hide)},[])
  const avatars=useCallback(async(ids,signal)=>{if(!active()||!ids.length)return [];const r=await fetch(`${API_BASE_URL.replace(/\/+$/,'')}/api/author-character-relationships/workspace/avatars`,{method:'POST',signal,cache:'no-store',redirect:'error',headers:{Authorization:`Bearer ${token}`,'Content-Type':'application/json'},body:JSON.stringify({character_ids:ids})});const data=await r.json();if(!active()||!r.ok||data.ok!==true||!Array.isArray(data.items))return [];return data.items.filter(x=>ids.includes(x.character_id))},[active,token])
  return {base,draft,graph,restore,status,error,setError,loading,busy,dirty,coverApi,avatars,metadata,operation,undo:()=>edit(undoDraft),redo:()=>edit(redoDraft),publish,restoreLocal,discardRestore,flushAndLeave,discardAndLeave,reload:()=>setReload(n=>n+1),locked:!!draft?.pendingPublish||!!draft?.published||!!queue.current?.isPaused()}
}
export function useWorkspaceAvatars(items,load){
  const key=items.map(x=>x.character_id).join(','),[media,setMedia]=useState({})
  useEffect(()=>{const c=new AbortController();setMedia({});if(!key||!load)return;const ids=key.split(',');async function refresh(){try{const all=[];for(let i=0;i<ids.length;i+=30)all.push(...await load(ids.slice(i,i+30),c.signal));if(!c.signal.aborted)setMedia(Object.fromEntries(all.map(x=>[x.character_id,x.profile_media])))}catch{}}void refresh();const timer=setInterval(refresh,240000);return()=>{c.abort();clearInterval(timer)}},[key,load])
  return useMemo(()=>items.map(x=>({...x,profile_media:media[x.character_id]||x.profile_media})),[items,media])
}
