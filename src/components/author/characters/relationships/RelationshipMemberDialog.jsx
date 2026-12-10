import { getPositionOptions } from '../../../../utils/characterPositionRules.mjs'
import { useEffect, useState } from 'react'
import { X } from 'lucide-react'
import { crTrimTo } from '../../../../utils/characterRelationshipRules'
import { fetchConnections } from '../../../../services/characterRelationships.service'
import { MemberAvatar } from './RelationshipMemberList'
import RelationshipLabelPicker from './RelationshipLabelPicker'
import RelationshipMemberSearchPage from './RelationshipMemberSearchPage'
import { getDisplayLanguageId, useDisplayTranslation } from '../../../../utils/displayLanguage'
const inputClass='w-full rounded-xl border border-[#E5E1EA] bg-white px-3 py-2.5 text-sm'
export default function RelationshipMemberDialog({ localGraph, structureId, anchor, member, token, busy, error, onClose, onSubmit, onRemove, onEditEdge, onRemoveEdge, onConnect, onMove, onChangeAnchor, text, initialPosition='below' }) {
  useDisplayTranslation();const km=getDisplayLanguageId()==='km'
  const [selected,setSelected]=useState(member||null),[name,setName]=useState(member?.display_name||''),[position,setPosition]=useState(initialPosition),[label,setLabel]=useState('')
  const [edges,setEdges]=useState(null),[edgeError,setEdgeError]=useState(''),[editingEdge,setEditingEdge]=useState(null),[edgeLabel,setEdgeLabel]=useState('')
  const edit=Boolean(member)
  let options=null
  if(edit&&localGraph){try{options=getPositionOptions(localGraph,member.character_id)}catch{}}
  useEffect(()=>{
    if(!edit)return
    if(localGraph){setEdges(localGraph.connections.filter(e=>e.source_id===member.character_id||e.target_id===member.character_id));return}
    const controller=new AbortController();setEdges(null);setEdgeError('')
    fetchConnections(structureId,member.character_id,{token,signal:controller.signal}).then(r=>{if(!controller.signal.aborted)setEdges(r.items)}).catch(e=>{if(!controller.signal.aborted)setEdgeError(e.message)})
    return()=>controller.abort()
  },[structureId,member?.character_id,token,edit,localGraph])
  const valid=selected&&name.trim()&&(edit||!anchor||label.trim())
  const submit=()=>{if(valid&&!busy)onSubmit({character_id:selected.character_id,display_name:name.trim(),...(edit||!anchor?{}:{anchor_id:anchor.character_id,position,label:label.trim()})})}
  if(!edit&&!selected)return <RelationshipMemberSearchPage structureId={localGraph?null:structureId} token={token} text={text} onBack={onClose} onSelect={row=>{setSelected(row);setName(row.name)}}/>
  return <div role="dialog" aria-modal="true" aria-label={text(edit?'edit':'addMember')} className="fixed inset-0 z-[210] flex items-center justify-center bg-black/40 p-4"><div className="max-h-[90dvh] w-full max-w-md space-y-4 overflow-y-auto rounded-2xl bg-white p-4 text-[#171923] shadow-lg">
    <header className="flex items-center justify-between"><h2 className="font-semibold">{text(edit?'edit':'addMember')}</h2><button type="button" onClick={onClose} disabled={busy} aria-label={text('cancel')} className="p-2"><X size={20}/></button></header>
    {anchor&&<p className="text-sm text-gray-500">{text('connectTo')}: {anchor.display_name}</p>}
    {selected&&<><div className="flex items-center gap-3"><MemberAvatar member={selected}/><p className="min-w-0 flex-1 break-words text-sm font-semibold">{selected.name||selected.display_name}</p>{!edit&&<button type="button" disabled={busy} onClick={()=>{setSelected(null);setName('')}} className="text-sm text-[#7945E7]">{text('change')}</button>}</div><label className="block space-y-1 text-sm"><span>{text('displayName')}</span><input className={inputClass} value={name} disabled={busy} onChange={e=>setName(crTrimTo(e.target.value,200))}/></label>
      {!edit&&anchor&&<><fieldset disabled={busy} className="space-y-2"><legend className="text-sm font-medium">{text('position')}</legend><div className="grid grid-cols-2 gap-2">{['same','below'].map(v=><label key={v} className={`flex items-center gap-2 rounded-xl border p-3 text-sm ${position===v?'border-[#F6B800]':'border-[#E5E1EA]'}`}><input type="radio" name="cr-position" checked={position===v} onChange={()=>setPosition(v)}/>{text(v)}</label>)}</div></fieldset><div className="space-y-1 text-sm"><p>{text('relationship')}</p><RelationshipLabelPicker value={label} onChange={setLabel} token={token} disabled={busy} ariaLabel={text('relationship')}/><p className="text-xs text-gray-500">{name} → {anchor.display_name}</p></div></>}
      <button type="button" disabled={!valid||busy} onClick={submit} className="w-full rounded-xl bg-[#171923] p-3 font-semibold text-white disabled:opacity-50">{text(busy?'loading':edit?'save':'addMember')}</button>
    </>}
    {edit&&<>{member.available&&(onConnect||onMove||onChangeAnchor)&&<div className="grid grid-cols-2 gap-2">{onConnect&&(!localGraph||options?.canConnect)&&<button type="button" disabled={busy} onClick={()=>onConnect(member)} className="rounded-xl border p-2 text-sm">{km?'ភ្ជាប់សមាជិកដែលមានស្រាប់':'Connect Existing Member'}</button>}{onMove&&(!localGraph||options?.scopes.length>0)&&<button type="button" disabled={busy} onClick={()=>onMove(member)} className="rounded-xl border p-2 text-sm">{km?'ផ្លាស់ទីតួអង្គ':'Move Position'}</button>}{onChangeAnchor&&localGraph?.items.some(n=>n.available&&n.character_id!==member.character_id)&&<button type="button" disabled={busy} onClick={()=>onChangeAnchor(member)} className="rounded-xl border p-2 text-sm">{km?'ប្តូរតួអង្គយោង':'Change anchor'}</button>}</div>}<section className="space-y-2 border-t pt-3"><h3 className="text-sm font-semibold">{text('connections')}</h3>{!edges&&!edgeError&&<p className="text-xs">{text('loading')}</p>}{edgeError&&<p className="text-xs text-red-600">{edgeError}</p>}{edges?.map(edge=><div key={edge.id} className="space-y-1 rounded-lg border p-2 text-sm">{editingEdge===edge.id?<><RelationshipLabelPicker value={edgeLabel} onChange={setEdgeLabel} token={token} disabled={busy} ariaLabel={text('relationship')}/><button type="button" disabled={busy||!edgeLabel.trim()} className="mr-3 text-[#7945E7]" onClick={()=>onEditEdge(edge,edgeLabel.trim())}>{text('save')}</button><button type="button" disabled={busy} onClick={()=>setEditingEdge(null)}>{text('cancel')}</button></>:<><p className="break-words font-medium">{edge.label} · {text(edge.position)}</p><p className="text-xs text-gray-500">{text(edge.target_id===member.character_id?'incoming':'outgoing')}</p><button type="button" disabled={busy} className="mr-3 text-[#7945E7]" onClick={()=>{setEditingEdge(edge.id);setEdgeLabel(edge.label)}}>{text('edit')}</button><button type="button" disabled={busy} className="text-red-600" onClick={()=>onRemoveEdge(edge)}>{text('delete')}</button></>}</div>)}</section><button type="button" disabled={busy} onClick={onRemove} className="w-full rounded-xl border border-red-200 p-2 text-sm text-red-600">{text('removeMember')}</button></>}
    {error&&<p role="alert" className="break-words text-sm text-red-600">{error}</p>}
  </div></div>
}
