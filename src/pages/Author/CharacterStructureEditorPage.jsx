import { useEffect, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useAuthorPageFooterVisibility } from '../../components/AuthorPageFooterShell'
import { CharacterAccountNotice, useCharacterSessionKey } from '../../components/events/CharacterAccountGate'
import { getAuthToken } from '../../config/api'
import { getReaderSessionIdentity, isActiveReaderSession } from '../../utils/readerActiveAccount'
import { getDisplayLanguageId, useDisplayTranslation } from '../../utils/displayLanguage'
import { CR_PATH, CR_POLICY, crEditorPath, crId, crRequestId, crText, crTrimTo } from '../../utils/characterRelationshipRules'
import * as api from '../../services/characterRelationships.service'
import CharacterRelationshipGraph from '../../components/author/characters/relationships/CharacterRelationshipGraph'
import RelationshipWorkspaceControls, { WorkspaceSheet } from '../../components/author/characters/relationships/RelationshipWorkspaceControls'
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
  const navigate=useNavigate();useDisplayTranslation();const lang=getDisplayLanguageId(),base=crText(lang),dict=['km','kh'].includes(String(lang).toLowerCase())?km:en,text=k=>dict[k]||workspaceCopy[k]||base(k)
  const workspaceCopy=dict===km?{structure:'រចនាសម្ព័ន្ធ',addShort:'បន្ថែម',searchShort:'ស្វែងរក',tools:'ឧបករណ៍',details:'ព័ត៌មានរចនាសម្ព័ន្ធ',done:'រួចរាល់',saveTitle:'រក្សាទុករចនាសម្ព័ន្ធ',local:'មិនទាន់រក្សាទុក',choose:'ជ្រើសតួអង្គដើម្បីភ្ជាប់',createFirst:'រក្សាទុកឈ្មោះជាមុន ដើម្បីបន្ថែមសមាជិក។'}:{structure:'Structure',addShort:'Add',searchShort:'Search',tools:'Tools',details:'Structure information',done:'Done',saveTitle:'Save structure',local:'Unsaved',choose:'Choose a member to connect to',createFirst:'Save the structure name first to add members.'}
  const token=useRef(getAuthToken()).current, id=routeId==='new'||!routeId?null:routeId
  const draftKey=`shadow_cr_editor_v1:${encodeURIComponent(getReaderSessionIdentity(token)?.userId||'')}:new`
  const [draft,setDraft]=useState(()=>id?{name:'',visibility:'private'}:readDraft(draftKey)||{name:'',visibility:'private'})
  const [structure,setStructure]=useState(null),[data,setData]=useState(null),[page,setPage]=useState(1),[reload,setReload]=useState(0),[loading,setLoading]=useState(Boolean(id)),[busy,setBusy]=useState(false),[error,setError]=useState(''),[dialog,setDialog]=useState(null),[purchase,setPurchase]=useState(false),[status,setStatus]=useState('')
  const [mode,setMode]=useState('structure'),[metaConflict,setMetaConflict]=useState(false),[leaveOpen,setLeaveOpen]=useState(false)
  const [panel,setPanel]=useState(''),[saveVisibility,setSaveVisibility]=useState('private'),[leaveAfterSave,setLeaveAfterSave]=useState(false)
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
  function openSave(leaveAfter=false){setSaveVisibility(draft.visibility);setLeaveAfterSave(leaveAfter);setPanel('save')}
  function save(leaveAfter=false,visibility=draft.visibility){if(!draft.name.trim()||loading||busy||metaConflict)return
    if(!id){void run(async()=>{const payload={name:draft.name.trim(),visibility:draft.request_id?draft.visibility:visibility,request_id:draft.request_id||crRequestId()};try{localStorage.setItem(draftKey,JSON.stringify(payload));setDraft(payload)}catch{throw new Error(text('draftError'))}return api.createStructure(payload,{token})},r=>{try{localStorage.removeItem(draftKey)}catch{};navigate(leaveAfter?CR_PATH:crEditorPath(r.id),{replace:true})});return}
    if(!structure||!data)return
    if(!dirty&&visibility===structure.visibility){if(leaveAfter)navigate(CR_PATH);return}
    void run(()=>api.updateStructure(id,{name:draft.name.trim(),visibility,revision:structure.revision},{token}),r=>{const clean={name:draft.name.trim(),visibility};metaBase.current=clean;draftRef.current=clean;setDraft(clean);setMetaConflict(false);setStructure(s=>({...s,...clean,revision:r.revision}));setStatus(text('saved'));if(leaveAfter)navigate(CR_PATH);else refresh()})
  }
  const pending=id&&readPendingRelationshipPurchase('member',id,token),full=data&&data.used>=data.limit,hard=full&&data.limit>=CR_POLICY.maxMembers
  function openAdd(anchor,position='below'){if(!data||loading||busy)return;if(pending||(full&&!hard)){setPurchase(true);return}if(hard)return;setError('');setDialog({anchor,position})}
  function openConnection(member,kind){if(!structure||!data||busy||loading||!member?.available)return;setError('');setDialog({member,kind})}
  function mutate(fn){if(!structure||!data)return;void run(()=>fn(structure.revision),()=>{setDialog(null);setStatus(text('saved'));refresh()})}
  function footerAdd(){if(!data||busy||loading)return;if(!data.used||full||pending){openAdd(null);return}setMode('list');setPanel('anchor')}
  function showGraphPanel(value){if(!data)return;setMode('structure');setPanel(value)}
  const changeName=value=>setDraft(d=>({...d,name:crTrimTo(value,200)}))
  return <main className="app-page flex min-h-[100dvh] flex-col bg-white text-[#171923]" style={{paddingBottom:'calc(56px + env(safe-area-inset-bottom, 0px))'}}><div className="mx-auto flex w-full max-w-[900px] flex-1 flex-col px-3">
    <header className="sticky top-0 z-30 flex min-h-14 items-center gap-2 border-b bg-white"><button type="button" onClick={back} disabled={busy} aria-label={text('back')} className="flex h-10 w-9 shrink-0 items-center justify-center"><ChevronLeft size={26}/></button><div className="min-w-0 flex-1"><p className="text-xs font-semibold tabular-nums">{data?.used??structure?.member_count??0} / {data?.limit??structure?.member_limit??100} {text('members')}</p><p role="status" className="text-[10px] text-gray-500">{busy||loading?text('loading'):dirty?text('local'):id?text('saved'):text('local')}</p></div><button type="button" disabled={busy||loading||metaConflict||(id&&!data)||!draft.name.trim()} onClick={()=>openSave()} className="rounded-full bg-[#171923] px-4 py-2 text-xs font-semibold text-white disabled:opacity-40">{text('save')}</button></header>
    {loading&&<p role="status" className="py-2 text-xs text-gray-500">{text('loading')}</p>}
    {(!id||structure)&&<button type="button" disabled={busy||loading||Boolean(!id&&draft.request_id)} onClick={()=>setPanel('details')} className="flex min-h-12 items-center gap-2 border-b text-left"><span className="min-w-0 flex-1 truncate text-sm font-semibold">{draft.name||text('structureName')}</span><ChevronRight size={18} className="shrink-0 text-gray-400"/></button>}
    {!id&&<p className="py-5 text-center text-sm text-gray-500">{draft.request_id?text('retryCreate'):text('createFirst')}</p>}
    {panel==='details'&&<WorkspaceSheet title={text('details')} onClose={()=>setPanel('')}><label className="block space-y-2 text-sm"><span>{text('structureName')} *</span><input autoFocus className={inputClass} value={draft.name} onChange={e=>changeName(e.target.value)} disabled={busy||loading||Boolean(!id&&draft.request_id)}/></label><button type="button" onClick={()=>setPanel('')} className="mt-4 w-full rounded-xl bg-[#171923] p-3 text-sm font-semibold text-white">{text('done')}</button></WorkspaceSheet>}
    {panel==='save'&&<WorkspaceSheet title={text('saveTitle')} onClose={()=>setPanel('')}><fieldset disabled={busy||Boolean(!id&&draft.request_id)} className="space-y-2">{['private','public'].map(v=><label key={v} className="flex items-center gap-2 rounded-xl border p-3 text-sm"><input type="radio" name="cr-visibility" checked={saveVisibility===v} onChange={()=>setSaveVisibility(v)}/>{text(v)}</label>)}</fieldset><button type="button" disabled={busy||loading||metaConflict||!draft.name.trim()||(id&&!data)} onClick={()=>{setPanel('');save(leaveAfterSave,saveVisibility)}} className="mt-4 w-full rounded-xl bg-[#171923] p-3 text-sm font-semibold text-white disabled:opacity-40">{text('save')}</button></WorkspaceSheet>}
    {metaConflict&&<div role="alert" className="space-y-2 rounded-xl border border-amber-300 p-3 text-sm text-amber-800"><p>{conflictCopy[0]}</p><button type="button" onClick={useLatest} disabled={busy||loading} className="font-medium underline">{conflictCopy[1]}</button></div>}
    {leaveOpen&&<div role="dialog" aria-modal="true" aria-label={conflictCopy[2]} className="fixed inset-0 z-[220] flex items-center justify-center bg-black/40 p-4"><div className="w-full max-w-sm space-y-3 rounded-2xl bg-white p-4 shadow-lg"><h2 className="font-semibold">{conflictCopy[2]}</h2><button type="button" disabled={busy||loading||metaConflict||!draft.name.trim()||(id&&!data)} onClick={()=>{setLeaveOpen(false);openSave(true)}} className="w-full rounded-xl bg-[#171923] p-3 text-sm font-semibold text-white disabled:opacity-40">{text('save')}</button><button type="button" disabled={busy||(!id&&Boolean(draft.request_id))} onClick={discardAndLeave} className="w-full rounded-xl border p-3 text-sm text-red-600 disabled:opacity-40">{conflictCopy[3]}</button><button type="button" onClick={()=>setLeaveOpen(false)} disabled={busy} className="w-full rounded-xl border p-3 text-sm">{text('cancel')}</button></div></div>}
    {data&&<>
      {mode==='structure'?<div className="flex min-h-[calc(100dvh-180px)] flex-1 flex-col"><CharacterRelationshipGraph id={id} mode="owner" token={token} revision={structure.revision} disabled={busy||loading} workspace panel={panel} onPanelClose={()=>setPanel('')} onRefresh={refresh} onAdd={openAdd} onEdit={member=>{setError('');setDialog({member})}} onConnect={member=>openConnection(member,'connect')} onMove={member=>openConnection(member,'move')}/></div>:<section className="space-y-3 py-3">{!!data.used&&<p className="text-xs text-gray-500">{text('selectAnchor')}</p>}<RelationshipMemberList data={data} page={page} onPage={setPage} onAdd={openAdd} onEdit={member=>{setError('');setDialog({member})}} disabled={busy||loading} text={text}/></section>}
      {panel==='anchor'&&<WorkspaceSheet title={text('choose')} onClose={()=>setPanel('')}><RelationshipMemberList data={data} page={page} onPage={setPage} onAdd={member=>{setPanel('');openAdd(member)}} onEdit={member=>{if(member.available){setPanel('');openAdd(member)}}} disabled={busy||loading} text={text}/></WorkspaceSheet>}
    </>}
    <RelationshipWorkspaceControls text={text} mode={mode} onMode={value=>{setPanel('');setMode(value)}} onAdd={footerAdd} onSearch={()=>showGraphPanel('search')} onTools={()=>showGraphPanel('tools')} disabled={busy||loading} addDisabled={!data||(hard&&!pending)} addPrice={Boolean(full&&!hard&&!pending)} searchDisabled={!data}/>
    {status&&<p role="status" className="text-sm text-green-700">{status}</p>}{error&&!dialog&&<div role="alert" className="space-y-2 text-sm text-red-600"><p>{error}</p>{id&&<button type="button" onClick={refresh} disabled={busy} className="underline">{text('refresh')}</button>}</div>}
    {dialog?.kind&&structure&&<RelationshipConnectionDialog structureId={id} member={dialog.member} kind={dialog.kind} revision={structure.revision} token={token} busy={busy} error={error} text={text} onClose={()=>{setDialog(null);setError('')}} onSubmit={body=>mutate(revision=>dialog.kind==='move'?api.moveMember(id,dialog.member.character_id,{...body,revision},{token}):api.addConnection(id,{...body,revision},{token}))}/>}
    {dialog&&!dialog.kind&&<RelationshipMemberDialog structureId={id} token={token} anchor={dialog.anchor} initialPosition={dialog.position} member={dialog.member} busy={busy} error={error} text={text} onClose={()=>{setDialog(null);setError('')}} onSubmit={body=>mutate(revision=>dialog.member?api.editMember(id,dialog.member.character_id,{display_name:body.display_name,revision},{token}):api.addMember(id,{...body,revision},{token}))} onRemove={()=>{if(window.confirm(text('removeConfirm')))mutate(revision=>api.removeMember(id,dialog.member.character_id,{revision},{token}))}} onConnect={member=>openConnection(member,'connect')} onMove={member=>openConnection(member,'move')} onEditEdge={(edge,label)=>mutate(revision=>api.editConnection(id,edge.id,{label,revision},{token}))} onRemoveEdge={edge=>{if(window.confirm(text('edgeConfirm')))mutate(revision=>api.removeConnection(id,edge.id,{revision},{token}))}}/>}
    {purchase&&<RelationshipSlotPurchase kind="member" structureId={id} text={text} onClose={()=>setPurchase(false)} onPurchased={()=>{setPurchase(false);refresh()}} onFreeSlotAvailable={()=>{setPurchase(false);refresh()}}/>}
  </div></main>
}
