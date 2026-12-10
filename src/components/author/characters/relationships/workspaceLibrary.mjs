import { id, draftError, isId } from './workspaceDraftModel.mjs'
import { checkedCoverUrl } from './workspaceCoverTransport.mjs'

// Only open a remote NEW draft after explicit selection. Never overwrite the
// existing local "new" slot or accidentally discard a published-map draft.
export function selectNewDraft(local, selected) {
  const chosen = selected == null ? null : id(selected)
  const localId = local?.draft ? id(local.draft.id) : null
  if (local?.draft && local.draft.structure_id !== null) throw draftError('CR_LOCAL_DRAFT_CONFLICT')
  if (chosen && localId && chosen !== localId) throw draftError('CR_LOCAL_DRAFT_CONFLICT', 'Finish or discard the existing local new draft before opening another draft.')
  return chosen || localId
}
export function validateSelectedDraft(row, selected) {
  if (!row || row.id !== id(selected) || row.structure_id !== null || row.base_revision !== null) throw draftError('CR_DRAFT_NOT_FOUND', 'New draft is unavailable. Return to Drafts and refresh.')
  return row
}
export async function listNewDrafts(api, signal) {
  const rows = [], seen = new Set()
  for (let page = 1; page <= 3; page++) {
    const r = await api.list(page, signal)
    if (!Array.isArray(r.items) || r.items.length > 20 || typeof r.has_more !== 'boolean') throw draftError('CR_INVALID_RESPONSE')
    for (const item of r.items) {
      if (!isId(item?.id) || seen.has(item.id) || (item.structure_id !== null && !isId(item.structure_id)) || typeof item.name !== 'string' || !Number.isSafeInteger(item.version) || item.version < 1) throw draftError('CR_INVALID_RESPONSE')
      seen.add(item.id)
      if (item.structure_id === null) rows.push({id:item.id,name:item.name,version:item.version,updated_at:item.updated_at})
    }
    if (!r.has_more) return rows
  }
  throw draftError('CR_INVALID_RESPONSE')
}
export function mergeNewDrafts(local, remote) {
  const d=local?.draft
  const localId=d&&d.structure_id===null&&isId(d.id)?d.id:null
  const result=remote.filter(r=>r.id!==localId).map(r=>({...r,local:false,blocked:!!localId}))
  if(localId)result.unshift({id:localId,name:d.content?.name||'',updated_at:local.updatedAt,local:true,blocked:false})
  return result
}
export async function loadStructureCovers({baseUrl,token,isActive,structureIds,signal,fetchImpl=globalThis.fetch}) {
  const ids=[...new Set(structureIds.map(x=>id(x)))];if(ids.length>10)throw draftError('CR_INVALID_PAYLOAD')
  if(!ids.length)return {}
  const active=()=>{if(signal?.aborted||!token||!isActive(token))throw draftError('CR_LOGIN_REQUIRED')}
  active();const r=await fetchImpl(`${String(baseUrl||'').replace(/\/+$/,'')}/api/author-character-relationships/workspace/covers`,{method:'POST',signal,cache:'no-store',redirect:'error',headers:{Authorization:`Bearer ${token}`,'Content-Type':'application/json'},body:JSON.stringify({structure_ids:ids})})
  active();const data=await r.json();active();if(!r.ok||data?.ok!==true||!Array.isArray(data.items)||data.items.length>ids.length)throw draftError('CR_COVER_UNCONFIRMED')
  const covers={},seen=new Set()
  for(const row of data.items){if(!ids.includes(row?.structure_id)||seen.has(row.structure_id)||!isId(row.cover_id))throw draftError('CR_INVALID_RESPONSE');seen.add(row.structure_id);if(row.cover_media?.expires_in===300){try{covers[row.structure_id]=checkedCoverUrl(row.cover_media.url,row.cover_id,'read')}catch{/* fallback artwork */}}}
  return covers
}
