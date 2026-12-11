import { useEffect, useMemo, useRef, useState } from 'react'
import { ChevronRight, FileText, Pencil, Trash2, Cloud, CloudOff, Search, X } from 'lucide-react'
import { API_BASE_URL } from '../../../../config/api'
import { getReaderSessionIdentity, isActiveReaderSession } from '../../../../utils/readerActiveAccount'
import { createWorkspaceDraftApi } from './workspaceDraftTransport.mjs'
import { createWorkspaceLocalStore, workspaceLocalKey } from './workspaceLocalStore.mjs'
import { listNewDrafts, mergeNewDrafts, loadStructureCovers, validateSelectedDraft } from './workspaceLibrary.mjs'
import { needsSync } from './workspaceDraftModel.mjs'
import { replayWorkspaceGraph } from './workspaceGraphReplay.mjs'
import { createWorkspaceCoverApi } from './workspaceCoverTransport.mjs'
import { readRegistrationCache, loadRegistrationCache, invalidateRegistrationCache, subscribeRegistrationCache, COVER_TTL, readRegistrationView, rememberRegistrationView } from '../../../../services/characterRegistrationCache.mjs'
import useRegistrationScroll from '../../../../services/useRegistrationScroll.js'

export function useStructureCovers(items, token, reload){
  const ids=items.map(x=>x.id).join(',')
  const key=JSON.stringify(items.map(x=>[x.id,x.revision]))
  const [state,setState]=useState(()=>{const c=readRegistrationCache(token,'covers',key,COVER_TTL);return c?.fresh?{key,token,reload,urls:c.value}:null})
  useEffect(()=>{
    if(!ids)return
    const controller=new AbortController();let timer
    async function refresh(){
      try{
        const urls=await loadRegistrationCache(token,'covers',key,signal=>loadStructureCovers({baseUrl:API_BASE_URL,token,isActive:isActiveReaderSession,structureIds:ids.split(','),signal}),{ttl:COVER_TTL,signal:controller.signal})
        if(controller.signal.aborted)return
        setState({key,token,reload,urls})
        const age=readRegistrationCache(token,'covers',key,COVER_TTL)?.age||0
        timer=setTimeout(refresh,Math.max(1000,COVER_TTL-age))
      }catch{if(!controller.signal.aborted)setState({key,token,reload,urls:{}})}
    }
    void refresh();return()=>{controller.abort();clearTimeout(timer)}
  },[key,ids,token,reload])
  const cached=readRegistrationCache(token,'covers',key,COVER_TTL)
  if(cached?.fresh)return cached.value
  return state?.key===key&&state.token===token&&state.reload===reload?state.urls:{}
}
export function StructureCoverArt({url,fallback}){
  const [failed,setFailed]=useState(null)
  return <div className="relative flex aspect-video w-full shrink-0 items-center justify-center overflow-hidden rounded-xl bg-[#FAF8FD]">{url&&failed!==url?<img src={url} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" className="h-full w-full object-cover" onError={()=>setFailed(url)}/>:fallback}</div>
}
const COPY={
  en:['Drafts','Untitled structure','On this device','Synced','Finish or discard the local draft before opening another.','Could not load all drafts.','Retry','View Drafts','saved structures','No drafts yet','Search drafts','Last edited','members','Edit','Delete','Delete this draft? This cannot be undone.','Previous','Next','Loading…','Member count unavailable','No matching drafts','Close search','Draft details unavailable'],
  km:['ព្រាង','រចនាសម្ព័ន្ធគ្មានឈ្មោះ','ក្នុងឧបករណ៍នេះ','បាន Sync','សូមរក្សាទុក ឬបោះបង់ព្រាងក្នុងឧបករណ៍សិន មុនបើកព្រាងផ្សេង។','មិនអាចផ្ទុកព្រាងទាំងអស់។','សាកម្តងទៀត','មើលព្រាង','រចនាសម្ព័ន្ធដែលបានរក្សាទុក','មិនទាន់មានព្រាង','ស្វែងរកព្រាង','កែចុងក្រោយ','សមាជិក','កែ','លុប','លុបព្រាងនេះមែនទេ? មិនអាចស្ដារវិញបានទេ។','មុន','បន្ទាប់','កំពុងផ្ទុក…','មិនអាចបង្ហាញចំនួនសមាជិក','រកមិនឃើញព្រាង','បិទការស្វែងរក','មិនអាចផ្ទុកព័ត៌មានព្រាង'],
  zh:['草稿','未命名结构','此设备','已同步','请先完成或舍弃本地草稿。','无法加载全部草稿。','重试','查看草稿','已保存的结构','暂无草稿','搜索草稿','最后编辑','成员','编辑','删除','删除此草稿？此操作无法撤销。','上一页','下一页','加载中…','成员数量不可用','无匹配草稿','关闭搜索','草稿详情不可用'],
  ko:['초안','이름 없는 구조','이 기기','동기화됨','다른 초안을 열기 전에 기기의 초안을 저장하거나 삭제하세요.','모든 초안을 불러오지 못했습니다.','다시 시도','초안 보기','저장된 구조','초안 없음','초안 검색','최근 편집','멤버','편집','삭제','이 초안을 삭제할까요? 되돌릴 수 없습니다.','이전','다음','불러오는 중…','멤버 수를 확인할 수 없습니다','검색 결과 없음','검색 닫기','초안 정보를 불러올 수 없습니다'],
  ja:['下書き','無題の構造','この端末','同期済み','別の下書きを開く前に端末の下書きを保存または破棄してください。','すべての下書きを読み込めませんでした。','再試行','下書きを表示','保存済みの構造','下書きはありません','下書きを検索','最終編集','メンバー','編集','削除','この下書きを削除しますか？元に戻せません。','前へ','次へ','読み込み中…','メンバー数を取得できません','該当する下書きなし','検索を閉じる','下書きの詳細を取得できません']
}
export function draftCopy(language){const lang=String(language||'en').toLowerCase().split('-')[0];return COPY[lang==='kh'?'km':lang]||COPY.en}
const initial={rows:[],failed:false,loading:true}
const PAGE_SIZE=10
const stamp=value=>{const n=typeof value==='number'?value:Date.parse(value||'');return Number.isFinite(n)?n:0}
function memberCount(operations){
  if(!Array.isArray(operations))return null
  try{return replayWorkspaceGraph({complete:true,revision:null,limit:100,items:[],connections:[]},operations,{availableIds:operations.filter(o=>o.action==='add').map(o=>o.character_id)}).items.length}catch{return null}
}
export function useWorkspaceDraftLibrary({token,reload}){
  const [state,setState]=useState(()=>readRegistrationCache(token,'drafts','library')?.value||initial),[retry,setRetry]=useState(0)
  useEffect(()=>subscribeRegistrationCache(token,['drafts','draft-details'],()=>setRetry(n=>n+1)),[token])
  const api=useMemo(()=>createWorkspaceDraftApi({baseUrl:API_BASE_URL,token,isActive:isActiveReaderSession}),[token])
  const coverApi=useMemo(()=>createWorkspaceCoverApi({baseUrl:API_BASE_URL,token,isActive:isActiveReaderSession}),[token])
  useEffect(()=>{
    const c=new AbortController();const store=createWorkspaceLocalStore()
    const cached=readRegistrationCache(token,'drafts','library')
    if(cached)setState(cached.value);else setState(s=>({...s,loading:!s.rows.length,failed:false}))
    async function load(signal){
      const results=await Promise.allSettled([Promise.resolve().then(()=>store.read(workspaceLocalKey(String(getReaderSessionIdentity(token)?.userId||''),null))),listNewDrafts(api,signal)])
      if(signal.aborted||!isActiveReaderSession(token))throw new DOMException('Canceled','AbortError')
      const local=results[0].status==='fulfilled'?results[0].value:null,remote=results[1].status==='fulfilled'?results[1].value:[]
      const rows=mergeNewDrafts(local,remote).map(row=>{
        if(!row.local)return row
        const d=local.draft;let synced=false
        try{synced=d.version>0&&!needsSync(d)&&!d.pendingPublish&&!d.published}catch{/* keep malformed local draft accessible for recovery */}
        return {...row,version:d.version,synced,memberCount:memberCount(d.content?.operations),coverId:d.content?.cover_id}
      })
      rows.sort((a,b)=>stamp(b.updated_at)-stamp(a.updated_at)||a.id.localeCompare(b.id))
      const result={rows,failed:results.some(x=>x.status==='rejected'),loading:false}
      if(result.failed)throw Object.assign(new Error('Could not load all drafts.'),{partial:result})
      return result
    }
    loadRegistrationCache(token,'drafts','library',load,{signal:c.signal}).then(result=>{if(!c.signal.aborted)setState(result)}).catch(error=>{
      if(c.signal.aborted)return
      setState(old=>({...((cached||old.rows.length)?old:(error.partial||old)),failed:true,loading:false}))
    });return()=>c.abort()
  },[api,token,reload,retry])
  return {...state,token,api,coverApi,loadVersion:`${reload}:${retry}`,refresh:()=>{invalidateRegistrationCache(token,['drafts','draft-details']);setRetry(n=>n+1)}}
}
export function DraftLibraryCard({library,language,onOpen}){
  const t=draftCopy(language)
  return <button type="button" onClick={onOpen} className="flex aspect-[9/16] min-w-0 flex-col items-center justify-center gap-3 rounded-2xl border border-[#E5DDF0] bg-white p-3 text-center">
    <div className="relative flex min-h-20 w-full flex-1 items-center justify-center rounded-xl bg-[#F4F4F5]"><FileText size={42} strokeWidth={1.5} className="text-[#35353A]"/></div>
    <strong className="break-words text-sm">{t[0]}</strong><p className="text-xs text-gray-500">{library.loading?t[18]:library.failed?t[5]:`${library.rows.length} ${t[8]}`}</p>
    <span className="flex w-full items-center justify-center gap-1 rounded-full border border-gray-200 px-2 py-2 text-xs font-semibold text-[#171717]">{t[7]}<ChevronRight size={14}/></span>
  </button>
}
function DraftArt({url}){return <StructureCoverArt url={url} fallback={<svg viewBox="0 0 150 112" className="mx-auto h-full max-h-28 w-full" aria-hidden="true"><path d="M45 24H105 M75 24V56H30V81 M75 56V81 M75 56H120V81" fill="none" stroke="#BDB5CB" strokeWidth="1.5"/>{[[45,24],[105,24],[30,82],[75,82],[120,82]].map(([x,y])=><g key={`${x}-${y}`}><circle cx={x} cy={y} r="13" fill="#F1EDF7" stroke="#D3C9E2"/><circle cx={x} cy={y-4} r="4" fill="#AA9CBC"/><path d={`M${x-8} ${y+8}Q${x-8} ${y} ${x} ${y+1}Q${x+8} ${y} ${x+8} ${y+8}`} fill="#AA9CBC"/></g>)}</svg>}/> }
function formatDate(value,language){const n=stamp(value);if(!n)return '';try{return new Intl.DateTimeFormat(language==='kh'?'km':language||'en',{dateStyle:'medium',timeStyle:'short'}).format(n)}catch{return new Date(n).toLocaleString()}}
// Only hydrate the currently visible page, at most two concurrent requests.
function useDraftDetails(rows,library){
  const [state,setState]=useState({key:'',items:{}})
  const key=JSON.stringify([library.loadVersion,rows.map(r=>[r.id,r.version,r.updated_at,r.local,r.coverId])])
  const {api,coverApi,token}=library
  const rowKey=row=>JSON.stringify([row.id,row.version,row.updated_at,row.local,row.coverId])
  const cachedItems=()=>Object.fromEntries(rows.flatMap(row=>{const c=readRegistrationCache(token,'draft-details',rowKey(row),COVER_TTL);return c?.fresh?[[row.id,c.value]]:[]}))
  useEffect(()=>{
    const c=new AbortController();const snapshot=rows.slice();let cursor=0;setState({key,items:cachedItems()})
    async function worker(){while(!c.signal.aborted&&cursor<snapshot.length){
      const row=snapshot[cursor++];let details
      try{
        details=await loadRegistrationCache(token,'draft-details',rowKey(row),async signal=>{
          const value={memberCount:row.memberCount??null,coverUrl:'',failed:false};let coverId=row.coverId
          if(!row.local){const result=await api.get(row.id,signal);const draft=validateSelectedDraft(result.draft,row.id);value.memberCount=memberCount(draft.operations);coverId=draft.cover_id}
          if(coverId&&!signal.aborted){try{const cover=await coverApi.get(coverId,signal);value.coverUrl=cover.media?.url||''}catch{/* fallback artwork; keep verified member count */}}
          return value
        },{ttl:COVER_TTL,signal:c.signal})
      }catch{details={memberCount:row.memberCount??null,coverUrl:'',failed:true}}
      if(!c.signal.aborted)setState(s=>s.key===key?{key,items:{...s.items,[row.id]:details}}:s)
    }}
    void worker();void worker();return()=>c.abort()
  },[key,api,coverApi,token])
  return state.key===key?state.items:cachedItems()
}
export function DraftLibraryPage({library,language,token,onOpen,disabled=false,searchOpen=false,onCloseSearch}){
  const t=draftCopy(language),[query,setQuery]=useState(''),[page,setPage]=useState(()=>Math.max(1,Number(readRegistrationView(token,'drafts')?.page)||1)),[deleting,setDeleting]=useState(false),[error,setError]=useState('')
  const lock=useRef(false),alive=useRef(false)
  useEffect(()=>{alive.current=true;return()=>{alive.current=false}},[])
  const wasSearching=useRef(searchOpen)
  useEffect(()=>{if(!searchOpen&&wasSearching.current){setQuery('');setPage(Math.max(1,Number(readRegistrationView(token,'drafts')?.page)||1))}wasSearching.current=searchOpen},[searchOpen,token])
  const filtered=library.rows.filter(row=>(row.name||t[1]).toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()))
  const pages=Math.max(1,Math.ceil(filtered.length/PAGE_SIZE)),current=Math.min(page,pages),visible=filtered.slice((current-1)*PAGE_SIZE,current*PAGE_SIZE)
  useEffect(()=>{if(!searchOpen&&!library.loading&&!library.failed)rememberRegistrationView(token,'drafts',{page:current})},[token,current,searchOpen,library.loading,library.failed])
  useRegistrationScroll(token,'drafts',!searchOpen,!library.loading)
  const details=useDraftDetails(library.loading?[]:visible,library)
  async function remove(row){
    if(lock.current||disabled||library.loading||!isActiveReaderSession(token))return
    // Local drafts may contain pending publish or unsynced changes. Delegate their
    // deletion to the existing editor restore/discard flow instead of bypassing it.
    if(row.local){if(window.confirm(t[15]))onOpen(row);return}
    if(!window.confirm(t[15]))return
    lock.current=true;setDeleting(true);setError('')
    try{
      const store=createWorkspaceLocalStore(),local=await store.read(workspaceLocalKey(String(getReaderSessionIdentity(token)?.userId||''),null))
      if(!isActiveReaderSession(token))return
      if(local?.draft?.id===row.id){library.refresh();throw new Error(t[4])}
      await library.api.discard(row.id,{expected_version:row.version})
      if(alive.current)library.refresh()
    }catch(e){if(alive.current)setError(e.message||t[5])}
    finally{lock.current=false;if(alive.current)setDeleting(false)}
  }
  const busy=disabled||deleting||library.loading
  return <section className="space-y-4 pb-4 text-[#171923]">
    {searchOpen&&<div className="flex items-center gap-2 rounded-xl bg-gray-100 px-3"><Search size={18} className="shrink-0 text-gray-500"/><input autoFocus value={query} onChange={e=>{setQuery(e.target.value);setPage(1)}} placeholder={t[10]} aria-label={t[10]} className="min-w-0 flex-1 bg-transparent py-3 text-sm outline-none"/><button type="button" onClick={onCloseSearch} aria-label={t[21]} className="p-2"><X size={18}/></button></div>}
    <div className="flex items-center justify-between gap-2 text-xs text-gray-500"><span>{filtered.length} {t[8]}</span><span>{t[11]} ↓</span></div>
    {library.loading&&<p role="status" className="text-sm text-gray-500">{t[18]}</p>}
    {(error||library.failed)&&<div role="alert" className="rounded-xl border border-gray-200 p-3 text-sm text-gray-600"><p>{error||t[5]}</p><button type="button" onClick={()=>{setError('');library.refresh()}} className="mt-2 underline">{t[6]}</button></div>}
    {library.rows.some(r=>r.blocked)&&<p className="text-xs text-gray-500">{t[4]}</p>}
    <div className="grid grid-cols-2 gap-3">
      {visible.map(row=>{const info=details[row.id],count=info?.memberCount??row.memberCount,date=formatDate(row.updated_at,language),synced=!row.local||row.synced
        return <article key={row.id} className="flex aspect-[9/16] min-h-[250px] min-w-0 flex-col rounded-2xl border border-[#E5DDF0] bg-white p-3">
          <button type="button" disabled={busy||row.blocked} onClick={()=>onOpen(row)} className="flex min-h-0 flex-1 flex-col justify-center gap-2 text-left disabled:opacity-60">
            <DraftArt url={info?.coverUrl}/><h2 className="line-clamp-2 break-words text-sm font-semibold">{row.name||t[1]}</h2>
            <p className="text-xs text-gray-500">{Number.isInteger(count)?`${count} ${t[12]}`:info?t[19]:t[18]}</p>
            {date&&<p className="text-[11px] text-gray-500">{t[11]}: {date}</p>}
            {info?.failed&&<p className="text-[11px] text-gray-500">{t[22]}</p>}
          </button>
          <div className="mt-2 flex items-center gap-1 border-t border-gray-100 pt-2"><span className="flex min-w-0 flex-1 items-center gap-1 text-[10px] leading-tight text-gray-500">{synced?<Cloud size={14} className="shrink-0"/>:<CloudOff size={14} className="shrink-0"/>}<span className="break-words">{synced?t[3]:t[2]}</span></span><button type="button" disabled={busy||row.blocked} aria-label={t[13]} onClick={()=>onOpen(row)} className="shrink-0 p-2 disabled:opacity-40"><Pencil size={16}/></button><button type="button" disabled={busy} aria-label={t[14]} onClick={()=>void remove(row)} className="shrink-0 p-2 disabled:opacity-40"><Trash2 size={16}/></button></div>
        </article>
      })}
    </div>
    {!library.loading&&!library.failed&&!filtered.length&&<p className="py-12 text-center text-sm text-gray-500">{query.trim()?t[20]:t[9]}</p>}
    {pages>1&&<div className="flex items-center justify-between gap-2 text-sm"><button type="button" disabled={current===1||busy} onClick={()=>setPage(current-1)} className="rounded-lg border px-3 py-2 disabled:opacity-40">{t[16]}</button><span className="text-xs tabular-nums text-gray-500">{current} / {pages}</span><button type="button" disabled={current===pages||busy} onClick={()=>setPage(current+1)} className="rounded-lg border px-3 py-2 disabled:opacity-40">{t[17]}</button></div>}
  </section>
}
// Preserve the old export for any existing consumers while the page migrates.
export default function WorkspaceDraftLibrary({token,language,onOpen,disabled,reload}){
  const library=useWorkspaceDraftLibrary({token,reload}),[open,setOpen]=useState(false)
  return open?<DraftLibraryPage library={library} language={language} token={token} onOpen={onOpen} disabled={disabled}/>:<DraftLibraryCard library={library} language={language} onOpen={()=>setOpen(true)}/>
}
