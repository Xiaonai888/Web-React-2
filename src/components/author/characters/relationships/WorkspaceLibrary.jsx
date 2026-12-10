import { useEffect, useMemo, useState } from 'react'
import { ChevronRight, FileText } from 'lucide-react'
import { API_BASE_URL } from '../../../../config/api'
import { getReaderSessionIdentity, isActiveReaderSession } from '../../../../utils/readerActiveAccount'
import { createWorkspaceDraftApi } from './workspaceDraftTransport.mjs'
import { createWorkspaceLocalStore, workspaceLocalKey } from './workspaceLocalStore.mjs'
import { listNewDrafts, mergeNewDrafts, loadStructureCovers } from './workspaceLibrary.mjs'

export function useStructureCovers(items, token, reload){
  const key=items.map(x=>x.id).join(',')
  const [state,setState]=useState(null)
  useEffect(()=>{
    if(!key)return
    const controller=new AbortController();let running=false
    async function refresh(){if(running)return;running=true;try{const urls=await loadStructureCovers({baseUrl:API_BASE_URL,token,isActive:isActiveReaderSession,structureIds:key.split(','),signal:controller.signal});if(!controller.signal.aborted)setState({key,token,reload,urls})}catch{if(!controller.signal.aborted)setState({key,token,reload,urls:{}})}finally{running=false}}
    void refresh();const timer=setInterval(refresh,240000)
    return()=>{controller.abort();clearInterval(timer)}
  },[key,token,reload])
  return state?.key===key&&state.token===token&&state.reload===reload?state.urls:{}
}
export function StructureCoverArt({url,fallback}){
  const [failed,setFailed]=useState(null)
  return <div className="relative flex aspect-video w-full shrink-0 items-center justify-center overflow-hidden rounded-xl bg-[#FAF8FD]">{url&&failed!==url?<img src={url} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" className="h-full w-full object-cover" onError={()=>setFailed(url)}/>:fallback}</div>
}
const COPY={en:['Drafts','Untitled structure','On this device','Synced draft','Finish or discard the local draft before opening another.','Could not load all drafts.','Retry'],km:['ព្រាង','រចនាសម្ព័ន្ធគ្មានឈ្មោះ','ក្នុងឧបករណ៍នេះ','ព្រាងបាន Sync','សូមរក្សាទុក ឬបោះបង់ព្រាងក្នុងឧបករណ៍សិន មុនបើកព្រាងផ្សេង។','មិនអាចផ្ទុកព្រាងទាំងអស់។','សាកម្តងទៀត'],zh:['草稿','未命名结构','此设备','已同步草稿','请先完成或舍弃本地草稿。','无法加载全部草稿。','重试'],ko:['초안','이름 없는 구조','이 기기','동기화된 초안','다른 초안을 열기 전에 로컬 초안을 완료하거나 삭제하세요.','모든 초안을 불러오지 못했습니다.','다시 시도'],ja:['下書き','無題の構造','この端末','同期済みの下書き','別の下書きを開く前に端末の下書きを保存または破棄してください。','すべての下書きを読み込めませんでした。','再試行']}
export default function WorkspaceDraftLibrary({token,language,onOpen,disabled,reload}){
  const lang=String(language||'en').toLowerCase().split('-')[0],t=COPY[lang==='kh'?'km':lang]||COPY.en
  const [state,setState]=useState({rows:[],failed:false}),[retry,setRetry]=useState(0),[open,setOpen]=useState(false)
  const api=useMemo(()=>createWorkspaceDraftApi({baseUrl:API_BASE_URL,token,isActive:isActiveReaderSession}),[token])
  useEffect(()=>{
    const c=new AbortController();const store=createWorkspaceLocalStore()
    async function load(){const results=await Promise.allSettled([Promise.resolve().then(()=>store.read(workspaceLocalKey(String(getReaderSessionIdentity(token)?.userId||''),null))),listNewDrafts(api,c.signal)]);if(c.signal.aborted||!isActiveReaderSession(token))return;const local=results[0].status==='fulfilled'?results[0].value:null,remote=results[1].status==='fulfilled'?results[1].value:[];setState({rows:mergeNewDrafts(local,remote),failed:results.some(x=>x.status==='rejected')})}
    void load();return()=>c.abort()
  },[api,token,reload,retry])
  if(!state.rows.length&&!state.failed)return null
  return <section className="rounded-xl border border-gray-200 bg-white text-[#171923]"><button type="button" aria-expanded={open} onClick={()=>setOpen(v=>!v)} className="flex w-full items-center gap-2 px-3 py-3 text-sm font-medium"><FileText size={18}/><span className="flex-1 text-left">{t[0]} ({state.rows.length})</span><ChevronRight size={17} className={open?'rotate-90':''}/></button>{open&&<div className="border-t px-3 pb-2">{state.rows.some(x=>x.blocked)&&<p className="py-2 text-xs text-gray-500">{t[4]}</p>}{state.rows.map(row=><button type="button" key={row.id} disabled={disabled||row.blocked} onClick={()=>onOpen(row)} className="flex w-full items-center gap-2 border-b py-3 text-left last:border-b-0 disabled:opacity-50"><FileText size={17} className="shrink-0 text-gray-500"/><span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium">{row.name||t[1]}</span><span className="block text-xs text-gray-500">{row.local?t[2]:t[3]}</span></span><ChevronRight size={16} className="shrink-0"/></button>)}{state.failed&&<p className="py-2 text-xs text-gray-500">{t[5]} <button type="button" className="underline" onClick={()=>setRetry(v=>v+1)}>{t[6]}</button></p>}</div>}</section>
}
