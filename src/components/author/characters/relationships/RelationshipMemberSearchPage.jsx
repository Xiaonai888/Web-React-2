import { useEffect, useRef, useState } from 'react'
import { ChevronLeft, Search } from 'lucide-react'
import { crId, crTrimTo } from '../../../../utils/characterRelationshipRules'
import { searchStructureCharacters } from '../../../../services/characterRelationships.service'
import { MemberAvatar } from './RelationshipMemberList'
import { WorkspaceSheet } from './RelationshipWorkspaceControls'
import { createPortal } from 'react-dom'

// Workspace uses an overlay so no result never replaces the graph. Other callers keep the full-screen search.
// Selection returns to the same Add Member dialog with anchor and position intact.
export default function RelationshipMemberSearchPage({ structureId, token, text, onBack, onSelect, sheet=false, excludedIds=[] }) {
  const [query,setQuery]=useState(''), [searched,setSearched]=useState(''), [page,setPage]=useState(1)
  const [data,setData]=useState(null), [loading,setLoading]=useState(false), [error,setError]=useState('')
  const request=useRef(null),timer=useRef(null),[toast,setToast]=useState('')
  const notify=message=>{clearTimeout(timer.current);setToast(message);timer.current=setTimeout(()=>setToast(''),2000)}
  useEffect(()=>()=>clearTimeout(timer.current),[])
  useEffect(()=>()=>request.current?.abort(),[])
  useEffect(()=>{
    const handler=e=>{if(e.key==='Escape')onBack()}
    window.addEventListener('keydown',handler)
    return()=>window.removeEventListener('keydown',handler)
  },[onBack])
  function change(value){
    request.current?.abort();setQuery(crTrimTo(value,200));setSearched('');setData(null);setError('');setLoading(false);setPage(1)
  }
  async function search(value,p=1){
    const clean=value.trim();if(!clean)return
    request.current?.abort();const controller=new AbortController();request.current=controller
    setLoading(true);setData(null);setError('');setSearched(clean);setPage(p)
    try{
      const r=await searchStructureCharacters({search:clean,structure_id:structureId,page:p,token,signal:controller.signal})
      if(controller.signal.aborted)return
      if(typeof r.has_more!=='boolean'||r.items.some(x=>!crId(x.character_id)||typeof x.name!=='string'||!x.name.trim()))throw new Error('Invalid character search response.')
      const existing=new Set(excludedIds)
      const filtered={...r,items:r.items.filter(x=>!existing.has(x.character_id))}
      setData(filtered)
      if(!filtered.items.length)notify(filtered.has_more?(text('noResults')+' · '+text('next')):text('noResults'))
    }catch(e){if(!controller.signal.aborted)setError(e.message||text('failed'))}
    finally{if(!controller.signal.aborted)setLoading(false)}
  }
  const content=<div role="dialog" aria-modal="true" aria-label={text('search')} className={sheet?"bg-white text-[#171923]":"fixed inset-0 z-[215] overflow-y-auto bg-white text-[#171923]"}>
    <div className="mx-auto max-w-[480px] space-y-4 px-4 pb-8" style={{paddingTop:'env(safe-area-inset-top, 0px)'}}>
      <header className="-ml-3 flex min-h-14 items-center gap-2">
        {!sheet&&<button type="button" aria-label={text('back')} onClick={onBack} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full"><ChevronLeft size={26} strokeWidth={2.2}/></button>}
        <form className="flex min-w-0 flex-1 items-center gap-2" onSubmit={e=>{e.preventDefault();void search(query)}}>
          <input autoFocus aria-label={text('search')} placeholder={text('search')} value={query} onChange={e=>change(e.target.value)} className="min-w-0 flex-1 rounded-xl border border-[#E5E1EA] px-3 py-2.5 text-sm"/>
          <button type="submit" aria-label={text('search')} disabled={loading||!query.trim()} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full disabled:opacity-40"><Search size={22}/></button>
        </form>
      </header>
      {loading&&<p role="status" className="text-center text-sm text-gray-500">{text('loading')}</p>}
      {error&&<div role="alert" className="space-y-2 text-sm text-red-600"><p>{error}</p><button type="button" className="underline" onClick={()=>search(searched,page)}>{text('retry')}</button></div>}
      {data&&<><div className="space-y-2">{data.items.map(row=><button type="button" key={row.character_id} onClick={()=>onSelect(row)} className="flex w-full items-center gap-3 rounded-xl border border-[#E5E1EA] p-3 text-left"><MemberAvatar member={row}/><span className="min-w-0 flex-1 break-words text-sm font-medium">{row.name}</span></button>)}</div>
      {(page>1||data.has_more)&&<div className="flex items-center justify-between text-sm"><button type="button" className="rounded-lg border px-3 py-2 disabled:opacity-40" disabled={page===1} onClick={()=>search(searched,page-1)}>{text('previous')}</button><span>{page}</span><button type="button" className="rounded-lg border px-3 py-2 disabled:opacity-40" disabled={!data.has_more} onClick={()=>search(searched,page+1)}>{text('next')}</button></div>}</>}
    </div>
  </div>
  return <>{sheet?<WorkspaceSheet title={text('search')} onClose={onBack}>{content}</WorkspaceSheet>:content}{toast&&createPortal(<div role="status" className="pointer-events-none fixed inset-x-4 bottom-[calc(84px+env(safe-area-inset-bottom,0px))] z-[11000] flex justify-center"><span className="rounded-xl bg-[#303033] px-4 py-2.5 text-sm text-white shadow-lg">{toast}</span></div>,document.body)}</>
}
