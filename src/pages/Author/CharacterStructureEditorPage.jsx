import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { createPortal } from 'react-dom'
import { ChevronLeft, ChevronRight, Trash2 } from 'lucide-react'
import { useAuthorPageFooterVisibility } from '../../components/AuthorPageFooterShell'
import { CharacterAccountNotice, useCharacterSessionKey } from '../../components/events/CharacterAccountGate'
import { getAuthToken } from '../../config/api'
import { getDisplayLanguageId, useDisplayTranslation } from '../../utils/displayLanguage'
import { CR_PATH, CR_POLICY, crEditorPath, crText } from '../../utils/characterRelationshipRules'
import CharacterRelationshipGraph from '../../components/author/characters/relationships/CharacterRelationshipGraph'
import RelationshipWorkspaceControls, { WorkspaceSheet } from '../../components/author/characters/relationships/RelationshipWorkspaceControls'
import RelationshipMemberList from '../../components/author/characters/relationships/RelationshipMemberList'
import RelationshipMemberDialog from '../../components/author/characters/relationships/RelationshipMemberDialog'
import RelationshipConnectionDialog from '../../components/author/characters/relationships/RelationshipConnectionDialog'
import RelationshipMovePage from '../../components/author/characters/relationships/RelationshipMovePage.jsx'
import { getPositionOptions } from '../../utils/characterPositionRules.mjs'
import { planAddOperations } from '../../components/author/characters/relationships/workspaceAddRules.mjs'
import { MAX_OPERATIONS } from '../../components/author/characters/relationships/workspaceDraftModel.mjs'
import RelationshipSlotPurchase, { readPendingRelationshipPurchase } from '../../components/author/characters/relationships/RelationshipSlotPurchase'
import { useRelationshipCapacity, RelationshipCapacityToast } from '../../components/author/characters/relationships/RelationshipCapacity.jsx'
const en={newStructure:'Create Structure',structureName:'Structure Name',save:'Save',level:'Level',addMember:'Add Member',emptyMembers:'No members yet. Add the first character.',search:'Search character name',noResults:'No characters found.',change:'Change',displayName:'Display Name',connectTo:'Connect to',position:'Position',same:'Same Level',below:'Below',relationship:'Relationship (selected character relative to anchor)',unavailable:'Character unavailable',connections:'Connections',incoming:'This character is the target',outgoing:'This character is the source',removeMember:'Remove Member',removeConfirm:'Remove this member and its connections? The original character will not be deleted.',edgeConfirm:'Remove this connection?',selectAnchor:'Choose + beside a member to add a connected character.',leave:'Discard unsaved changes?',saved:'Saved',draftError:'Local draft unavailable. Check browser storage.',retryCreate:'Creation not confirmed. Retry the same request.',list:'List',refreshConflict:'Refresh to load the latest version before editing again.'}
const km={newStructure:'បង្កើតរចនាសម្ព័ន្ធ',structureName:'ឈ្មោះរចនាសម្ព័ន្ធ',save:'រក្សាទុក',level:'ជំនាន់',addMember:'បន្ថែមសមាជិក',emptyMembers:'មិនទាន់មានសមាជិក។ បន្ថែមតួអង្គដំបូង។',search:'ស្វែងរកឈ្មោះតួអង្គ',noResults:'រកមិនឃើញតួអង្គ។',change:'ប្តូរ',displayName:'ឈ្មោះបង្ហាញ',connectTo:'ភ្ជាប់ទៅ',position:'ទីតាំង',same:'ស្មើគ្នា',below:'ខាងក្រោម',relationship:'ទំនាក់ទំនង (តួថ្មីធៀបនឹងតួដែលភ្ជាប់)',unavailable:'តួអង្គមិនអាចប្រើបាន',connections:'ខ្សែទំនាក់ទំនង',incoming:'តួអង្គនេះជាគោលដៅ',outgoing:'តួអង្គនេះជាប្រភព',removeMember:'ដកសមាជិក',removeConfirm:'ដកសមាជិក និងខ្សែទំនាក់ទំនង? តួអង្គដើមមិនត្រូវបានលុបទេ។',edgeConfirm:'លុបខ្សែទំនាក់ទំនងនេះ?',selectAnchor:'ចុច + នៅជាប់សមាជិកដើម្បីបន្ថែមតួអង្គភ្ជាប់។',leave:'បោះបង់ការកែដែលមិនទាន់រក្សាទុក?',saved:'បានរក្សាទុក',draftError:'មិនអាចរក្សាព្រាងក្នុងឧបករណ៍។ សូមពិនិត្យ Storage។',retryCreate:'ការបង្កើតមិនទាន់បញ្ជាក់។ សាកសំណើដដែល។',list:'បញ្ជី',refreshConflict:'ផ្ទុកទិន្នន័យចុងក្រោយមុនកែបន្ត។'}
const inputClass='w-full rounded-xl border border-[#E5E1EA] bg-white px-3 py-2.5 text-sm'
import useWorkspaceEditor, {useWorkspaceAvatars} from '../../components/author/characters/relationships/useWorkspaceEditor'
import useWorkspaceCover from '../../components/author/characters/relationships/useWorkspaceCover'
import WorkspaceCoverField from '../../components/author/characters/relationships/WorkspaceCoverField'
import WorkspaceDraftStatus, {WorkspaceUndoRedo,WorkspaceDraftRestore} from '../../components/author/characters/relationships/WorkspaceDraftStatus'
export default function CharacterStructureEditorPage(){
  useAuthorPageFooterVisibility(false);const session=useCharacterSessionKey();const {id}=useParams();const [params]=useSearchParams();const selectedDraft=(!id||id==='new')?params.get('draft'):null;return session?<Editor key={`${session}:${id||'new'}:${selectedDraft||''}`} routeId={id} selectedDraft={selectedDraft}/>:<main className="p-4"><CharacterAccountNotice/></main>
}
function Editor({routeId,selectedDraft}){
  const navigate=useNavigate();useDisplayTranslation();const lang=getDisplayLanguageId(),baseText=crText(lang),dict=['km','kh'].includes(String(lang).toLowerCase())?km:en
  const [params]=useSearchParams()
  const fromDrafts=params.get('from')==='drafts'
  const returnPath=fromDrafts?`${CR_PATH}?view=drafts`:CR_PATH
  const copy=dict===km?{structure:'រចនាសម្ព័ន្ធ',addShort:'បន្ថែម',searchShort:'ស្វែងរក',tools:'ឧបករណ៍',details:'ព័ត៌មានរចនាសម្ព័ន្ធ',done:'រួចរាល់',saveTitle:'រក្សាទុករចនាសម្ព័ន្ធ',choose:'ជ្រើសតួអង្គដើម្បីភ្ជាប់',keep:'រក្សាព្រាងក្នុងឧបករណ៍',discard:'បោះបង់ព្រាង',purchaseFirst:'សូម Save ការកែប្រែជាមុន មុនទិញ Slot។',pendingCover:'សូមរង់ចាំ Upload ឬដករូបចេញ។'}:{structure:'Structure',addShort:'Add',searchShort:'Search',tools:'Tools',details:'Structure information',done:'Done',saveTitle:'Save structure',choose:'Choose a member to connect to',keep:'Keep local draft',discard:'Discard draft',purchaseFirst:'Save your changes before purchasing a slot.',pendingCover:'Finish the cover upload or remove the image.'}
  const text=k=>dict[k]||copy[k]||baseText(k),token=useRef(getAuthToken()).current,id=routeId==='new'||!routeId?null:routeId
  const [nameInput,setNameInput]=useState(''),[mode,setMode]=useState('structure'),[panel,setPanel]=useState(''),[page,setPage]=useState(1),[dialog,setDialog]=useState(null),[purchase,setPurchase]=useState(false),[leaveOpen,setLeaveOpen]=useState(false),[saveVisibility,setSaveVisibility]=useState('private'),[leaveAfterSave,setLeaveAfterSave]=useState(false)
  const [removePrompt,setRemovePrompt]=useState(null)
  const [moveRequest,setMoveRequest]=useState(null),[focusRequest,setFocusRequest]=useState(null)
  const workspace=useWorkspaceEditor({id,token,selectedDraft,onDiscardSelected:()=>navigate(returnPath,{replace:true}),onPublished:(result,leave)=>{setPanel('');setDialog(null);if(leave)navigate(returnPath,{replace:true});else if(id!==result.id)navigate(`${crEditorPath(result.id)}${fromDrafts?'?from=drafts':''}`,{replace:true});else workspace.reload()}})
  const {draft,graph,base,loading,busy,error,locked}=workspace,content=draft?.content
  const cover=useWorkspaceCover({api:workspace.coverApi,coverId:content?.cover_id??null,onChange:value=>{if(!workspace.metadata({cover_id:value}))throw new Error('Cover could not be attached to draft.')},disabled:!draft||busy||locked})
  const editable=!!graph&&!loading&&!busy&&!locked&&!workspace.restore
  const maxPage=Math.max(1,Math.ceil((graph?.items.length||0)/20)),listPage=Math.min(page,maxPage)
  const listItems=useMemo(()=>(graph?.items||[]).slice((listPage-1)*20,listPage*20),[graph,listPage])
  const listAvatars=useWorkspaceAvatars(listItems,mode==='list'?workspace.avatars:null)
  const data=graph?{...graph,items:listAvatars,has_more:listPage<maxPage}:null
  const full=!!graph&&graph.used>=graph.limit,hard=!!graph&&graph.used>=CR_POLICY.maxMembers,pending=id&&readPendingRelationshipPurchase('member',id,token)
  const capacity=useRelationshipCapacity({used:graph?.used,max:CR_POLICY.maxMembers,kind:'member',language:lang})
  const showCapacity=capacity.show
  useEffect(()=>{if(error==='No available slots.'||error==='Maximum slot limit reached.')showCapacity('quota')},[error,showCapacity])
  function openSave(leave=false){if(cover.pending||cover.busy){workspace.setError(text('pendingCover'));return}setSaveVisibility(draft?.pendingPublish?.visibility||base?.structure.visibility||'private');setLeaveAfterSave(leave);setPanel('save')}
  function openAdd(anchor,position='below'){if(!editable)return;if(hard&&!pending){capacity.show();return}if(pending||full){if(!id||workspace.dirty){workspace.setError(text('purchaseFirst'));return}setPurchase(true);return}workspace.setError('');setDialog({anchor,position})}
  function openConnection(member,kind){if(!editable||!member?.available)return;workspace.setError('');setDialog({member,kind})}
  function apply(op){if(workspace.operation(op)){setDialog(null);setPanel('');return true}return false}
  function openPosition(member,preset){
    if(!editable||!member?.available)return
    try{if(!getPositionOptions(graph,member.character_id).scopes.length)return;workspace.setError('');setMoveRequest({characterId:member.character_id,preset,member})}catch(e){workspace.setError(e.message)}
  }
  function applyPosition(op){
    if(!editable)return false
    if(!apply(op))return false
    setMoveRequest(null);setMode('structure');setFocusRequest({characterId:op.character_id});return true
  }
  function askRemove(member){if(!editable||!member)return;workspace.setError('');setRemovePrompt({kind:'member',member})}
  function askRemoveEdge(edge){if(!editable||!edge)return;workspace.setError('');setRemovePrompt({kind:'edge',edge})}
  function confirmRemove(){
    if(!editable||!removePrompt)return
    const op=removePrompt.kind==='member'?{action:'remove',character_id:removePrompt.member.character_id}:{action:'disconnect',character_id:removePrompt.edge.target_id,anchor_id:removePrompt.edge.source_id}
    if(apply(op))setRemovePrompt(null)
  }
  function footerAdd(){if(!editable)return;setPanel('');setMode('structure');openAdd(null)}
  function applyAdd(body){if(!editable)return;if(hard){setDialog(null);capacity.show();return}try{const ops=planAddOperations(graph,body,MAX_OPERATIONS-content.operations.length);if(apply(ops)){setMode('structure');setFocusRequest({characterId:body.character_id})}}catch(e){workspace.setError(e.message)}}
  function back(){if(busy)return;if(workspace.dirty||cover.pending||workspace.restore){setLeaveOpen(true);return}navigate(returnPath)}
  function changeName(value){setNameInput(Array.from(value).slice(0,200).join(''))}
  function saveDetails(){if(!editable||!nameInput.trim()||cover.busy||cover.pending)return;if(workspace.metadata({name:nameInput}))setPanel('')}
  const saveDisabled=loading||busy||!draft||!content?.name.trim()||!!workspace.restore||cover.pending||cover.busy||(locked&&!draft?.pendingPublish&&!draft?.published)
  return <main className="fixed inset-0 z-[191] flex flex-col overflow-hidden bg-[var(--shadow-bg-surface)] text-[var(--shadow-text-primary)]" style={{paddingBottom:'calc(56px + env(safe-area-inset-bottom, 0px))'}}><div className="flex min-h-0 w-full flex-1 flex-col">
    <header className="sticky top-0 z-30 flex min-h-14 items-center gap-1 border-b bg-white"><button type="button" onClick={back} disabled={busy} aria-label={text('back')} className="flex h-10 w-9 shrink-0 items-center justify-center"><ChevronLeft size={26}/></button><div className="min-w-0 flex-1"><p className="text-xs font-semibold tabular-nums">{graph?.used??base?.used??0} / {graph?.limit??base?.limit??100} {text('members')}</p><WorkspaceDraftStatus status={workspace.status} language={lang}/></div><WorkspaceUndoRedo language={lang} canUndo={!!draft?.past.length} canRedo={!!draft?.future.length} disabled={!editable||cover.pending} onUndo={workspace.undo} onRedo={workspace.redo}/><button type="button" disabled={saveDisabled} onClick={()=>openSave()} className="rounded-full bg-[#171923] px-4 py-2 text-xs font-semibold text-white disabled:opacity-40">{text('save')}</button></header>
    {loading&&<p role="status" className="py-2 text-xs text-gray-500">{text('loading')}</p>}
    {capacity.warning&&<p role="status" className="shrink-0 border-b border-amber-100 bg-white px-3 py-2 text-xs text-amber-700">{capacity.warning}</p>}
    <RelationshipCapacityToast message={capacity.message}/>
    {draft&&<button type="button" disabled={!editable} onClick={()=>{setNameInput(content.name);setPanel('details')}} className="flex min-h-12 shrink-0 items-center gap-2 border-b px-3 text-left"><span className="min-w-0 flex-1 truncate text-sm font-semibold">{content.name||text('structureName')}</span>{cover.url&&<img src={cover.url} alt="" className="h-8 w-14 rounded object-cover"/>}<ChevronRight size={18} className="shrink-0 text-gray-400"/></button>}
    {panel==='details'&&<WorkspaceSheet title={text('details')} onClose={()=>setPanel('')} onSave={saveDetails} saveLabel={text('save')} saveDisabled={!editable||!nameInput.trim()||cover.busy||cover.pending}><div className="space-y-4"><label className="block space-y-2 text-sm"><span className="font-medium">{text('structureName')} <span className="text-red-500">*</span></span><input className="w-full rounded-lg bg-[#F5F5F7] px-3 py-3 text-sm outline-none" value={nameInput} onChange={e=>changeName(e.target.value)} disabled={!editable}/></label><WorkspaceCoverField cover={cover} coverId={content?.cover_id} language={lang} disabled={!editable}/>{error&&<p role="alert" className="text-xs text-red-600">{error}</p>}</div></WorkspaceSheet>}
    {panel==='save'&&<WorkspaceSheet title={text('saveTitle')} onClose={()=>{if(!busy)setPanel('')}}><fieldset disabled={busy||!!draft?.pendingPublish} className="space-y-2">{['private','public'].map(v=><label key={v} className="flex items-center gap-2 rounded-xl border p-3 text-sm"><input type="radio" name="cr-visibility" checked={saveVisibility===v} onChange={()=>setSaveVisibility(v)}/>{text(v)}</label>)}</fieldset>{error&&<p role="alert" className="mt-2 text-xs text-red-600">{error}</p>}<button type="button" disabled={saveDisabled} onClick={()=>void workspace.publish(saveVisibility,leaveAfterSave)} className="mt-4 w-full rounded-xl bg-[#171923] p-3 text-sm font-semibold text-white disabled:opacity-40">{text('save')}</button></WorkspaceSheet>}
    {workspace.restore&&!leaveOpen&&<WorkspaceDraftRestore language={lang} busy={busy} source={[workspace.restore.local?.draft?.content?.name||workspace.restore.remote?.name,error].filter(Boolean).join(' · ')} onRestore={workspace.restoreLocal} onDiscard={workspace.discardRestore} onCancel={()=>navigate(returnPath)}/>}
    {leaveOpen&&<WorkspaceSheet title={text('leave')} onClose={()=>setLeaveOpen(false)}><div className="space-y-2"><button type="button" disabled={saveDisabled} onClick={()=>{setLeaveOpen(false);openSave(true)}} className="w-full rounded-xl bg-[#171923] p-3 text-sm text-white disabled:opacity-40">{text('save')}</button><button type="button" disabled={busy||cover.pending} onClick={()=>workspace.flushAndLeave(()=>navigate(returnPath))} className="w-full rounded-xl border p-3 text-sm disabled:opacity-40">{text('keep')}</button><button type="button" disabled={busy||locked||cover.pending||!!workspace.restore} onClick={()=>workspace.discardAndLeave(()=>navigate(returnPath))} className="w-full rounded-xl border p-3 text-sm text-red-600 disabled:opacity-40">{text('discard')}</button><button type="button" onClick={()=>setLeaveOpen(false)} className="w-full rounded-xl border p-3 text-sm">{text('cancel')}</button>{error&&<p role="alert" className="text-xs text-red-600">{error}</p>}</div></WorkspaceSheet>}
    {graph&&<>{mode==='structure'?<div className="flex min-h-0 flex-1 flex-col overflow-hidden"><CharacterRelationshipGraph id={id} mode="owner" token={token} revision={base?.revision} disabled={!editable} workspace localGraph={graph} loadAvatars={workspace.avatars} panel={panel} onPanelClose={()=>setPanel('')} onAdd={openAdd} onEdit={member=>{workspace.setError('');setDialog({member})}} onConnect={member=>openConnection(member,'connect')} onMove={openPosition} onPosition={applyPosition} focusRequest={focusRequest} addAllowed={!hard||!!pending} quickAddAllowed={!full&&!hard&&!pending} onRemove={askRemove}/></div>:<section className="min-h-0 flex-1 space-y-3 overflow-y-auto px-3 py-3"><RelationshipMemberList data={data} page={listPage} onPage={setPage} onAdd={openAdd} onEdit={member=>{workspace.setError('');setDialog({member})}} disabled={!editable} text={text}/></section>}
    </>}
    <RelationshipWorkspaceControls text={text} mode={mode} onMode={value=>{setPanel('');setMode(value)}} onAdd={footerAdd} onSearch={()=>{setMode('structure');setPanel('search')}} onTools={()=>{setMode('structure');setPanel('tools')}} disabled={!editable} addDisabled={!graph} addPrice={Boolean(full&&!hard&&!pending)} searchDisabled={!graph}/>
    {error&&!dialog&&<div role="alert" className="space-y-2 py-2 text-sm text-red-600"><p>{error}</p>{(!draft||locked&&!draft.pendingPublish&&!draft.published)&&!workspace.restore&&<button type="button" disabled={busy} className="underline" onClick={workspace.reload}>{text('refresh')}</button>}</div>}
    {dialog?.kind&&graph&&<RelationshipConnectionDialog localGraph={graph} structureId={id} member={dialog.member} kind={dialog.kind} revision={base?.revision} token={token} busy={!editable} error={error} text={text} onClose={()=>{setDialog(null);workspace.setError('')}} onSubmit={body=>{if(dialog.kind==='move'){const {replace_connection_id,...rest}=body;const old=graph.connections.find(e=>e.id===replace_connection_id);if(replace_connection_id&&!old){workspace.setError('Connection not found');return}apply({action:'move',...rest,...(old?{replace_source_id:old.source_id}:{})})}else apply({action:'connect',...body})}}/>}
    {dialog&&!dialog.kind&&graph&&<RelationshipMemberDialog localGraph={graph} structureId={id} token={token} anchor={dialog.anchor} initialPosition={dialog.position} member={dialog.member} busy={!editable} error={error} text={text} onClose={()=>{setDialog(null);workspace.setError('')}} onSubmit={body=>dialog.member?apply({action:'edit',...body}):applyAdd(body)} onRemove={()=>askRemove(dialog.member)} onConnect={member=>openConnection(member,'connect')} onMove={member=>openPosition(member)} onChangeAnchor={member=>openConnection(member,'move')} onEditEdge={(edge,label)=>apply({action:'edit_connection',character_id:edge.target_id,anchor_id:edge.source_id,label})} onRemoveEdge={askRemoveEdge}/>}
    {moveRequest&&graph&&<RelationshipMovePage graph={graph} request={moveRequest} language={lang} loadAvatars={workspace.avatars} disabled={!editable} error={error} onClose={()=>{setMoveRequest(null);workspace.setError('')}} onSave={applyPosition}/> }
    {removePrompt&&<RemoveRelationshipWarning prompt={removePrompt} language={lang} disabled={!editable} error={error} onCancel={()=>{setRemovePrompt(null);workspace.setError('')}} onConfirm={confirmRemove}/>}
    {purchase&&<RelationshipSlotPurchase kind="member" structureId={id} text={text} onClose={()=>setPurchase(false)} onPurchased={()=>{setPurchase(false);workspace.reload()}} onFreeSlotAvailable={()=>{setPurchase(false);workspace.reload()}} onLimit={()=>{setPurchase(false);capacity.show();workspace.reload()}}/>}
  </div></main>
}

