import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ChevronLeft, Search, Pencil, Trash2, Plus, Check, X } from 'lucide-react'
import { useAuthorPageFooterVisibility } from '../../components/AuthorPageFooterShell'
import { CharacterAccountNotice, useCharacterSessionKey } from '../../components/events/CharacterAccountGate'
import { getAuthToken } from '../../config/api'
import { isActiveReaderSession } from '../../utils/readerActiveAccount'
import { getDisplayLanguageId, useDisplayTranslation } from '../../utils/displayLanguage'
import { CR_PATH, crText, crTrimTo, crLength } from '../../utils/characterRelationshipRules'
import { fetchLabels, addLabel, editLabel, removeLabel } from '../../services/characterRelationships.service'
const strings={en:['New relationship','Search relationships','No saved relationships.','Delete this label? Existing connections will not change.','Save','Add','Reusable labels · Free'],km:['ទំនាក់ទំនងថ្មី','ស្វែងរកទំនាក់ទំនង','មិនទាន់មានពាក្យរក្សាទុក។','លុបពាក្យនេះ? ខ្សែទំនាក់ទំនងចាស់មិនផ្លាស់ប្តូរទេ។','រក្សាទុក','បន្ថែម','ពាក្យប្រើឡើងវិញ · ឥតគិតថ្លៃ'],zh:['新关系','搜索关系','没有已保存的关系。','删除此标签？现有连接不变。','保存','添加','可重复使用 · 免费'],ja:['新しい関係','関係を検索','保存済みの関係はありません。','削除しますか？既存の接続は変わりません。','保存','追加','再利用可能・無料'],ko:['새 관계','관계 검색','저장된 관계가 없습니다.','이 라벨을 삭제할까요? 기존 연결은 유지됩니다.','저장','추가','재사용 가능 · 무료']}
const input='w-full min-w-0 rounded-xl border border-[#E5E1EA] bg-white px-3 py-2.5 text-sm'
export default function CharacterRelationshipLabelsPage(){
  useAuthorPageFooterVisibility(false);const session=useCharacterSessionKey()
  return session?<Labels key={session}/>:<main className="p-4"><CharacterAccountNotice/></main>
}
function Labels(){
  useDisplayTranslation();const lang=getDisplayLanguageId(),t=crText(lang),s=strings[lang]||strings.en,navigate=useNavigate(),token=useRef(getAuthToken()).current
  const [query,setQuery]=useState(''),[search,setSearch]=useState(''),[page,setPage]=useState(1),[reload,setReload]=useState(0),[data,setData]=useState(null),[loading,setLoading]=useState(true),[error,setError]=useState(''),[value,setValue]=useState(''),[editing,setEditing]=useState(null),[busy,setBusy]=useState(false)
  const alive=useRef(false),lock=useRef(false)
  useEffect(()=>{alive.current=true;return()=>{alive.current=false}},[])
  useEffect(()=>{const c=new AbortController();setLoading(true);setError('');setData(null);fetchLabels({search,page,token,signal:c.signal}).then(r=>{if(!c.signal.aborted)setData(r)}).catch(e=>{if(!c.signal.aborted)setError(e.message)}).finally(()=>{if(!c.signal.aborted)setLoading(false)});return()=>c.abort()},[search,page,reload,token])
  function reset(){setEditing(null);setValue('')}
  async function change(fn,after){if(lock.current||!isActiveReaderSession(token))return;lock.current=true;setBusy(true);setError('');try{await fn();if(alive.current&&isActiveReaderSession(token)){after();setReload(n=>n+1)}}catch(e){if(alive.current)setError(e.message)}finally{lock.current=false;if(alive.current)setBusy(false)}}
  function save(e){e.preventDefault();if(!value.trim()||busy||loading||(!editing&&data?.used>=100))return;void change(()=>editing?editLabel(editing,{label:value.trim()},{token}):addLabel({label:value.trim()},{token}),()=>{reset();setPage(1);setQuery('');setSearch('')})}
  return <main className="min-h-screen bg-white text-[#171923]"><div className="mx-auto max-w-[480px] space-y-4 px-4 pb-8">
    <header className="-ml-3 flex min-h-14 items-center gap-2"><button type="button" disabled={busy} aria-label={t('back')} onClick={()=>navigate(CR_PATH)} className="flex h-10 w-10 items-center justify-center"><ChevronLeft size={26}/></button><h1 className="flex-1 text-xl font-bold">{t('labels')}</h1></header>
    <div className="flex justify-between text-sm text-gray-500"><span>{s[6]}</span>{data&&<span>{data.used} / {data.limit}</span>}</div>
    <form onSubmit={save} className="space-y-1"><div className="flex gap-2"><input className={input} aria-label={s[0]} placeholder={s[0]} value={value} disabled={busy} onChange={e=>setValue(crTrimTo(e.target.value,100))}/><button type="submit" disabled={busy||loading||!value.trim()||(!editing&&data?.used>=100)} className="flex items-center gap-1 rounded-xl bg-[#171923] px-3 text-sm text-white disabled:opacity-40">{editing?<Check size={16}/>:<Plus size={16}/>} {s[editing?4:5]}</button>{editing&&<button type="button" disabled={busy} aria-label={t('cancel')} onClick={reset}><X size={18}/></button>}</div><p className="text-right text-xs text-gray-500">{crLength(value)} / 100</p></form>
    <form className="flex gap-2" onSubmit={e=>{e.preventDefault();setSearch(query.trim());setPage(1);setReload(n=>n+1)}}><input className={input} aria-label={s[1]} placeholder={s[1]} value={query} onChange={e=>setQuery(crTrimTo(e.target.value,100))}/><button type="submit" disabled={busy} aria-label={s[1]} className="rounded-xl border px-3"><Search size={18}/></button></form>
    {loading&&<p role="status" className="text-sm text-gray-500">{t('loading')}</p>}{error&&<div role="alert" className="text-sm text-red-600"><p>{error}</p><button type="button" onClick={()=>setReload(n=>n+1)} className="underline">{t('retry')}</button></div>}
    {data&&<><div className="divide-y">{data.items.map(row=><div key={row.id} className="flex items-center gap-2 py-3"><p className="min-w-0 flex-1 break-words text-sm">{row.label}</p><button type="button" disabled={busy} aria-label={t('edit')} className="p-2" onClick={()=>{setEditing(row.id);setValue(row.label)}}><Pencil size={17}/></button><button type="button" disabled={busy} aria-label={t('delete')} className="p-2" onClick={()=>{if(window.confirm(s[3]))void change(()=>removeLabel(row.id,{token}),()=>{if(editing===row.id)reset();if(data.items.length===1&&page>1)setPage(p=>p-1)})}}><Trash2 size={17}/></button></div>)}{!data.items.length&&<p className="py-5 text-center text-sm text-gray-500">{s[2]}</p>}</div><div className="flex justify-between text-sm"><button type="button" disabled={busy||page===1} onClick={()=>setPage(p=>p-1)}>{t('previous')}</button><span>{page}</span><button type="button" disabled={busy||!data.has_more} onClick={()=>setPage(p=>p+1)}>{t('next')}</button></div></>}
  </div></main>
}
