import { useEffect, useRef, useState } from 'react'
import { Search, X } from 'lucide-react'
import { crTrimTo } from '../../../../utils/characterRelationshipRules'
import { searchStructureCharacters, fetchConnections } from '../../../../services/characterRelationships.service'
import { MemberAvatar } from './RelationshipMemberList'
import RelationshipLabelPicker from './RelationshipLabelPicker'
import { getDisplayLanguageId, useDisplayTranslation } from '../../../../utils/displayLanguage'
const inputClass='w-full rounded-xl border border-[#E5E1EA] bg-white px-3 py-2.5 text-sm'
export default function RelationshipMemberDialog({ structureId, anchor, member, token, busy, error, onClose, onSubmit, onRemove, onEditEdge, onRemoveEdge, onConnect, onMove, text, initialPosition='below' }) {
  useDisplayTranslation();const km=getDisplayLanguageId()==='km'
  const [query,setQuery]=useState(''),[searched,setSearched]=useState(''),[page,setPage]=useState(1),[data,setData]=useState(null),[loading,setLoading]=useState(false),[searchError,setSearchError]=useState('')
  const [selected,setSelected]=useState(member||null),[name,setName]=useState(member?.display_name||''),[position,setPosition]=useState(initialPosition),[label,setLabel]=useState('')
  const [edges,setEdges]=useState(null),[edgeError,setEdgeError]=useState(''),[editingEdge,setEditingEdge]=useState(null),[edgeLabel,setEdgeLabel]=useState('')
  const searchController=useRef(null)
  const edit=Boolean(member)
  useEffect(()=>()=>searchController.current?.abort(),[])
  useEffect(()=>{
    if(!edit)return
    const controller=new AbortController();setEdges(null);setEdgeError('')
    fetchConnections(structureId,member.character_id,{token,signal:controller.signal}).then(r=>{if(!controller.signal.aborted)setEdges(r.items)}).catch(e=>{if(!controller.signal.aborted)setEdgeError(e.message)})
    return()=>controller.abort()
  },[structureId,member?.character_id,token,edit])
  async function search(value,p=1){
    const clean=value.trim();searchController.current?.abort();setSearched(clean);setPage(p);setData(null);setSearchError('');setLoading(false)
    if(!clean)return
    const controller=new AbortController();searchController.current=controller;setLoading(true)
    try{const result=await searchStructureCharacters({search:clean,structure_id:structureId,page:p,token,signal:controller.signal});if(!controller.signal.aborted)setData(result)}
    catch(e){if(!controller.signal.aborted)setSearchError(e.message)}finally{if(!controller.signal.aborted)setLoading(false)}
  }
  const valid=selected&&name.trim()&&(edit||!anchor||label.trim())
  const submit=()=>{if(valid&&!busy)onSubmit({character_id:selected.character_id,display_name:name.trim(),...(edit||!anchor?{}:{anchor_id:anchor.character_id,position,label:label.trim()})})}
  return <div role="dialog" aria-modal="true" aria-label={text(edit?'edit':'addMember')} className="fixed inset-0 z-[210] flex items-center justify-center bg-black/40 p-4"><div className="max-h-[90dvh] w-full max-w-md space-y-4 overflow-y-auto rounded-2xl bg-white p-4 text-[#171923] shadow-lg">
    <header className="flex items-center justify-between"><h2 className="font-semibold">{text(edit?'edit':'addMember')}</h2><button type="button" onClick={onClose} disabled={busy} aria-label={text('cancel')} className="p-2"><X size={20}/></button></header>
    {anchor&&<p className="text-sm text-gray-500">{text('connectTo')}: {anchor.display_name}</p>}
    {!edit&&!selected&&<><form className="flex gap-2" onSubmit={e=>{e.preventDefault();void search(query)}}><input autoFocus className={inputClass} aria-label={text('search')} placeholder={text('search')} value={query} onChange={e=>{setQuery(crTrimTo(e.target.value,200));searchController.current?.abort();setData(null);setSearched('');setLoading(false);setSearchError('')}}/><button type="submit" disabled={!query.trim()||loading||busy} className="rounded-xl border px-3 disabled:opacity-40" aria-label={text('search')}><Search size={20}/></button></form>
      {loading&&<p role="status" className="text-sm">{text('loading')}</p>}{searchError&&<p role="alert" className="text-sm text-red-600">{searchError}</p>}
      {data&&<><div className="space-y-1">{data.items.map(row=><button type="button" key={row.character_id} onClick={()=>{setSelected(row);setName(row.name)}} className="flex w-full items-center gap-3 rounded-lg p-2 text-left hover:bg-gray-50"><MemberAvatar member={row}/><span className="min-w-0 break-words text-sm">{row.name}</span></button>)}{!data.items.length&&<p className="text-sm text-gray-500">{text('noResults')}</p>}</div><div className="flex justify-between text-sm"><button type="button" disabled={page===1} onClick={()=>search(searched,page-1)}>{text('previous')}</button><span>{page}</span><button type="button" disabled={!data.has_more} onClick={()=>search(searched,page+1)}>{text('next')}</button></div></>}
    </>}
    {selected&&<><div className="flex items-center gap-3"><MemberAvatar member={selected}/><p className="min-w-0 flex-1 break-words text-sm font-semibold">{selected.name||selected.display_name}</p>{!edit&&<button type="button" disabled={busy} onClick={()=>{setSelected(null);setName('');setData(null)}} className="text-sm text-[#7945E7]">{text('change')}</button>}</div><label className="block space-y-1 text-sm"><span>{text('displayName')}</span><input className={inputClass} value={name} disabled={busy} onChange={e=>setName(crTrimTo(e.target.value,200))}/></label>
      {!edit&&anchor&&<><fieldset disabled={busy} className="space-y-2"><legend className="text-sm font-medium">{text('position')}</legend><div className="grid grid-cols-2 gap-2">{['same','below'].map(v=><label key={v} className={`flex items-center gap-2 rounded-xl border p-3 text-sm ${position===v?'border-[#F6B800]':'border-[#E5E1EA]'}`}><input type="radio" name="cr-position" checked={position===v} onChange={()=>setPosition(v)}/>{text(v)}</label>)}</div></fieldset><div className="space-y-1 text-sm"><p>{text('relationship')}</p><RelationshipLabelPicker value={label} onChange={setLabel} token={token} disabled={busy} ariaLabel={text('relationship')}/><p className="text-xs text-gray-500">{name} → {anchor.display_name}</p></div></>}
      <button type="button" disabled={!valid||busy} onClick={submit} className="w-full rounded-xl bg-[#171923] p-3 font-semibold text-white disabled:opacity-50">{text(busy?'loading':edit?'save':'addMember')}</button>
    </>}
    {edit&&<>{member.available&&(onConnect||onMove)&&<div className="grid grid-cols-2 gap-2">{onConnect&&<button type="button" disabled={busy} onClick={()=>onConnect(member)} className="rounded-xl border p-2 text-sm">{km?'ភ្ជាប់សមាជិកដែលមានស្រាប់':'Connect Existing Member'}</button>}{onMove&&<button type="button" disabled={busy} onClick={()=>onMove(member)} className="rounded-xl border p-2 text-sm">{km?'ផ្លាស់ទីតួអង្គ':'Move Position'}</button>}</div>}<section className="space-y-2 border-t pt-3"><h3 className="text-sm font-semibold">{text('connections')}</h3>{!edges&&!edgeError&&<p className="text-xs">{text('loading')}</p>}{edgeError&&<p className="text-xs text-red-600">{edgeError}</p>}{edges?.map(edge=><div key={edge.id} className="space-y-1 rounded-lg border p-2 text-sm">{editingEdge===edge.id?<><RelationshipLabelPicker value={edgeLabel} onChange={setEdgeLabel} token={token} disabled={busy} ariaLabel={text('relationship')}/><button type="button" disabled={busy||!edgeLabel.trim()} className="mr-3 text-[#7945E7]" onClick={()=>onEditEdge(edge,edgeLabel.trim())}>{text('save')}</button><button type="button" disabled={busy} onClick={()=>setEditingEdge(null)}>{text('cancel')}</button></>:<><p className="break-words font-medium">{edge.label} · {text(edge.position)}</p><p className="text-xs text-gray-500">{text(edge.target_id===member.character_id?'incoming':'outgoing')}</p><button type="button" disabled={busy} className="mr-3 text-[#7945E7]" onClick={()=>{setEditingEdge(edge.id);setEdgeLabel(edge.label)}}>{text('edit')}</button><button type="button" disabled={busy} className="text-red-600" onClick={()=>onRemoveEdge(edge)}>{text('delete')}</button></>}</div>)}</section><button type="button" disabled={busy} onClick={onRemove} className="w-full rounded-xl border border-red-200 p-2 text-sm text-red-600">{text('removeMember')}</button></>}
    {error&&<p role="alert" className="break-words text-sm text-red-600">{error}</p>}
  </div></div>
}