// Matches the existing 18+ warning style (ReaderPage.jsx), but only confirms a
// local relationship-draft operation. The registered character is never deleted.
const removeWarningCopy={
  en:['Remove Character?','Remove Connection?','Remove this member and its connections from this structure? The original character profile will not be deleted.','Remove this connection from the structure? Both characters will remain.','Remove','Cancel'],
  km:['ដកតួអង្គចេញ?','ដកខ្សែទំនាក់ទំនង?','ដកសមាជិក និងខ្សែទំនាក់ទំនងរបស់គេចេញពីរចនាសម្ព័ន្ធនេះ? ប្រវត្តិរូបតួអង្គដើមមិនត្រូវបានលុបទេ។','ដកខ្សែទំនាក់ទំនងនេះចេញ? តួអង្គទាំងពីរនៅតែមាន។','ដកចេញ','បោះបង់'],
  zh:['移除角色？','移除关系？','从此结构中移除该成员及其关系？原角色资料不会被删除。','移除此关系？两个角色仍会保留。','移除','取消'],
  ja:['人物を削除しますか？','関係を削除しますか？','この構造から人物とその関係を削除します。元の人物プロフィールは削除されません。','この関係を削除しますか？両方の人物は残ります。','削除','キャンセル'],
  ko:['인물을 제거할까요?','관계를 제거할까요?','이 구조에서 인물과 연결을 제거합니다. 원래 인물 프로필은 삭제되지 않습니다.','이 관계를 제거할까요? 두 인물은 유지됩니다.','제거','취소'],
}
function RemoveRelationshipWarning({prompt,language,disabled,error,onCancel,onConfirm}){
  const copy=removeWarningCopy[language==='kh'?'km':language]||removeWarningCopy.en
  const isMember=prompt.kind==='member', cancelRef=useRef(null),confirmRef=useRef(null)
  useEffect(()=>{
    const previous=document.activeElement
    cancelRef.current?.focus()
    return()=>{if(previous?.isConnected)previous.focus()}
  },[])
  function keyDown(e){
    if(e.key==='Escape'){e.preventDefault();e.stopPropagation();onCancel();return}
    if(e.key!=='Tab')return
    const buttons=[confirmRef.current,cancelRef.current].filter(b=>b&&!b.disabled)
    if(!buttons.length)return
    if(e.shiftKey&&document.activeElement===buttons[0]){e.preventDefault();buttons.at(-1)?.focus()}
    else if(!e.shiftKey&&document.activeElement===buttons.at(-1)){e.preventDefault();buttons[0]?.focus()}
  }
  return createPortal(<div role="dialog" aria-modal="true" aria-labelledby="cr-remove-title" aria-describedby="cr-remove-description" className="fixed inset-0 z-[10020] flex items-center justify-center bg-black/60 px-5" onKeyDown={keyDown}>
    <div className="max-h-[90dvh] w-full max-w-[380px] overflow-y-auto rounded-[26px] bg-[var(--shadow-bg-surface)] px-6 pb-6 pt-7 text-center text-[var(--shadow-text-primary)] shadow-2xl">
      <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#fff0f2] text-[#FE526E]"><Trash2 size={26} aria-hidden="true"/></div>
      <h2 id="cr-remove-title" className="mt-4 text-[20px] font-bold">{copy[isMember?0:1]}</h2>
      {isMember&&<p className="mt-2 break-words text-sm font-semibold">{prompt.member.display_name}</p>}
      <p id="cr-remove-description" className="mt-3 text-[13px] font-normal leading-6 text-[var(--shadow-text-tertiary)]">{copy[isMember?2:3]}</p>
      {error&&<p role="alert" className="mt-2 break-words text-xs text-red-600">{error}</p>}
      <div className="mt-6 flex flex-col gap-3">
        <button ref={confirmRef} type="button" disabled={disabled} onClick={onConfirm} className="h-12 w-full rounded-full bg-[#FE526E] text-[14px] font-medium text-white transition active:scale-[0.98] disabled:opacity-40">{copy[4]}</button>
        <button ref={cancelRef} type="button" onClick={onCancel} className="h-12 w-full rounded-full border border-[var(--shadow-border)] bg-[var(--shadow-bg-surface)] text-[14px] font-medium transition active:scale-[0.98]">{copy[5]}</button>
      </div>
    </div>
  </div>,document.body)
}
