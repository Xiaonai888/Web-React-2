import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Network, ChevronRight } from 'lucide-react'
import { getAuthToken } from '../../config/api'
import { getDisplayLanguageId, useDisplayTranslation } from '../../utils/displayLanguage'
import { crId, crReaderPath } from '../../utils/characterRelationshipRules'
import { fetchReaderMaps } from '../../services/characterRelationships.service'
import { useCharacterSessionKey } from './CharacterAccountGate'

const copy = {
  en:['Relationship Maps','members','Previous','Next','Retry maps','Unable to load relationship maps.'],
  km:['ក្រាបទំនាក់ទំនង','សមាជិក','មុន','បន្ទាប់','សាកម្តងទៀត','មិនអាចផ្ទុកក្រាបទំនាក់ទំនងបាន។'],
  zh:['关系图','成员','上一页','下一页','重试','无法加载关系图。'],
  ja:['相関図','メンバー','前へ','次へ','再試行','相関図を読み込めません。'],
  ko:['인물 관계도','구성원','이전','다음','다시 시도','관계도를 불러올 수 없습니다.'],
}
export default function CharacterRelationshipMaps({ characterId }) {
  const session = useCharacterSessionKey()
  return session && crId(characterId) ? <Maps key={`${session}:${characterId}`} characterId={characterId}/> : null
}
function Maps({ characterId }) {
  useDisplayTranslation()
  const [title,members,previous,next,retry,failed] = copy[getDisplayLanguageId()] || copy.en
  const [page,setPage] = useState(1), [reload,setReload] = useState(0), [visible,setVisible] = useState(()=>document.visibilityState!=='hidden')
  const [state,setState] = useState(null)
  const request = useRef(null)
  useEffect(()=>{
    const change=()=>{
      request.current?.abort();setState(null);setVisible(document.visibilityState!=='hidden');setPage(1);setReload(x=>x+1)
    }
    document.addEventListener('visibilitychange',change)
    return()=>document.removeEventListener('visibilitychange',change)
  },[])
  useEffect(()=>{
    if(!visible)return
    const controller=new AbortController();request.current=controller;setState(null)
    fetchReaderMaps(characterId,{page,token:getAuthToken(),signal:controller.signal}).then(data=>{
      if(controller.signal.aborted)return
      if(typeof data.has_more!=='boolean'||data.items.some(row=>!crId(row.id)||typeof row.name!=='string'||!Number.isSafeInteger(row.member_count)||row.member_count<1))throw new Error('Invalid map response.')
      if(!data.items.length&&page>1){setPage(1);return}
      setState({page,reload,items:data.items,has_more:data.has_more})
    }).catch(error=>{
      if(controller.signal.aborted)return
      setState({page,reload,error:![401,403,404].includes(error.status)})
    })
    return()=>controller.abort()
  },[characterId,page,reload,visible])
  if(!visible||state?.page!==page||state.reload!==reload)return null
  if(state.error)return <section className="border-b border-[var(--shadow-border)] pb-4"><p role="status" className="text-xs opacity-70">{failed}</p><button type="button" className="mt-1 text-sm text-[#7945E7] underline" onClick={()=>setReload(x=>x+1)}>{retry}</button></section>
  if(!state.items?.length)return null
  return <section className="space-y-2 border-b border-[var(--shadow-border)] pb-4">
    <h3 className="font-bold">{title}</h3>
    {state.items.map(item=><Link key={item.id} to={`${crReaderPath(item.id)}?character=${encodeURIComponent(characterId)}`} className="flex items-center gap-3 rounded-xl border border-[var(--shadow-border)] p-3 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#7945E7]"><Network size={21} className="shrink-0 text-[#7945E7]" aria-hidden="true"/><div className="min-w-0 flex-1"><p className="break-words text-sm font-medium [overflow-wrap:anywhere]">{item.name}</p><p className="text-xs opacity-70">{item.member_count.toLocaleString()} {members}</p></div><ChevronRight size={17} className="shrink-0 opacity-60" aria-hidden="true"/></Link>)}
    {(page>1||state.has_more)&&<div className="flex items-center justify-between gap-2 text-xs"><button type="button" disabled={page===1} onClick={()=>setPage(p=>p-1)} className="rounded-lg border px-3 py-2 disabled:opacity-40">{previous}</button><span>{page}</span><button type="button" disabled={!state.has_more} onClick={()=>setPage(p=>p+1)} className="rounded-lg border px-3 py-2 disabled:opacity-40">{next}</button></div>}
  </section>
}
