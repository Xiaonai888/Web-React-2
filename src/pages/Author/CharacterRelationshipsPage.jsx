import { useEffect, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { ChevronLeft, Network, Plus, Pencil, Trash2, MoreVertical, Search } from 'lucide-react'
import { useAuthorPageFooterVisibility } from '../../components/AuthorPageFooterShell'
import { CharacterAccountNotice, useCharacterSessionKey } from '../../components/events/CharacterAccountGate'
import { getDisplayLanguageId, useDisplayTranslation } from '../../utils/displayLanguage'
import { getAuthToken } from '../../config/api'
import { isActiveReaderSession } from '../../utils/readerActiveAccount'
import { CR_ROOT, CR_PATH, CR_POLICY, crEditorPath, crLabelsPath, crText } from '../../utils/characterRelationshipRules'
import { fetchStructures, deleteStructure } from '../../services/characterRelationships.service'
import { readRegistrationCache, loadRegistrationCache, invalidateRegistrationCache, subscribeRegistrationCache, readRegistrationView, rememberRegistrationView } from '../../services/characterRegistrationCache.mjs'
import useRegistrationScroll from '../../services/useRegistrationScroll.js'
import { useRelationshipCapacity, RelationshipCapacityToast } from '../../components/author/characters/relationships/RelationshipCapacity.jsx'
import { DraftLibraryCard, DraftLibraryPage, draftCopy, useWorkspaceDraftLibrary, StructureCoverArt, useStructureCovers } from '../../components/author/characters/relationships/WorkspaceLibrary.jsx'
import CharacterRegistrationFooter from '../../components/author/characters/relationships/CharacterRegistrationFooter'
import RelationshipSlotPurchase, { readPendingRelationshipPurchase } from '../../components/author/characters/relationships/RelationshipSlotPurchase'

const headerIcon='flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[#21183D] hover:bg-[#F6F3FA] disabled:opacity-50'
const smallButton='rounded-lg border border-[#E5E1EA] px-3 py-2 text-sm disabled:opacity-40'
function StructureArt() {
  return <svg viewBox="0 0 150 112" className="mx-auto h-full max-h-28 w-full" aria-hidden="true"><path d="M45 24H105 M75 24V56H30V81 M75 56V81 M75 56H120V81" fill="none" stroke="#BDB5CB" strokeWidth="1.5"/>{[[45,24],[105,24],[30,82],[75,82],[120,82]].map(([x,y])=><g key={`${x}-${y}`}><circle cx={x} cy={y} r="13" fill="#F1EDF7" stroke="#D3C9E2"/><circle cx={x} cy={y-4} r="4" fill="#AA9CBC"/><path d={`M${x-8} ${y+8}Q${x-8} ${y} ${x} ${y+1}Q${x+8} ${y} ${x+8} ${y+8}`} fill="#AA9CBC"/></g>)}</svg>
}
export default function CharacterRelationshipsPage() {
  useAuthorPageFooterVisibility(false)
  const session=useCharacterSessionKey()
  return session?<Relationships key={session}/>:<main className="min-h-screen p-4"><CharacterAccountNotice/></main>
}
function Relationships() {
  const navigate=useNavigate();const [params]=useSearchParams();useDisplayTranslation();const language=getDisplayLanguageId(),text=crText(language),dt=draftCopy(language)
  const draftsView=params.get('view')==='drafts'
  const token=useRef(getAuthToken()).current
  const [initialPage]=useState(()=>Math.max(1,Number(readRegistrationView(token,'structures')?.page)||1))
  const [initialData]=useState(()=>readRegistrationCache(token,'structures',initialPage)?.value||null)
  const [page,setPage]=useState(initialPage),[reload,setReload]=useState(0),[data,setData]=useState(initialData),[loading,setLoading]=useState(!initialData),[error,setError]=useState(''),[busy,setBusy]=useState(false),[purchase,setPurchase]=useState(false),[menu,setMenu]=useState(false),[searchOpen,setSearchOpen]=useState(false)
  const locked=useRef(false),alive=useRef(false)
  useEffect(()=>{alive.current=true;return()=>{alive.current=false}},[])
  useEffect(()=>subscribeRegistrationCache(token,['structures'],()=>setReload(n=>n+1)),[token])
  useEffect(()=>{setMenu(false);setSearchOpen(false)},[draftsView])
  useEffect(()=>{
    if(draftsView)return
    const controller=new AbortController(), signal=controller.signal
    const cached=readRegistrationCache(token,'structures',page)
    setData(cached?.value||null);setLoading(!cached);setError('')
    loadRegistrationCache(token,'structures',page,sharedSignal=>fetchStructures({page,token,signal:sharedSignal}),{signal}).then(result=>{
      if(signal.aborted)return
      if(!result.items.length&&page>1){setPage(p=>p-1);return}
      setData(result);rememberRegistrationView(token,'structures',{page})
    }).catch(e=>{if(!signal.aborted)setError(e.name==='AbortError'?text('failed'):(e.message||text('failed')))}).finally(()=>{if(!signal.aborted)setLoading(false)})
    return()=>controller.abort()
  },[page,reload,token,draftsView])
  const covers=useStructureCovers(draftsView?[]:data?.items||[],token,reload)
  const library=useWorkspaceDraftLibrary({token,reload})
  const quota=data?.quota, full=quota&&quota.used>=quota.limit, hardLimit=!!quota&&quota.used>=CR_POLICY.maxStructures
  const capacity=useRelationshipCapacity({used:quota?.used,max:CR_POLICY.maxStructures,kind:'structure',language})
  const pending=Boolean(readPendingRelationshipPurchase('structure',null,token))
  useRegistrationScroll(token,'structures',!draftsView,!!data)
  const refresh=()=>{invalidateRegistrationCache(token,['structures','drafts','covers','draft-details']);setReload(x=>x+1)}
  function add(){if(!quota||busy||loading||!isActiveReaderSession(token))return;if(pending){setPurchase(true);return}if(hardLimit){capacity.show();return}if(full)setPurchase(true);else navigate(crEditorPath(null))}
  function openDraft(row){if(!isActiveReaderSession(token)||row.blocked)return;const query=new URLSearchParams({from:'drafts',draft:row.id});navigate(`${crEditorPath(null)}?${query.toString()}`)}
  async function remove(item){
    if(locked.current||!window.confirm(text('deleteConfirm')))return
    locked.current=true;setBusy(true);setError('')
    try{await deleteStructure(item.id,{revision:item.revision},{token});if(alive.current){if(data.items.length===1&&page>1)setPage(p=>p-1);else refresh()}}
    catch(e){if(alive.current)setError(e.message||text('failed'))}
    finally{locked.current=false;if(alive.current)setBusy(false)}
  }
  if(draftsView)return <main className="min-h-screen bg-white text-[#171923]" style={{paddingBottom:'calc(24px + env(safe-area-inset-bottom, 0px))'}}>
    <div className="mx-auto max-w-[480px] space-y-4 px-4">
      <header className="-ml-3 flex min-h-14 items-center gap-2"><button type="button" className={headerIcon} onClick={()=>navigate(CR_PATH)} aria-label={text('back')}><ChevronLeft size={26} strokeWidth={2.2}/></button><h1 className="flex-1 text-xl font-bold">{dt[0]}</h1><button type="button" className={headerIcon} aria-label={dt[10]} aria-expanded={searchOpen} onClick={()=>setSearchOpen(v=>!v)}><Search size={22}/></button></header>
      <DraftLibraryPage library={library} language={language} token={token} onOpen={openDraft} disabled={busy} searchOpen={searchOpen} onCloseSearch={()=>setSearchOpen(false)}/>
    </div>
  </main>
  return <main className="min-h-screen bg-white text-[#21183D]" style={{paddingBottom:'calc(84px + env(safe-area-inset-bottom, 0px))'}}>
    <div className="mx-auto max-w-[480px] space-y-4 px-4">
      <header className="relative -ml-3 flex min-h-14 items-center gap-2"><button type="button" className={headerIcon} onClick={()=>navigate(CR_ROOT)} aria-label={text('back')}><ChevronLeft size={26} strokeWidth={2.2}/></button><h1 className="flex-1 text-xl font-bold">{text('relationships')}</h1><button type="button" className={headerIcon} onClick={()=>setMenu(x=>!x)} aria-label={text('labels')} aria-expanded={menu}><MoreVertical size={22}/></button>{menu&&<div className="absolute right-0 top-12 z-20 rounded-xl border bg-white p-1 shadow-md"><button type="button" className="px-4 py-3 text-sm" onClick={()=>navigate(crLabelsPath)}>{text('labels')}</button></div>}</header>
      {error&&<div role="alert" className="space-y-2 rounded-xl border border-red-200 p-3 text-sm text-red-600"><p className="break-words">{error}</p><button type="button" onClick={refresh} disabled={busy} className="underline">{text('retry')}</button></div>}
      {quota&&<section className="space-y-2 rounded-xl border border-[#E7E1EF] p-3"><div className="flex items-center gap-2"><Network size={20} className="text-[#7945E7]"/><h2 className="flex-1 font-semibold">{text('slots')}</h2><strong className="text-[#7945E7] tabular-nums">{quota.used.toLocaleString()} / {quota.limit.toLocaleString()}</strong></div><div className="h-1.5 overflow-hidden rounded-full bg-[#F2EEF8]" role="progressbar" aria-valuenow={quota.used} aria-valuemin={0} aria-valuemax={quota.limit}><div className="h-full bg-[#7945E7]" style={{width:`${100*quota.used/quota.limit}%`}}/></div><p className="text-xs text-gray-500">{text('available')}: {quota.limit-quota.used} · {text('purchased')}: {quota.purchased_slots}</p></section>}
      {capacity.warning&&<p role="status" className="text-xs text-amber-700">{capacity.warning}</p>}
      <div className="grid grid-cols-2 items-stretch gap-3">
        <button type="button" onClick={add} disabled={!quota||loading||busy} className="flex aspect-[9/16] min-w-0 flex-col items-center justify-center gap-3 rounded-2xl border border-[#E5DDF0] bg-white p-3 text-center disabled:opacity-50"><div className="flex min-h-20 w-full flex-1 items-center justify-center rounded-xl bg-[#F6F1FD]"><Network size={42} strokeWidth={1.5} className="text-[#7945E7]"/></div><strong className="break-words text-sm">{text('add')}</strong><p className="text-xs text-gray-500">{text('addHint')}</p><span className={`flex w-full items-center justify-center gap-1 rounded-full px-2 py-2 text-xs font-semibold ${pending||(full&&!hardLimit)?'bg-[#FFD65A] text-[#171923]':'bg-[#7945E7] text-white'}`}><Plus size={15}/>{pending?text('retryPurchase'):full&&!hardLimit?<><img src="/assets/Icons/Diamond.svg" alt="" className="h-4 w-4"/>10</>:text('add')}</span></button>
        <DraftLibraryCard library={library} language={language} onOpen={()=>navigate(`${CR_PATH}?view=drafts`)}/>
      </div>
      {loading&&<p role="status" className="py-8 text-center text-sm text-gray-500">{text('loading')}</p>}
      {data&&<><div className="flex items-center justify-between border-t border-gray-100 pt-3"><h2 className="text-sm font-semibold">{({km:'រចនាសម្ព័ន្ធរបស់ខ្ញុំ',kh:'រចនាសម្ព័ន្ធរបស់ខ្ញុំ',zh:'我的结构',ko:'내 구조',ja:'自分の構造'})[language]||'My Structures'}</h2><span className="text-xs text-gray-500 tabular-nums">{quota?.used??data.items.length}</span></div><div className="grid grid-cols-2 gap-3">
        {data.items.map(item=><article key={item.id} className="flex aspect-[9/16] min-w-0 flex-col rounded-2xl border border-[#E5DDF0] bg-white p-3"><button type="button" disabled={busy} onClick={()=>navigate(crEditorPath(item.id))} className="flex min-h-0 flex-1 flex-col justify-center gap-2 text-left"><StructureCoverArt url={covers[item.id]} fallback={<StructureArt/>}/><h2 className="break-words text-sm font-semibold line-clamp-3">{item.name}</h2><p className="text-xs text-gray-500">{item.member_count.toLocaleString()} {text('members')}</p><p className="text-xs text-gray-500">{text(item.visibility)}</p></button><div className="mt-2 flex justify-end gap-2"><button type="button" disabled={busy} aria-label={text('edit')} className="p-2" onClick={()=>navigate(crEditorPath(item.id))}><Pencil size={16}/></button><button type="button" disabled={busy} aria-label={text('delete')} className="p-2" onClick={()=>remove(item)}><Trash2 size={16}/></button></div></article>)}
      </div>{!data.items.length&&page===1&&<p className="text-center text-sm text-gray-500">{text('empty')}</p>}<div className="flex items-center justify-between gap-2"><button type="button" disabled={page===1||busy} className={smallButton} onClick={()=>setPage(p=>p-1)}>{text('previous')}</button><span className="text-xs tabular-nums text-gray-500">{page}</span><button type="button" disabled={!data.has_more||busy} className={smallButton} onClick={()=>setPage(p=>p+1)}>{text('next')}</button></div></>}
    </div>
    <CharacterRegistrationFooter/>
    <RelationshipCapacityToast message={capacity.message}/>
    {purchase&&<RelationshipSlotPurchase kind="structure" text={text} onClose={()=>setPurchase(false)} onPurchased={()=>{setPurchase(false);refresh()}} onFreeSlotAvailable={()=>{setPurchase(false);refresh()}} onLimit={()=>{setPurchase(false);capacity.show();refresh()}}/>}
  </main>
}
