import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { ChevronLeft, Check, Search, UserRound } from 'lucide-react'
import { getPositionOptions, planRelocation, positionContext } from '../../../../utils/characterPositionRules.mjs'
import PrivateCharacterImage from '../../../events/PrivateCharacterImage'
import { MemberAvatar } from './RelationshipMemberList'
import { useWorkspaceAvatars } from './useWorkspaceEditor'

// Own page follows EpisodeEditorPage's GenreSheet: sticky header, two-column cards,
// one Save action. Save changes the local draft only; no direct publish or wallet call.
const strings={
  en:['Move Position','Save','Back','Current Level','Select what to move','Character','Branch','Whole Level','Only this character','Character and its connected branch','Everyone on this level','Select Level','Level','Search level','members','Current','No matching levels','Previous','Next','The following connections will change position.','Same','Below','Confirm connection changes','No available destination.','Affected members'],
  km:['ផ្លាស់ទី','រក្សាទុក','ត្រឡប់','ជំនាន់បច្ចុប្បន្ន','ជ្រើសអ្វីដែលត្រូវផ្លាស់ទី','តួអង្គ','សាខា','ជំនាន់ទាំងមូល','តែតួអង្គនេះ','តួអង្គ និងសាខាដែលភ្ជាប់','សមាជិកទាំងអស់ក្នុងជំនាន់នេះ','ជ្រើសជំនាន់','ជំនាន់','ស្វែងរកលេខជំនាន់','សមាជិក','បច្ចុប្បន្ន','មិនឃើញជំនាន់','មុន','បន្ទាប់','ខ្សែទំនាក់ទំនងខាងក្រោមនឹងប្តូរទីតាំង។','ស្មើ','ក្រោម','យល់ព្រមប្តូរទីតាំងខ្សែ','គ្មានទីតាំងដែលអាចផ្លាស់ទៅបាន។','សមាជិកដែលផ្លាស់ទី'],
  zh:['移动位置','保存','返回','当前层级','选择移动范围','角色','分支','整层','仅此角色','角色与其分支','本层所有成员','选择层级','层级','搜索层级','成员','当前','没有匹配层级','上一页','下一页','以下关系的位置将改变。','同级','下方','确认关系位置变更','没有可用目标。','受影响成员'],
  ja:['位置を移動','保存','戻る','現在の階層','移動範囲を選択','人物','分岐','階層全体','この人物のみ','人物とその分岐','この階層の全員','階層を選択','階層','階層を検索','人','現在','一致する階層なし','前へ','次へ','以下の関係の位置が変わります。','同列','下','関係の変更を確認','移動先がありません。','移動する人数'],
  ko:['위치 이동','저장','뒤로','현재 레벨','이동 범위 선택','인물','분기','레벨 전체','이 인물만','인물과 연결 분기','이 레벨의 모든 인물','레벨 선택','레벨','레벨 검색','명','현재','일치하는 레벨 없음','이전','다음','다음 관계의 위치가 변경됩니다.','같은 층','아래','관계 변경 확인','이동 가능한 위치 없음','이동 인원'],
}
const scopeKeys=['character','branch','level']
const pageSize=16
const scopePoints=[[50,15],[20,49],[50,49],[80,49],[35,87],[65,87]]
function ScopeDiagram({scope}){
  const lit=scope==='character'?[2]:scope==='branch'?[2,4,5]:[1,2,3]
  return <svg viewBox="0 0 100 104" className="mx-auto block h-auto w-full max-w-[116px]" aria-hidden="true"><path d="M50 15V34H20V49M50 34V49M50 34H80V49M50 49V70H35V87M50 70H65V87" fill="none" stroke="#bfbfbf" strokeWidth="2"/>{scopePoints.map(([x,y],i)=><circle key={i} cx={x} cy={y} r="9.5" fill={lit.includes(i)?'#F6C638':'#E5E5E5'} stroke={lit.includes(i)?'#D6A500':'#CCCCCC'} strokeWidth="1.5"/>)}</svg>
}
const surface='bg-[var(--shadow-bg-surface)] text-[var(--shadow-text-primary)]'
const muted='text-[var(--shadow-text-secondary)]'
const card=(active)=>`min-w-0 rounded-[12px] border-2 px-2 py-3 text-center transition active:scale-[0.98] ${surface} ${active?'border-[#E4B000]':'border-transparent'}`
function LevelAvatar({member,media,selected}){
  const grant=media?.profile_media||member.profile_media
  return <span title={member.display_name} className={`flex h-6 w-6 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#EAEAEA] ${selected?'ring-2 ring-[#F6B800]':''}`}>{grant?<PrivateCharacterImage media={grant} loading="lazy" alt="" className="h-full w-full object-cover"/>:<UserRound size={13} className="text-gray-400"/>}</span>
}
export default function RelationshipMovePage({graph,request,language,loadAvatars,disabled,error,onClose,onSave}){
  const s=strings[language==='kh'?'km':language]||strings.en
  const characterId=request.characterId
  const context=useMemo(()=>{try{return positionContext(graph,characterId)}catch{return null}},[graph,characterId])
  const options=useMemo(()=>{try{return getPositionOptions(graph,characterId).scopes}catch{return []}},[graph,characterId])
  const [scope,setScope]=useState(request.preset?.scope||options[0]?.scope||'character')
  const [target,setTarget]=useState(request.preset?.targetLevel??null)
  const [query,setQuery]=useState(''),[page,setPage]=useState(1),[confirmed,setConfirmed]=useState(false)
  const activeScope=options.find(o=>o.scope===scope)||options[0]
  const activeTarget=activeScope?.targets.find(t=>t.level===target)
  const plan=useMemo(()=>{if(!activeScope||!activeTarget)return null;try{return planRelocation(graph,characterId,activeScope.scope,activeTarget.level)}catch{return null}},[graph,characterId,activeScope,activeTarget])
  const current=context?.selected.level
  const levels=useMemo(()=>{
    if(!context||!activeScope)return []
    const legal=new Set(activeScope.targets.map(t=>t.level));legal.add(current)
    const q=query.trim()
    return context.levels.filter(l=>legal.has(l)&&(!q||String(l+1).includes(q)))
  },[context,activeScope,current,query])
  const lastPage=Math.max(1,Math.ceil(levels.length/pageSize)),visiblePage=Math.min(page,lastPage)
  const visible=levels.slice((visiblePage-1)*pageSize,visiblePage*pageSize)
  const previewMembers=useMemo(()=>{
    if(!context)return []
    const result=new Map([[characterId,context.selected]])
    for(const level of visible)for(const member of context.rows.get(level).slice(0,4))result.set(member.character_id,member)
    return [...result.values()]
  },[context,characterId,visible.join(',')])
  const hydrated=useWorkspaceAvatars(previewMembers,loadAvatars)
  const media=useMemo(()=>new Map(hydrated.map(n=>[n.character_id,n])),[hydrated])
  const headerBack=useRef(null),scroll=useRef(null),initialized=useRef(false)
  const affected=useMemo(()=>new Set(activeScope?.memberIds||[]),[activeScope])
  useEffect(()=>{const old=document.activeElement;headerBack.current?.focus();return()=>{if(old?.isConnected)old.focus()}},[])
  useEffect(()=>{if(!initialized.current&&levels.length){initialized.current=true;const i=levels.indexOf(target??current);if(i>=0)setPage(Math.floor(i/pageSize)+1)}},[levels,target,current])
  useEffect(()=>{setConfirmed(false)},[activeScope?.scope,activeTarget?.level,graph])
  function chooseScope(value){setScope(value);setTarget(null);setConfirmed(false);setQuery('');setPage(1)}
  function handleKeys(e){
    if(e.key==='Escape'){e.preventDefault();e.stopPropagation();onClose();return}
    if(e.key!=='Tab')return
    const controls=[...scroll.current.querySelectorAll('button:not(:disabled),input:not(:disabled),[tabindex="0"]')].filter(el=>el.getClientRects().length)
    const first=controls[0],last=controls.at(-1)
    if(e.shiftKey&&document.activeElement===first){e.preventDefault();last?.focus()}
    else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first?.focus()}
  }
  function save(){if(disabled||!plan||(plan.changedEdges.length&&!confirmed))return;onSave({action:'relocate',character_id:characterId,scope:activeScope.scope,target_level:plan.target_level,allow_edge_changes:plan.changedEdges.length>0&&confirmed})}
  const valid=!!plan&&(!plan.changedEdges.length||confirmed)&&!disabled
  const label=n=>context?.byId.get(n)?.display_name||''
  return createPortal(<div ref={scroll} className="fixed inset-0 z-[10010] overflow-y-auto overscroll-contain bg-[var(--shadow-bg-page)] text-[var(--shadow-text-primary)]" role="dialog" aria-modal="true" aria-labelledby="cr-move-title" onKeyDown={handleKeys}>
    <header className="sticky top-0 z-10 bg-[var(--shadow-bg-surface)] px-4 py-3"><div className="mx-auto grid max-w-5xl grid-cols-[minmax(44px,1fr)_auto_minmax(44px,1fr)] items-center gap-2"><button ref={headerBack} type="button" onClick={onClose} aria-label={s[2]} className="flex h-10 w-10 items-center justify-center active:scale-95"><ChevronLeft size={26}/></button><h2 id="cr-move-title" className="text-center text-[17px] font-bold">{s[0]}</h2><button type="button" onClick={save} disabled={!valid} className="justify-self-end px-1 py-2 text-[14px] font-bold text-[#0b5cff] disabled:opacity-40">{s[1]}</button></div></header>
    <main className="mx-auto max-w-5xl space-y-5 px-4 pb-[calc(24px+env(safe-area-inset-bottom,0px))] pt-5">
      {context&&<div className="flex items-center gap-3"><MemberAvatar member={media.get(characterId)||request.member||context.selected}/><div className="min-w-0"><p className="break-words text-sm font-semibold">{context.selected.display_name}</p><p className={`text-xs ${muted}`}>{s[3]} {current+1}</p></div></div>}
      {!activeScope?<p className={`py-8 text-center text-sm ${muted}`}>{s[23]}</p>:<>
        {options.length>1&&<section className="space-y-2"><h3 className="text-[14px] font-bold">{s[4]}</h3><div className="grid gap-2" style={{gridTemplateColumns:`repeat(${options.length},minmax(0,1fr))`}}>{options.map(o=>{const index=scopeKeys.indexOf(o.scope),selected=o.scope===activeScope.scope;return <button key={o.scope} type="button" disabled={disabled} aria-pressed={selected} onClick={()=>chooseScope(o.scope)} className={card(selected)}><ScopeDiagram scope={o.scope}/><span className="mt-1 block break-words text-xs font-semibold">{s[5+index]}</span><span className={`mt-2 inline-flex h-4 w-4 items-center justify-center rounded-full ${selected?'bg-[#D6A500] text-white':'bg-gray-200'}`}>{selected&&<Check size={11}/>}</span></button>})}</div><p className={`text-xs ${muted}`}>{s[8+scopeKeys.indexOf(activeScope.scope)]} · {activeScope.memberIds.length} {s[14]}</p></section>}
        {options.length===1&&<p className={`text-xs ${muted}`}>{s[8+scopeKeys.indexOf(activeScope.scope)]} · {activeScope.memberIds.length} {s[14]}</p>}
        <section className="space-y-3"><h3 className="text-[14px] font-bold">{s[11]}</h3>{(activeScope.targets.length>=pageSize||query)&&<label className={`flex h-12 items-center gap-3 rounded-full px-4 ${surface}`}><Search size={18} className={muted}/><input value={query} onChange={e=>{setQuery(e.target.value.slice(0,12));setPage(1)}} inputMode="numeric" placeholder={s[13]} aria-label={s[13]} className="min-w-0 flex-1 bg-transparent text-[14px] outline-none"/></label>}
        <div className="grid grid-cols-2 gap-3">{visible.map(level=>{const row=context.rows.get(level),isCurrent=level===current,selected=level===activeTarget?.level;return <button key={level} type="button" disabled={disabled||isCurrent} aria-pressed={selected} onClick={()=>{setTarget(level);setConfirmed(false)}} className={`${card(selected)} relative flex min-h-[100px] flex-col items-center justify-center gap-2 ${isCurrent?'opacity-60':''}`}><span className="text-[14px] font-bold">{s[12]} {level+1}</span>{selected&&<Check size={15} className="absolute right-2 top-2 text-[#C99B00]"/>}<span className="flex max-w-full flex-wrap items-center justify-center gap-1">{row.slice(0,4).map(n=><LevelAvatar key={n.character_id} member={n} media={media.get(n.character_id)} selected={affected.has(n.character_id)}/>)}{row.length>4&&<span className="text-[10px]">+{row.length-4}</span>}</span><span className={`text-xs ${muted}`}>{isCurrent?s[15]:`${row.length} ${s[14]}`}</span></button>})}</div>
        {!visible.length&&<p className={`py-6 text-center text-sm ${muted}`}>{s[16]}</p>}
        {lastPage>1&&<div className="flex items-center justify-between text-sm"><button type="button" disabled={visiblePage===1} onClick={()=>setPage(visiblePage-1)} className="px-2 py-2 disabled:opacity-40">{s[17]}</button><span>{visiblePage} / {lastPage}</span><button type="button" disabled={visiblePage===lastPage} onClick={()=>setPage(visiblePage+1)} className="px-2 py-2 disabled:opacity-40">{s[18]}</button></div>}</section>
        {plan&&<section className={`space-y-3 rounded-xl p-3 ${surface}`}><div className="flex flex-wrap items-center justify-between gap-2 text-sm font-semibold"><span>{s[5+scopeKeys.indexOf(activeScope.scope)]} · {plan.movedIds.length} {s[14]}</span><span>{s[12]} {current+1} → {plan.target_level+1}</span></div>{plan.changedEdges.length>0&&<><p className="text-xs font-medium">{s[19]}</p><div className="max-h-48 space-y-2 overflow-y-auto">{plan.changedEdges.map(e=><div key={e.id} className="break-words border-b pb-2 text-xs"><p>{label(e.source_id)} → {label(e.target_id)}</p><p className={muted}>{e.label} · {s[e.previous_position==='same'?20:21]} → {s[e.position==='same'?20:21]}</p></div>)}</div><label className="flex items-start gap-2 text-sm"><input type="checkbox" checked={confirmed} disabled={disabled} onChange={e=>setConfirmed(e.target.checked)} className="mt-1 accent-[#D6A500]"/>{s[22]}</label></>}</section>}
      </>}
      {error&&<p role="alert" className="break-words text-sm text-red-600">{error}</p>}
    </main>
  </div>,document.body)
}
