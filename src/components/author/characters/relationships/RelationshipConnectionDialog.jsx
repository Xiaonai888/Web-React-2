import { useEffect, useRef, useState } from 'react'
import { Search, X } from 'lucide-react'
import { getDisplayLanguageId, useDisplayTranslation } from '../../../../utils/displayLanguage'
import { crTrimTo } from '../../../../utils/characterRelationshipRules'
import { fetchOwnerGraph, fetchConnections } from '../../../../services/characterRelationships.service'
import { MemberAvatar } from './RelationshipMemberList'
import RelationshipLabelPicker from './RelationshipLabelPicker'
const strings={en:['Connect Existing Member','Move Position','Search members','New anchor','Keep all old connections','Replace incoming connection','Move outgoing branch too','Only compatible levels can be connected.','Other connections are preserved; incompatible moves are rejected.','Confirm','Choose an existing member','No matching members.','Replace only the selected incoming connection?','Selected member is no longer available. Refresh and retry.'],km:['ភ្ជាប់សមាជិកដែលមានស្រាប់','ផ្លាស់ទីតួអង្គ','ស្វែងរកសមាជិក','តួអង្គយោងថ្មី','រក្សាខ្សែចាស់ទាំងអស់','ជំនួសខ្សែចូល','ផ្លាស់ទីសាខាខាងក្រោមផង','អាចភ្ជាប់បានតែជំនាន់ដែលស្របគ្នា។','រក្សាខ្សែផ្សេងៗទាំងអស់។ ប្រព័ន្ធបដិសេធទីតាំងដែលផ្ទុយគ្នា។','បញ្ជាក់','ជ្រើសរើសសមាជិកដែលមានស្រាប់','រកមិនឃើញសមាជិក។','ជំនួសតែខ្សែចូលដែលបានជ្រើសរើស?','សមាជិកមិនអាចប្រើបាន។ សូមផ្ទុកឡើងវិញ។']}
const input='w-full min-w-0 rounded-xl border border-[#E5E1EA] bg-white px-3 py-2.5 text-sm'
export default function RelationshipConnectionDialog({localGraph,structureId,member,kind,revision,token,busy,error,text,onClose,onSubmit}){
  useDisplayTranslation();const s=strings[getDisplayLanguageId()]||strings.en,move=kind==='move'
  const [query,setQuery]=useState(''),[applied,setApplied]=useState(''),[page,setPage]=useState(1),[data,setData]=useState(null),[loading,setLoading]=useState(false),[searchError,setSearchError]=useState(''),[selected,setSelected]=useState(null)
  const [position,setPosition]=useState('below'),[label,setLabel]=useState(''),[includeBranch,setIncludeBranch]=useState(true),[replaceId,setReplaceId]=useState(''),[incoming,setIncoming]=useState(null),[edgeError,setEdgeError]=useState('')
  const controller=useRef(null)
  useEffect(()=>()=>controller.current?.abort(),[])
  useEffect(()=>{
    if(!move)return;if(localGraph){setIncoming(localGraph.connections.filter(e=>e.target_id===member.character_id));return}const c=new AbortController();setIncoming(null);setEdgeError('')
    fetchConnections(structureId,member.character_id,{token,signal:c.signal}).then(r=>{if(!c.signal.aborted){if(r.revision!==revision)throw new Error(text('refreshConflict'));setIncoming(r.items.filter(e=>e.target_id===member.character_id))}}).catch(e=>{if(!c.signal.aborted)setEdgeError(e.message)})
    return()=>c.abort()
  },[move,structureId,member.character_id,token,revision,localGraph])
  async function search(value,p=1){
    controller.current?.abort();const clean=value.trim();setApplied(clean);setPage(p);setData(null);setSearchError('');setLoading(false);if(!clean)return
    if(localGraph){const rows=localGraph.items.filter(x=>x.available&&x.character_id!==member.character_id&&x.display_name.toLowerCase().includes(clean.toLowerCase()));setData({items:rows.slice((p-1)*10,p*10),has_more:rows.length>p*10});return}
    const c=new AbortController();controller.current=c;setLoading(true)
    try{const r=await fetchOwnerGraph(structureId,{search:clean,page:p,known_ids:[]},{token,signal:c.signal});if(!c.signal.aborted){if(r.structure?.revision!==revision)throw new Error(text('refreshConflict'));setData({...r,items:r.items.filter(x=>x.available&&x.character_id!==member.character_id)})}}
    catch(e){if(!c.signal.aborted)setSearchError(e.message)}finally{if(!c.signal.aborted)setLoading(false)}
  }
  const allowed=move?['same','below']:selected?selected.level===member.level?['same']:selected.level===member.level+1?['below']:[]:[]
  function choose(row){setSelected(row);if(!move)setPosition(row.level===member.level?'same':'below')}
  const valid=selected&&allowed.includes(position)&&label.trim()&&(!move||incoming!==null)&&member.available
  function submit(){if(!valid||busy)return;if(move&&replaceId&&!window.confirm(s[12]))return
    onSubmit({character_id:move?member.character_id:selected.character_id,anchor_id:move?selected.character_id:member.character_id,position,label:label.trim(),...(move?{replace_connection_id:replaceId||null,include_branch:includeBranch}:{})})
  }
  return <div role="dialog" aria-modal="true" aria-label={s[move?1:0]} className="fixed inset-0 z-[210] flex items-center justify-center bg-black/40 p-4"><div className="max-h-[90dvh] w-full max-w-md space-y-4 overflow-y-auto rounded-2xl bg-white p-4 text-[#171923] shadow-lg">
    <header className="flex items-center justify-between"><h2 className="font-semibold">{s[move?1:0]}</h2><button type="button" disabled={busy} onClick={onClose} aria-label={text('cancel')} className="p-2"><X size={20}/></button></header>
    <div className="flex items-center gap-2"><MemberAvatar member={member}/><div><p className="break-words font-medium">{member.display_name}</p><p className="text-xs text-gray-500">{text('level')} {member.level+1}</p></div></div>
    {!member.available&&<p className="text-sm text-red-600">{s[13]}</p>}
    {!selected?<><form className="flex gap-2" onSubmit={e=>{e.preventDefault();void search(query)}}><input autoFocus className={input} aria-label={s[2]} placeholder={s[2]} value={query} disabled={busy} onChange={e=>{controller.current?.abort();setQuery(crTrimTo(e.target.value,100));setData(null);setLoading(false);setSearchError('')}}/><button type="submit" disabled={busy||loading||!query.trim()} aria-label={s[2]} className="rounded-xl border px-3"><Search size={18}/></button></form>
      {loading&&<p className="text-xs text-gray-500">{text('loading')}</p>}{searchError&&<p role="alert" className="text-sm text-red-600">{searchError}</p>}{data&&<><div className="space-y-1">{data.items.map(row=><button type="button" key={row.character_id} className="flex w-full items-center gap-2 rounded-lg border p-2 text-left" onClick={()=>choose(row)}><MemberAvatar member={row}/><span className="min-w-0 flex-1 break-words text-sm">{row.display_name}</span><span className="text-xs text-gray-500">{text('level')} {row.level+1}</span></button>)}{!data.items.length&&<p className="text-sm text-gray-500">{s[11]}</p>}</div><div className="flex justify-between text-sm"><button type="button" disabled={page===1||loading} onClick={()=>search(applied,page-1)}>{text('previous')}</button><span>{page}</span><button type="button" disabled={!data.has_more||loading} onClick={()=>search(applied,page+1)}>{text('next')}</button></div></>}</>:<><p className="text-sm text-gray-500">{s[move?3:10]}</p><div className="flex items-center gap-2"><MemberAvatar member={selected}/><span className="min-w-0 flex-1 break-words text-sm">{selected.display_name} · {text('level')} {selected.level+1}</span><button type="button" disabled={busy} className="text-sm text-[#7945E7]" onClick={()=>{setSelected(null);setData(null)}}>{text('change')}</button></div>
      <fieldset disabled={busy} className="space-y-1"><legend className="text-sm">{text('position')}</legend><div className="grid grid-cols-2 gap-2">{['same','below'].map(v=><label key={v} className="flex items-center gap-2 rounded-xl border p-2 text-sm"><input type="radio" name="cr-connect-position" disabled={!allowed.includes(v)} checked={position===v&&allowed.includes(v)} onChange={()=>setPosition(v)}/>{text(v)}</label>)}</div></fieldset>
      {!allowed.length&&<p className="text-xs text-red-600">{s[7]}</p>}
      <p className="text-sm">{text('relationship')}</p><p className="break-words text-xs text-gray-500">{move?member.display_name:selected.display_name} → {move?selected.display_name:member.display_name}</p><RelationshipLabelPicker value={label} onChange={setLabel} token={token} disabled={busy} ariaLabel={text('relationship')}/>
      {move&&<><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={includeBranch} disabled={busy} onChange={e=>setIncludeBranch(e.target.checked)}/>{s[6]}</label>{edgeError&&<p role="alert" className="text-xs text-red-600">{edgeError}</p>}{!incoming&&!edgeError&&<p className="text-xs">{text('loading')}</p>}{incoming&&<label className="block space-y-1 text-sm"><span>{s[5]}</span><select className={input} value={replaceId} disabled={busy} onChange={e=>setReplaceId(e.target.value)}><option value="">{s[4]}</option>{incoming.map(edge=><option value={edge.id} key={edge.id}>{edge.label} · {text(edge.position)} · {edge.source_id.slice(0,8)}</option>)}</select></label>}<p className="text-xs text-gray-500">{s[8]}</p></>}
      <button type="button" disabled={!valid||busy} className="w-full rounded-xl bg-[#171923] p-3 font-semibold text-white disabled:opacity-40" onClick={submit}>{busy?text('loading'):s[9]}</button></>}
    {error&&<p role="alert" className="break-words text-sm text-red-600">{error}</p>}
  </div></div>
}
