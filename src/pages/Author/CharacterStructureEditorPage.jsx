import { useEffect, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { ChevronLeft, Plus, Network, List } from 'lucide-react'
import { useAuthorPageFooterVisibility } from '../../components/AuthorPageFooterShell'
import { CharacterAccountNotice, useCharacterSessionKey } from '../../components/events/CharacterAccountGate'
import { getAuthToken } from '../../config/api'
import { getReaderSessionIdentity, isActiveReaderSession } from '../../utils/readerActiveAccount'
import { getDisplayLanguageId, useDisplayTranslation } from '../../utils/displayLanguage'
import { CR_PATH, CR_POLICY, crEditorPath, crId, crRequestId, crText, crTrimTo } from '../../utils/characterRelationshipRules'
import * as api from '../../services/characterRelationships.service'
import CharacterRelationshipGraph from '../../components/author/characters/relationships/CharacterRelationshipGraph'
import RelationshipMemberList from '../../components/author/characters/relationships/RelationshipMemberList'
import RelationshipMemberDialog from '../../components/author/characters/relationships/RelationshipMemberDialog'
import RelationshipConnectionDialog from '../../components/author/characters/relationships/RelationshipConnectionDialog'
import RelationshipSlotPurchase, { readPendingRelationshipPurchase } from '../../components/author/characters/relationships/RelationshipSlotPurchase'
const en={newStructure:'Create Structure',structureName:'Structure Name',save:'Save',level:'Level',addMember:'Add Member',emptyMembers:'No members yet. Add the first character.',search:'Search character name',noResults:'No characters found.',change:'Change',displayName:'Display Name',connectTo:'Connect to',position:'Position',same:'Same Level',below:'Below',relationship:'Relationship (selected character relative to anchor)',unavailable:'Character unavailable',connections:'Connections',incoming:'This character is the target',outgoing:'This character is the source',removeMember:'Remove Member',removeConfirm:'Remove this member and its connections? The original character will not be deleted.',edgeConfirm:'Remove this connection?',selectAnchor:'Choose + beside a member to add a connected character.',leave:'Discard unsaved changes?',saved:'Saved',draftError:'Local draft unavailable. Check browser storage.',retryCreate:'Creation not confirmed. Retry the same request.',list:'List',refreshConflict:'Refresh to load the latest version before editing again.'}
const km={newStructure:'បង្កើតរចនាសម្ព័ន្ធ',structureName:'ឈ្មោះរចនាសម្ព័ន្ធ',save:'រក្សាទុក',level:'ជំនាន់',addMember:'បន្ថែមសមាជិក',emptyMembers:'មិនទាន់មានសមាជិក។ បន្ថែមតួអង្គដំបូង។',search:'ស្វែងរកឈ្មោះតួអង្គ',noResults:'រកមិនឃើញតួអង្គ។',change:'ប្តូរ',displayName:'ឈ្មោះបង្ហាញ',connectTo:'ភ្ជាប់ទៅ',position:'ទីតាំង',same:'ស្មើគ្នា',below:'ខាងក្រោម',relationship:'ទំនាក់ទំនង (តួថ្មីធៀបនឹងតួដែលភ្ជាប់)',unavailable:'តួអង្គមិនអាចប្រើបាន',connections:'ខ្សែទំនាក់ទំនង',incoming:'តួអង្គនេះជាគោលដៅ',outgoing:'តួអង្គនេះជាប្រភព',removeMember:'ដកសមាជិក',removeConfirm:'ដកសមាជិក និងខ្សែទំនាក់ទំនង? តួអង្គដើមមិនត្រូវបានលុបទេ។',edgeConfirm:'លុបខ្សែទំនាក់ទំនងនេះ?',selectAnchor:'ចុច + នៅជាប់សមាជិកដើម្បីបន្ថែមតួអង្គភ្ជាប់។',leave:'បោះបង់ការកែដែលមិនទាន់រក្សាទុក?',saved:'បានរក្សាទុក',draftError:'មិនអាចរក្សាព្រាងក្នុងឧបករណ៍។ សូមពិនិត្យ Storage។',retryCreate:'ការបង្កើតមិនទាន់បញ្ជាក់។ សាកសំណើដដែល។',list:'បញ្ជី',refreshConflict:'ផ្ទុកទិន្នន័យចុងក្រោយមុនកែបន្ត។'}
const inputClass='w-full rounded-xl border border-[#E5E1EA] bg-white px-3 py-2.5 text-sm'
function readDraft(key){try{const d=JSON.parse(localStorage.getItem(key)||'null');return d&&typeof d.name==='string'&&['private','public'].includes(d.visibility)&&(!d.request_id||crId(d.request_id))?d:null}catch{return null}}
export default function CharacterStructureEditorPage(){
  useAuthorPageFooterVisibility(false);const session=useCharacterSessionKey();const {id}=useParams();return session?<Editor key={`${session}:${id||'new'}`} routeId={id}/>:<main className="p-4"><CharacterAccountNotice/></main>
}
function Editor({routeId}){
  const navigate=useNavigate();useDisplayTranslation();const lang=getDisplayLanguageId(),base=crText(lang),dict=['km','kh'].includes(String(lang).toLowerCase())?km:en,text=k=>dict[k]||base(k)
  const token=useRef(getAuthToken()).current, id=routeId==='new'||!routeId?null:routeId
  const draftKey=`shadow_cr_editor_v1:${encodeURIComponent(getReaderSessionIdentity(token)?.userId||'')}:new`
  const [draft,setDraft]=useState(()=>id?{name:'',visibility:'private'}:readDraft(draftKey)||{name:'',visibility:'private'})
  const [structure,setStructure]=useState(null),[data,setData]=useState(null),[page,setPage]=useState(1),[reload,setReload]=useState(0),[loading,setLoading]=useState(Boolean(id)),[busy,setBusy]=useState(false),[error,setError]=useState(''),[dialog,setDialog]=useState(null),[purchase,setPurchase]=useState(false),[status,setStatus]=useState('')
  const [mode,setMode]=useState('structure'),[metaConflict,setMetaConflict]=useState(false),[leaveOpen,setLeaveOpen]=useState(false)
  const locked=useRef(false),alive=useRef(false),metaBase=useRef(null),draftRef=useRef(draft)
  draftRef.current=draft
  const conflictCopy=dict===km?['ឈ្មោះ ឬសិទ្ធិមើលត្រូវបានកែពីឧបករណ៍ផ្សេង។ សូមប្រើទិន្នន័យចុងក្រោយ មុនកែឡើងវិញ។','ប្រើទិន្នន័យចុងក្រោយ','ការកែប្រែមិនទាន់រក្សាទុក','បោះបង់ការកែប្រែ']:['Name or visibility changed in another session. Load the latest values before editing again.','Use latest values','Unsaved changes','Discard']
  useEffect(()=>{alive.current=true;return()=>{alive.current=false}},[])
  useEffect(()=>{
    if(!id)return
    if(!crId(id)){setError(text('failed'));setLoading(false);return}
    const controller=new AbortController();setLoading(true);setError('');setData(null)
    api.fetchStructure(id,{token,signal:controller.signal}).then(async r=>{
      const members=await api.fetchMembers(id,{token,page,signal:controller.signal});if(controller.signal.aborted)return
      if(r.structure.revision!==members.revision)throw new Error(text('refreshConflict'))
      const latest={name:r.structure.name,visibility:r.structure.visibility},previous=metaBase.current,local=draftRef.current
      const equal=(a,b)=>a&&b&&a.name===b.name&&a.visibility===b.visibility
      // A clean editor follows the server. Never rebase dirty metadata over a remote change silently.
      if(!previous||equal(local,previous)||equal(local,latest)){draftRef.current=latest;setDraft(latest);setMetaConflict(false)}
      else if(!equal(previous,latest))setMetaConflict(true)
      metaBase.current=latest
      setStructure(r.structure);setData(members)
      if(!members.items.length&&page>1)setPage(p=>Math.max(1,p-1))
    }).catch(e=>{if(!controller.signal.aborted)setError(e.message)}).finally(()=>{if(!controller.signal.aborted)setLoading(false)})
    return()=>controller.abort()
  },[id,page,reload,token])
  const dirty=id?Boolean(structure&&(draft.name!==structure.name||draft.visibility!==structure.visibility)):Boolean(draft.name.trim()||draft.visibility!=='private')
  useEffect(()=>{if(!id&&isActiveReaderSession(token)){try{localStorage.setItem(draftKey,JSON.stringify(draft))}catch{}}},[draft,id,token,draftKey])
  useEffect(()=>{if(!dirty)return;const prevent=e=>{e.preventDefault();e.returnValue=''};window.addEventListener('beforeunload',prevent);return()=>window.removeEventListener('beforeunload',prevent)},[dirty])
  function back(){if(busy)return;if(dirty&&!(!id&&draft.request_id)){setLeaveOpen(true);return}navigate(CR_PATH)}
  function discardAndLeave(){
    if(busy||(!id&&draft.request_id))return
    if(!id){try{localStorage.removeItem(draftKey)}catch{setError(text('draftError'));setLeaveOpen(false);return}}
    navigate(CR_PATH)
  }
  function useLatest(){if(!structure||busy)return;const latest={name:structure.name,visibility:structure.visibility};draftRef.current=latest;setDraft(latest);setMetaConflict(false);setError('')}
  const refresh=()=>setReload(x=>x+1)
  async function run(fn,done){if(locked.current||!isActiveReaderSession(token))return;locked.current=true;setBusy(true);setError('');setStatus('');try{const r=await fn();if(alive.current&&isActiveReaderSession(token))done(r)}catch(e){if(alive.current)setError(e.message||text('failed'))}finally{locked.current=false;if(alive.current)setBusy(false)}}
  function save(leaveAfter=false){if(!draft.name.trim()||loading||busy||metaConflict)return
    if(!id){void run(async()=>{const payload={name:draft.name.trim(),visibility:draft.visibility,request_id:draft.request_id||crRequestId()};try{localStorage.setItem(draftKey,JSON.stringify(payload));setDraft(payload)}catch{throw new Error(text('draftError'))}return api.createStructure(payload,{token})},r=>{try{localStorage.removeItem(draftKey)}catch{};navigate(leaveAfter?CR_PATH:crEditorPath(r.id),{replace:true})});return}
    if(!structure||!data||!dirty)return
    void run(()=>api.updateStructure(id,{name:draft.name.trim(),visibility:draft.visibility,revision:structure.revision},{token}),r=>{const clean={name:draft.name.trim(),visibility:draft.visibility};metaBase.current=clean;draftRef.current=clean;setDraft(clean);setMetaConflict(false);setStructure(s=>({...s,...clean,revision:r.revision}));setStatus(text('saved'));if(leaveAfter)navigate(CR_PATH);else refresh()})
  }
  const pending=id&&readPendingRelationshipPurchase('member',id,token),full=data&&data.used>=data.limit,hard=full&&data.limit>=CR_POLICY.maxMembers
  function openAdd(anchor,position='below'){if(!data||loading||busy)return;if(pending||(full&&!hard)){setPurchase(true);return}if(hard)return;setError('');setDialog({anchor,position})}
  function openConnection(member,kind){if(!structure||!data||busy||loading||!member?.available)return;setError('');setDialog({member,kind})}
  function mutate(fn){if(!structure||!data)return;void run(()=>fn(structure.revision),()=>{setDialog(null);setStatus(text('saved'));refresh()})}
  return <main className="min-h-screen bg-white text-[#171923]"><div className="mx-auto max-w-[640px] space-y-4 px-4 pb-8">
    <header className="-ml-3 flex min-h-14 items-center gap-2"><button type="button" onClick={back} disabled={busy} aria-label={text('back')} className="flex h-10 w-10 items-center justify-center rounded-full"><ChevronLeft size={26}/></button><h1 className="min-w-0 flex-1 break-words text-xl font-bold">{id?structure?.name||text('edit'):text('newStructure')}</h1></header>
    {loading&&<p role="status" className="text-sm text-gray-500">{text('loading')}</p>}
    {(!id||structure)&&<section className="space-y-3"><label className="block space-y-1 text-sm"><span>{text('structureName')} *</span><input className={inputClass} value={draft.name} disabled={busy||loading||(!id&&Boolean(draft.request_id))} onChange={e=>setDraft(d=>({...d,name:crTrimTo(e.target.value,200)}))}/></label><fieldset disabled={busy||loading||(!id&&Boolean(draft.request_id))}><legend className="mb-1 text-sm">{text('private')} / {text('public')}</legend><div className="grid grid-cols-2 gap-2">{['private','public'].map(v=><label key={v} className="flex items-center gap-2 rounded-xl border p-3 text-sm"><input type="radio" name="cr-visibility" checked={draft.visibility===v} onChange={()=>setDraft(d=>({...d,visibility:v}))}/>{text(v)}</label>)}</div></fieldset>
    {!id&&draft.request_id&&<p className="text-xs text-amber-700">{text('retryCreate')}</p>}<button type="button" disabled={busy||loading||metaConflict||!draft.name.trim()||(id&&(!dirty||!data))} onClick={()=>save()} className="w-full rounded-xl bg-[#171923] p-3 font-semibold text-white disabled:opacity-40">{text(busy?'loading':'save')}</button></section>}
    {metaConflict&&<div role="alert" className="space-y-2 rounded-xl border border-amber-300 p-3 text-sm text-amber-800"><p>{conflictCopy[0]}</p><button type="button" onClick={useLatest} disabled={busy||loading} className="font-medium underline">{conflictCopy[1]}</button></div>}
    {leaveOpen&&<div role="dialog" aria-modal="true" aria-label={conflictCopy[2]} className="fixed inset-0 z-[220] flex items-center justify-center bg-black/40 p-4"><div className="w-full max-w-sm space-y-3 rounded-2xl bg-white p-4 shadow-lg"><h2 className="font-semibold">{conflictCopy[2]}</h2><button type="button" disabled={busy||loading||metaConflict||!draft.name.trim()||(id&&!data)} onClick={()=>{setLeaveOpen(false);save(true)}} className="w-full rounded-xl bg-[#171923] p-3 text-sm font-semibold text-white disabled:opacity-40">{text('save')}</button><button type="button" disabled={busy||(!id&&Boolean(draft.request_id))} onClick={discardAndLeave} className="w-full rounded-xl border p-3 text-sm text-red-600 disabled:opacity-40">{conflictCopy[3]}</button><button type="button" onClick={()=>setLeaveOpen(false)} disabled={busy} className="w-full rounded-xl border p-3 text-sm">{text('cancel')}</button></div></div>}
    {data&&<><div className="flex items-center justify-between border-t pt-3"><h2 className="font-semibold">{text('members')}</h2><span className="text-sm text-gray-500">{data.used} / {data.limit} {text('members')}</span></div>
      {(!data.used||full||pending)&&<button type="button" disabled={busy||loading||(hard&&!pending)} onClick={()=>openAdd(null)} className="flex w-full items-center justify-center gap-2 rounded-xl border p-3 font-medium disabled:opacity-40"><Plus size={18}/>{pending?text('retryPurchase'):hard?text('limit'):text('addMember')}{full&&!hard&&!pending&&<><img src="/assets/Icons/Diamond.svg" alt="" className="h-5 w-5"/>1</>}</button>}
      <nav className="grid grid-cols-2 border-b" aria-label="Editor view">{[['structure',Network,base('relationships')],['list',List,text('list')]].map(([key,Icon,label])=><button key={key} type="button" disabled={busy||loading} aria-pressed={mode===key} onClick={()=>setMode(key)} className={`flex items-center justify-center gap-2 border-b-2 p-3 text-sm ${mode===key?'border-[#7945E7] text-[#7945E7]':'border-transparent text-gray-500'}`}><Icon size={18}/>{key==='structure'?(dict===km?'រចនាសម្ព័ន្ធ':'Structure'):label}</button>)}</nav>
      {mode==='structure'?<CharacterRelationshipGraph id={id} mode="owner" token={token} revision={structure.revision} disabled={busy||loading} onRefresh={refresh} onAdd={openAdd} onEdit={member=>{setError('');setDialog({member})}} onConnect={member=>openConnection(member,'connect')} onMove={member=>openConnection(member,'move')}/>:<>{!!data.used&&<p className="text-xs text-gray-500">{text('selectAnchor')}</p>}
      <RelationshipMemberList data={data} page={page} onPage={setPage} onAdd={openAdd} onEdit={member=>{setError('');setDialog({member})}} disabled={busy||loading} text={text}/></>}</>}
    {status&&<p role="status" className="text-sm text-green-700">{status}</p>}{error&&!dialog&&<div role="alert" className="space-y-2 text-sm text-red-600"><p>{error}</p>{id&&<button type="button" onClick={refresh} disabled={busy} className="underline">{text('refresh')}</button>}</div>}
    {dialog?.kind&&structure&&<RelationshipConnectionDialog structureId={id} member={dialog.member} kind={dialog.kind} revision={structure.revision} token={token} busy={busy} error={error} text={text} onClose={()=>{setDialog(null);setError('')}} onSubmit={body=>mutate(revision=>dialog.kind==='move'?api.moveMember(id,dialog.member.character_id,{...body,revision},{token}):api.addConnection(id,{...body,revision},{token}))}/>}
    {dialog&&!dialog.kind&&<RelationshipMemberDialog structureId={id} token={token} anchor={dialog.anchor} initialPosition={dialog.position} member={dialog.member} busy={busy} error={error} text={text} onClose={()=>{setDialog(null);setError('')}} onSubmit={body=>mutate(revision=>dialog.member?api.editMember(id,dialog.member.character_id,{display_name:body.display_name,revision},{token}):api.addMember(id,{...body,revision},{token}))} onRemove={()=>{if(window.confirm(text('removeConfirm')))mutate(revision=>api.removeMember(id,dialog.member.character_id,{revision},{token}))}} onConnect={member=>openConnection(member,'connect')} onMove={member=>openConnection(member,'move')} onEditEdge={(edge,label)=>mutate(revision=>api.editConnection(id,edge.id,{label,revision},{token}))} onRemoveEdge={edge=>{if(window.confirm(text('edgeConfirm')))mutate(revision=>api.removeConnection(id,edge.id,{revision},{token}))}}/>}
    {purchase&&<RelationshipSlotPurchase kind="member" structureId={id} text={text} onClose={()=>setPurchase(false)} onPurchased={()=>{setPurchase(false);refresh()}} onFreeSlotAvailable={()=>{setPurchase(false);refresh()}}/>}
  </div></main>
}
