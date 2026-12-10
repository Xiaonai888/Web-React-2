import {LOCAL_SAVE_MS,SERVER_SYNC_MS,contentKey,needsSync,syncPayload,draftError,id} from './workspaceDraftModel.mjs'
// These specific SQL rejections occur before commit (or roll back the entire
// transaction). The exact request receipt/version is checked before validation.
// Never unlock on network errors, 429/503, unknown errors or revision conflicts.
const correctableSync = new Set(['CR_INVALID_PAYLOAD','CR_INVALID_ACTION','CR_INVALID_CONNECTION','CR_ANCHOR_REQUIRED','CR_DRAFT_LIMIT','CR_COVER_NOT_FOUND','CR_COVER_ALREADY_ATTACHED'])
const correctablePublish = new Set([...correctableSync,'CR_QUOTA_FULL','CR_SLOT_LIMIT','CR_CHARACTER_UNAVAILABLE','CR_DUPLICATE_MEMBER','CR_DUPLICATE_CONNECTION','CR_LAYOUT_CONFLICT','CR_LEVEL_LIMIT','CR_CONNECTION_LIMIT'])
const isDefiniteRejection=(e,codes)=>[400,404,409].includes(e?.status)&&codes.has(e?.code)
// Instance owned by the active editor. Call stop() on account/route change.
// Store pending checkpoint & publish request before sending, so ambiguous results
// can be retried with the exact same payload and request ID after reopening.
export function createWorkspaceSaveQueue({initial,generation=0,key,store,api,isActive,requestId=()=>crypto.randomUUID(),onChange=()=>{},onStatus=()=>{},clock=()=>Date.now()}){
  let state=initial,localGeneration=generation,localDirty=false,stopped=false,paused=false,timer=null,serial=Promise.resolve(),lastAttempt=clock(),controller=null
  const assertActive=()=>{if(stopped||!isActive())throw draftError('CR_LOGIN_REQUIRED')}
  const emit=(kind,error)=>{if(!stopped&&isActive())onStatus({kind,error})}
  const replace=next=>{state=next;localDirty=true;if(!stopped&&isActive())onChange(state)}
  function enqueue(fn){const p=serial.then(()=>{assertActive();return fn()});serial=p.catch(()=>{});return p.catch(e=>{if(['CR_LOCAL_DRAFT_CONFLICT','CR_DRAFT_CONFLICT','CR_REVISION_CONFLICT','CR_DRAFT_PUBLISHED'].includes(e.code))paused=true;emit('error',e);throw e})}
  async function persist(){assertActive();if(!localDirty)return;const snapshot=state;const row=await store.write(key,snapshot,localGeneration);localGeneration=row.generation;assertActive();if(state===snapshot)localDirty=false;emit('local-saved')}
  async function network(fn){assertActive();controller=new AbortController();const activeController=controller,timeout=setTimeout(()=>activeController.abort(),60000);try{const r=await fn(activeController.signal);assertActive();return r}finally{clearTimeout(timeout);controller=null}}
  async function sync(force=false){
    if(paused)throw draftError('CR_DRAFT_CONFLICT');if(state.published||state.pendingPublish)return
    if(!force&&!needsSync(state))return
    // Persist immutable payload first. If edit occurs in flight, only mark the sent snapshot synced.
    if(!state.pendingSync){const body=syncPayload(state);replace({...state,pendingSync:{body,key:contentKey(state.content)}})}
    await persist();const sent=state.pendingSync,draftId=state.id;lastAttempt=clock();emit('syncing')
    let r
    try{r=await network(signal=>api.put(draftId,sent.body,signal))}catch(e){
      if(isDefiniteRejection(e,correctableSync)){replace({...state,pendingSync:null});await persist()}
      throw e
    }
    if(r?.ok!==true||r.draft_id!==draftId||!Number.isSafeInteger(r.version)||r.version<1||![sent.body.expected_version,sent.body.expected_version+1].includes(r.version))throw draftError('CR_INVALID_RESPONSE')
    replace({...state,version:r.version,syncedKey:sent.key,pendingSync:null});await persist();emit(needsSync(state)?'local-saved':'server-draft-saved')
  }
  let publishing=false,ticking=false
  function edit(transform){assertActive();if(paused||publishing||state.pendingPublish||state.published)throw draftError('CR_DRAFT_LOCKED');const next=transform(state);if(next!==state)replace(next);return state}
  async function publish(visibility){
    if(!['private','public'].includes(visibility))throw draftError('CR_INVALID_PAYLOAD');if(publishing)throw draftError('CR_PUBLISH_PENDING');publishing=true
    try{return await enqueue(async()=>{
      if(paused)throw draftError('CR_DRAFT_CONFLICT');if(state.published){await persist();return state.published}
      if(!state.content.name.trim())throw draftError('CR_INVALID_PAYLOAD','Structure name is required.')
      if(state.pendingPublish&&state.pendingPublish.visibility!==visibility)throw draftError('CR_PUBLISH_PENDING','Retry with the original visibility.')
      if(!state.pendingPublish){await sync(state.version===0);if(needsSync(state))await sync();if(needsSync(state)||state.version<1)throw draftError('CR_SYNC_UNCONFIRMED');replace({...state,pendingPublish:{expected_version:state.version,request_id:id(requestId()),visibility}})}
      await persist();const ticket=state.pendingPublish;emit('publishing');let r
      try{r=await network(signal=>api.publish(state.id,ticket,signal))}catch(e){
        if(isDefiniteRejection(e,correctablePublish)){replace({...state,pendingPublish:null});await persist()}
        throw e
      }
      if(r?.ok!==true||typeof r.id!=='string'||!Number.isSafeInteger(r.revision)||r.revision<0||r.visibility!==ticket.visibility||(state.structure_id&&r.id!==state.structure_id))throw draftError('CR_INVALID_RESPONSE');id(r.id)
      const published={id:r.id,revision:r.revision,visibility:r.visibility};replace({...state,published,pendingPublish:null});await persist();emit('published');return published
    })}finally{publishing=false}
  }
  function tick(){if(stopped||!isActive()||paused||publishing||ticking)return Promise.resolve();ticking=true;return enqueue(async()=>{await persist();if(!state.pendingPublish&&!state.published&&clock()-lastAttempt>=SERVER_SYNC_MS&&needsSync(state)){lastAttempt=clock();await sync()}}).finally(()=>{ticking=false})}
  function start(){assertActive();if(timer===null)timer=setInterval(()=>{void tick().catch(()=>{})},LOCAL_SAVE_MS)}
  function stop(){stopped=true;if(timer!==null)clearInterval(timer);timer=null;controller?.abort()}
  // Explicit flush on route leave; browser termination cannot guarantee async disk writes.
  function flushLocal(){return enqueue(persist)}
  function syncNow(){return enqueue(sync)}
  return {getState:()=>state,edit,start,stop,tick,flushLocal,syncNow,publish,isPaused:()=>paused,hasLocalChanges:()=>localDirty}
}
