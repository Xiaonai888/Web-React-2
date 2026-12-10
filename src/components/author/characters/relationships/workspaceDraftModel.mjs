// Shared local draft contract. No network, media URLs or wallet operations here.
export const LOCAL_SAVE_MS=10000
export const SERVER_SYNC_MS=600000
export const MAX_OPERATIONS=500
export const MAX_OPERATION_BYTES=262144
export const MAX_HISTORY=50
export const draftError=(code,message=code)=>Object.assign(new Error(message),{code})
export const isId=v=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v)
export function id(v,optional=false){if(optional&&v==null)return null;if(!isId(v))throw draftError('CR_INVALID_PAYLOAD');return v.toLowerCase()}
export function integer(v,min=0,max=Number.MAX_SAFE_INTEGER){if(!Number.isSafeInteger(v)||v<min||v>max)throw draftError('CR_INVALID_PAYLOAD');return v}
function text(v,max,empty=false){if(typeof v!=='string'||v.includes('\0'))throw draftError('CR_INVALID_PAYLOAD');v=v.trim();if(Array.from(v).length>max||(!empty&&!v))throw draftError('CR_INVALID_PAYLOAD');return v}
const fields={swap_order:['character_id','anchor_id'],relocate:['character_id','scope','target_level','allow_edge_changes'],add:['character_id','anchor_id','display_name','position','label'],edit:['character_id','display_name'],remove:['character_id'],connect:['character_id','anchor_id','position','label'],edit_connection:['character_id','anchor_id','label'],disconnect:['character_id','anchor_id'],move:['character_id','anchor_id','position','label','replace_source_id','include_branch']}
export function normalizeOperation(o){
  if(!o||!Object.hasOwn(fields,o.action)||Object.keys(o).some(k=>k!=='action'&&!fields[o.action].includes(k)))throw draftError('CR_INVALID_PAYLOAD')
  const action=o.action, character_id=id(o.character_id),r={action,character_id}
  if(action==='swap_order'){r.anchor_id=id(o.anchor_id);if(r.anchor_id===character_id)throw draftError('CR_INVALID_CONNECTION')}
  if(action==='relocate'){if(!['character','branch','level'].includes(o.scope)|| (o.allow_edge_changes!==undefined&&typeof o.allow_edge_changes!=='boolean'))throw draftError('CR_INVALID_PAYLOAD');r.scope=o.scope;r.target_level=integer(o.target_level,0,9999);r.allow_edge_changes=o.allow_edge_changes??false}
  if(['add','edit'].includes(action))r.display_name=text(o.display_name,200)
  if(['add','connect','edit_connection','disconnect','move'].includes(action)){
    const anchor=id(o.anchor_id,action==='add');if(anchor===character_id)throw draftError('CR_INVALID_CONNECTION');if(anchor)r.anchor_id=anchor
    if(['connect','move'].includes(action)||(action==='add'&&anchor)){if(!['same','below'].includes(o.position))throw draftError('CR_INVALID_CONNECTION');r.position=o.position}
    if(['connect','move','edit_connection'].includes(action)||(action==='add'&&anchor))r.label=text(o.label,100)
    if(action==='add'&&!anchor&&(o.position!=null||o.label!=null))throw draftError('CR_INVALID_CONNECTION')
  }
  if(action==='move'){if(o.replace_source_id!=null){r.replace_source_id=id(o.replace_source_id);if(r.replace_source_id===character_id)throw draftError('CR_INVALID_CONNECTION')}if(o.include_branch!==undefined&&typeof o.include_branch!=='boolean')throw draftError('CR_INVALID_PAYLOAD');r.include_branch=o.include_branch??true}
  return r
}
export function normalizeContent(c){
  if(!c||!Array.isArray(c.operations)||c.operations.length>MAX_OPERATIONS)throw draftError('CR_DRAFT_LIMIT')
  const operations=c.operations.map(normalizeOperation)
  // Leave headroom for PostgreSQL jsonb spacing and escaping.
  if(new TextEncoder().encode(JSON.stringify(operations)).length+operations.length*32>MAX_OPERATION_BYTES)throw draftError('CR_DRAFT_LIMIT')
  return {name:text(c.name,200,true),cover_id:id(c.cover_id,true),operations}
}
export const contentKey=c=>JSON.stringify(normalizeContent(c))
export function createDraft({draftId,structureId=null,baseRevision=null,name='',coverId=null,version=0,operations=[]}){
  const structure_id=id(structureId,true),base_revision=baseRevision==null?null:integer(baseRevision)
  if((structure_id===null)!==(base_revision===null))throw draftError('CR_INVALID_PAYLOAD')
  const content=normalizeContent({name,cover_id:coverId,operations})
  integer(version);return {id:id(draftId),structure_id,base_revision,version,content,past:[],future:[],syncedKey:contentKey(content),pendingSync:null,pendingPublish:null,published:null}
}
export function restoreServerDraft(row){if(!row||row.stale)throw draftError('CR_REVISION_CONFLICT');return createDraft({draftId:row.id,structureId:row.structure_id,baseRevision:row.base_revision,version:integer(row.version,1),name:row.name,coverId:row.cover_id,operations:row.operations})}
function editable(d){if(d.pendingPublish||d.published)throw draftError('CR_PUBLISH_PENDING','Resolve the pending save before editing.')}
function change(d,content){editable(d);const next=normalizeContent(content);if(contentKey(next)===contentKey(d.content))return d;return {...d,content:next,past:[...d.past,d.content].slice(-MAX_HISTORY),future:[]}}
export const editMetadata=(d,patch)=>change(d,{...d.content,...Object.fromEntries(Object.entries(patch).filter(([k])=>['name','cover_id'].includes(k)))})
export function appendOperations(d,operations){
  if(!Array.isArray(operations)||!operations.length)throw draftError('CR_INVALID_PAYLOAD')
  return change(d,{...d.content,operations:[...d.content.operations,...operations.map(normalizeOperation)]})
}
export const appendOperation=(d,operation)=>appendOperations(d,[operation])
export function undoDraft(d){editable(d);if(!d.past.length)return d;return {...d,content:d.past.at(-1),past:d.past.slice(0,-1),future:[d.content,...d.future].slice(0,MAX_HISTORY)}}
export function redoDraft(d){editable(d);if(!d.future.length)return d;return {...d,content:d.future[0],past:[...d.past,d.content].slice(-MAX_HISTORY),future:d.future.slice(1)}}
export function syncPayload(d){return {structure_id:d.structure_id,base_revision:d.base_revision,expected_version:d.version,...normalizeContent(d.content)}}
export function needsSync(d){return Boolean(d.pendingSync)||d.syncedKey!==contentKey(d.content)}
