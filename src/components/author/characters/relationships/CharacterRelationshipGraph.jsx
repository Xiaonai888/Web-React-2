import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowDown,
  ArrowRight,
  ChevronRight,
  Maximize2,
  Minus,
  Pencil,
  Plus,
  Search,
  UserRound,
  X,
  LocateFixed,
  RotateCcw,
  Network
} from 'lucide-react'
import { getDisplayLanguageId, useDisplayTranslation } from '../../../../utils/displayLanguage'
import { crTrimTo } from '../../../../utils/characterRelationshipRules'
import { layoutGraph } from '../../../../utils/characterRelationshipGraph'
import PrivateCharacterImage from '../../../events/PrivateCharacterImage'
import useRelationshipGraph from './useRelationshipGraph'
import useRelationshipViewport from './useRelationshipViewport'
import { useWorkspaceAvatars } from './useWorkspaceEditor'
import { WorkspaceSheet } from './RelationshipWorkspaceControls'
import WorkspaceMiniMap from './WorkspaceMiniMap.jsx'
import RelationshipNodeToolbar from './RelationshipNodeToolbar.jsx'
import { getPositionOptions } from '../../../../utils/characterPositionRules.mjs'
import { navigatorWorld } from './relationshipViewport.mjs'
import { findMembers,quickAddTargets } from './workspaceAddRules.mjs'
import { createPortal } from 'react-dom'

const en={search:'Search members',reset:'Reset view',more:'Load more',expand:'Expand connections',same:'Add Same Level',below:'Add Below',edit:'Edit member',open:'Open character',close:'Close',empty:'No members to display.',loading:'Loading…',retry:'Retry',hint:'Swipe or scroll to pan. Use + and − to zoom.',dense:'Many connections. Select a member to view its lines.',select:'Select a member',zoomIn:'Zoom in',zoomOut:'Zoom out',window:'Loaded members',result:'Search / branch results',next:'Next results',connect:'Connect Existing Member',move:'Move Position'}
const km={search:'ស្វែងរកសមាជិក',reset:'ផ្ទុកក្រាបឡើងវិញ',more:'ផ្ទុកបន្ថែម',expand:'ពង្រីកទំនាក់ទំនង',same:'បន្ថែមស្មើគ្នា',below:'បន្ថែមខាងក្រោម',edit:'កែសមាជិក',open:'បើកព័ត៌មានតួអង្គ',close:'បិទ',empty:'មិនមានសមាជិកសម្រាប់បង្ហាញ។',loading:'កំពុងផ្ទុក…',retry:'សាកម្តងទៀត',hint:'អូស ឬ Scroll ដើម្បីផ្លាស់ទី។ ប្រើ + និង − ដើម្បីពង្រីក។',dense:'ខ្សែទំនាក់ទំនងច្រើន។ ជ្រើសសមាជិកដើម្បីមើលខ្សែ។',select:'ជ្រើសសមាជិក',zoomIn:'ពង្រីក',zoomOut:'បង្រួម',window:'សមាជិកដែលបានផ្ទុក',result:'លទ្ធផលស្វែងរក / ទំនាក់ទំនង',next:'លទ្ធផលបន្ទាប់',connect:'ភ្ជាប់សមាជិកដែលមានស្រាប់',move:'ផ្លាស់ទី'}
const control='flex min-h-9 items-center justify-center gap-1 rounded-lg border border-[#E5E1EA] bg-white px-2 text-xs disabled:opacity-40'
export default function CharacterRelationshipGraph(props){return props.localGraph?<LocalGraph {...props}/>:<RemoteGraph {...props}/>}
function RemoteGraph(props){const graphState=useRelationshipGraph(props);return <GraphView {...props} graphState={graphState}/>}
function LocalGraph(props){
  const {localGraph,loadAvatars,focusRequest}=props,[query,setQuery]=useState(''),[anchor,setAnchor]=useState(null),[limit,setLimit]=useState(30),[offset,setOffset]=useState(0)
  const [appliedFocus,setAppliedFocus]=useState(null),lastExternal=useRef(null)
  function focusMember(characterId,request={characterId}){
    const index=localGraph.items.findIndex(n=>n.character_id===characterId)
    if(index<0)return false
    if(anchor||query||index<offset||index>=offset+limit){setQuery('');setAnchor(null);setLimit(30);setOffset(Math.floor(index/30)*30)}
    setAppliedFocus(request);return true
  }
  useLayoutEffect(()=>{
    if(!focusRequest||focusRequest===lastExternal.current)return
    if(focusMember(focusRequest.characterId,focusRequest))lastExternal.current=focusRequest
  },[focusRequest,localGraph.items])
  const matches=useMemo(()=>{if(anchor){const ids=new Set([anchor]);for(const e of localGraph.connections){if(e.source_id===anchor)ids.add(e.target_id);if(e.target_id===anchor)ids.add(e.source_id)}return localGraph.items.filter(n=>ids.has(n.character_id))}return localGraph.items.filter(n=>!query||n.display_name.toLowerCase().includes(query.toLowerCase()))},[localGraph,query,anchor])
  useEffect(()=>{if(offset>=matches.length&&offset>0)setOffset(0)},[matches.length,offset])
  const visible=useMemo(()=>matches.slice(offset,offset+limit),[matches,limit,offset]),items=useWorkspaceAvatars(visible,loadAvatars)
  const graph=useMemo(()=>{const ids=new Set(items.map(n=>n.character_id));return {...localGraph,items,connections:localGraph.connections.filter(e=>ids.has(e.source_id)&&ids.has(e.target_id)),has_more:matches.length>offset+limit}},[localGraph,items,matches.length,limit,offset])
  const graphState={graph,busy:false,error:'',windowInfo:{anchor_id:anchor,search:query},reset:()=>{setQuery('');setAnchor(null);setLimit(30);setOffset(0)},search:q=>findMembers(localGraph,q),focusMember,expand:id=>{setAnchor(id);setQuery('');setLimit(20);setOffset(0)},next:()=>{if(limit>=120){setOffset(n=>n+limit);setLimit(20)}else setLimit(n=>Math.min(120,n+20))}}
  return <GraphView {...props} focusRequest={appliedFocus} graphState={graphState}/>
}
function GraphView({ graphState, id, mode='reader', token, revision, disabled=false, highlightId, onAdd, onEdit, onOpen, onConnect, onMove, onPosition, onRemove, onRefresh, localGraph, focusRequest, addAllowed=true, quickAddAllowed=true, workspace=false, panel='', onPanelClose }) {
  useDisplayTranslation();const lang=getDisplayLanguageId(),t=['km','kh'].includes(String(lang).toLowerCase())?km:en
  const {graph,busy,error,windowInfo,reset,search,expand,next,focusOrigin}=graphState
  const [query,setQuery]=useState(''),[selected,setSelected]=useState(null),[menu,setMenu]=useState(false)
  const [searchMatches,setSearchMatches]=useState(null),[searchPage,setSearchPage]=useState(1),[toast,setToast]=useState('')
  const toastTimer=useRef(null),quickTimer=useRef(null),[quickSettled,setQuickSettled]=useState(true)
  const [quickAdd,setQuickAdd]=useState(()=>{try{return localStorage.getItem('shadow.cr.quickAdd.v1')!=='off'}catch{return true}})
  useEffect(()=>()=>{clearTimeout(toastTimer.current);clearTimeout(quickTimer.current)},[])
  function notify(message){clearTimeout(toastTimer.current);setToast(message);toastTimer.current=setTimeout(()=>setToast(''),2000)}
  function toggleQuickAdd(){setQuickAdd(value=>{const next=!value;try{localStorage.setItem('shadow.cr.quickAdd.v1',next?'on':'off')}catch{}return next})}
  const layout=useMemo(()=>layoutGraph(graph.items,graph.connections),[graph.items,graph.connections])
  const {viewport,view,center,fit,zoomBy,navigateTo,handlers}=useRelationshipViewport(layout,highlightId)
  const node=graph.items.find(n=>n.character_id===selected)
  const dense=layout.paths.length>250
  const authorToolbar=mode==='owner'&&workspace
  const options=useMemo(()=>{if(!authorToolbar||!selected||!localGraph||!node)return null;try{return getPositionOptions(localGraph,selected)}catch{return null}},[authorToolbar,selected,localGraph,node])
  const readerFocus=mode==='reader'?highlightId:undefined
  const originPosition=readerFocus?layout.positions.find(p=>p.node.character_id===readerFocus):null
  const active=selected||readerFocus
  const originCopy=({km:['តួអង្គដែលកំពុងមើល','ត្រឡប់ទៅតួអង្គ'],zh:['当前角色','返回角色'],ja:['閲覧中の人物','人物に戻る'],ko:['보고 있는 인물','인물로 돌아가기'],en:['Viewed character','Return to character']})[lang]||(['kh'].includes(lang)?['តួអង្គដែលកំពុងមើល','ត្រឡប់ទៅតួអង្គ']:['Viewed character','Return to character'])
  const previousView=useRef(view)
  const paths=dense?layout.paths.filter(e=>e.source_id===active||e.target_id===active):layout.paths
  const blocked=disabled||busy
  const quickTargets=useMemo(()=>authorToolbar&&quickAdd&&quickAddAllowed&&localGraph?quickAddTargets(localGraph,layout.positions):[],[authorToolbar,quickAdd,quickAddAllowed,localGraph,layout.positions])
  useEffect(()=>{setQuickSettled(false);clearTimeout(quickTimer.current);quickTimer.current=setTimeout(()=>setQuickSettled(true),250);return()=>clearTimeout(quickTimer.current)},[view.x,view.y,view.scale])
  useEffect(()=>{if(panel!=='search'){setSearchMatches(null);setSearchPage(1)}},[panel])
  useEffect(()=>{if(!node)setMenu(false)},[node])
  // Center only on initial load / newly available origin, never on image hydration or a pan.
  const initialFocus=useRef(null)
  useLayoutEffect(()=>{
    if(!layout.positions.length){initialFocus.current=null;return}
    const key=`${id}:${readerFocus||''}:${originPosition?'origin':'graph'}`
    if(initialFocus.current!==key){initialFocus.current=key;center(originPosition?1.25:1)}
  },[id,readerFocus,Boolean(originPosition),layout.positions.length===0,center])
  useEffect(()=>{
    const previous=previousView.current;previousView.current=view
    if(authorToolbar&&(previous.x!==view.x||previous.y!==view.y||previous.scale!==view.scale))setMenu(false)
  },[authorToolbar,view])
  useEffect(()=>{if(authorToolbar&&panel)setMenu(false)},[authorToolbar,panel])
  useEffect(()=>{
    if(!authorToolbar||!menu)return
    const close=e=>{if(e.key==='Escape')setMenu(false)}
    const outside=e=>{if(!e.target.closest?.('[data-cr-node],[data-cr-toolbar]'))setMenu(false)}
    document.addEventListener('keydown',close);document.addEventListener('pointerdown',outside)
    return()=>{document.removeEventListener('keydown',close);document.removeEventListener('pointerdown',outside)}
  },[authorToolbar,menu])
  const lastPositionFocus=useRef(null)
  useLayoutEffect(()=>{
    if(!authorToolbar||!focusRequest||lastPositionFocus.current===focusRequest)return
    const target=layout.positions.find(p=>p.node.character_id===focusRequest.characterId)
    const world=navigatorWorld(layout.width,layout.height)
    if(!target||!world||!viewport.current)return
    lastPositionFocus.current=focusRequest;setSelected(focusRequest.characterId);setMenu(false)
    navigateTo((target.x-world.left)/world.size,(target.y-world.top)/world.size)
  },[authorToolbar,focusRequest,layout,navigateTo,viewport])
  function directional(target){
    if(!target||!node)return
    if(target.requiresConfirmation){action(n=>onMove?.(n,{scope:'character',targetLevel:target.level}));return}
    action(n=>onPosition?.({action:'relocate',character_id:n.character_id,scope:'character',target_level:target.level,allow_edge_changes:false}))
  }
  function swap(neighbor){if(neighbor)action(n=>onPosition?.({action:'swap_order',character_id:n.character_id,anchor_id:neighbor}))}
  function returnToOrigin(){
    setSelected(null);setMenu(false);setQuery('')
    if(originPosition)center(1.25)
    else void focusOrigin?.()
  }
  function resetView(){setQuery('');setSelected(null);setMenu(false);center();void reset()}
  const tools=<div className="flex flex-wrap items-center gap-2"><button type="button" className={control} onClick={()=>zoomBy(1/1.2)} aria-label={t.zoomOut}><Minus size={17}/></button><span className="px-1 text-xs tabular-nums">{Math.round(view.scale*100)}%</span><button type="button" className={control} onClick={()=>zoomBy(1.2)} aria-label={t.zoomIn}><Plus size={17}/></button><button type="button" className={control} onClick={fit}><Maximize2 size={15}/>{lang==='km'?'សមអេក្រង់':'Fit screen'}</button><button type="button" className={control} onClick={()=>center()}>{lang==='km'?'កណ្តាល':'Center'}</button><button type="button" className={control} onClick={resetView} disabled={blocked}>{t.reset}</button>{readerFocus&&<button type="button" className={control} aria-label={originCopy[1]} title={originCopy[1]} onClick={returnToOrigin} disabled={blocked}><LocateFixed size={17}/>{originCopy[1]}</button>}{authorToolbar&&selected&&node&&<button type="button" className={control} disabled={blocked} onClick={()=>{setMenu(false);onPanelClose?.();void expand(selected)}}>{lang==='km'?'ផ្ដោតទំនាក់ទំនង':'Focus Connections'}</button>}</div>
  function chooseSearch(n){setMenu(false);setSelected(n.character_id);graphState.focusMember?.(n.character_id);setSearchMatches(null);onPanelClose?.()}
  function submitSearch(e){e.preventDefault();if(!query.trim()||blocked)return;setMenu(false)
    if(authorToolbar&&localGraph){const found=findMembers(localGraph,query);setSearchPage(1);if(!found.length){setSearchMatches(null);notify(['km','kh'].includes(lang)?'រកមិនឃើញតួអង្គ':'No character found');return}if(found.length===1){chooseSearch(found[0]);return}setSearchMatches(found);return}
    onPanelClose?.();void search(query.trim())
  }
  const searchForm=<form className="flex gap-2" onSubmit={submitSearch}><input aria-label={t.search} placeholder={t.search} value={query} onChange={e=>{setQuery(crTrimTo(e.target.value,100));setSearchMatches(null);setSearchPage(1)}} className="min-w-0 flex-1 rounded-lg border border-[#E5E1EA] px-2 py-2 text-sm"/><button type="submit" disabled={blocked||!query.trim()} aria-label={t.search} className={control}><Search size={17}/></button></form>
  function select(n){if(blocked)return;setSelected(n.character_id);setMenu(true)}
  function action(fn){setMenu(false);fn?.(node)}
  return <section className={workspace?"flex min-h-0 flex-1 flex-col bg-white text-[#171923]":"space-y-2 rounded-xl border border-[#E5E1EA] bg-white p-2 text-[#171923]"}>
    {mode==='reader'&&graph.structure&&<h2 className="break-words px-1 text-lg font-semibold">{graph.structure.name}</h2>}
    {!workspace&&<>{searchForm}{tools}<p className="px-1 text-xs text-gray-500">{lang==='km'?'ប្រើម្រាមដៃពីរពង្រីក និងម្រាមដៃមួយអូសក្រាប។':'Pinch to zoom; drag to pan.'}</p></>}
    {workspace&&panel==='search'&&<WorkspaceSheet title={t.search} onClose={onPanelClose}>{searchForm}{searchMatches&&<div className="mt-3 space-y-2">{searchMatches.slice((searchPage-1)*10,searchPage*10).map(n=><button key={n.character_id} type="button" onClick={()=>chooseSearch(n)} className="flex w-full items-center justify-between gap-2 rounded-lg border px-3 py-2 text-left text-sm"><span className="min-w-0 break-words">{n.display_name}</span><span className="shrink-0 text-xs text-gray-500">{['km','kh'].includes(lang)?'ជំនាន់':'Level'} {n.level+1}</span></button>)}{searchMatches.length>10&&<div className="flex justify-between text-xs"><button type="button" disabled={searchPage===1} onClick={()=>setSearchPage(n=>n-1)} className="disabled:opacity-40">‹</button><span>{searchPage}/{Math.ceil(searchMatches.length/10)}</span><button type="button" disabled={searchPage*10>=searchMatches.length} onClick={()=>setSearchPage(n=>n+1)} className="disabled:opacity-40">›</button></div>}</div>}</WorkspaceSheet>}
    {toast&&createPortal(<div role="status" className="pointer-events-none fixed inset-x-4 bottom-[calc(84px+env(safe-area-inset-bottom,0px))] z-[11000] flex justify-center"><span className="rounded-xl bg-[#303033] px-4 py-2.5 text-sm text-white shadow-lg">{toast}</span></div>,document.body)}
    
{workspace && panel === 'tools' && (
  <WorkspaceSheet
    title={['km', 'kh'].includes(lang) ? 'ឧបករណ៍' : 'Tools'}
    onClose={onPanelClose}
  >
    {authorToolbar ? (
      <div className="space-y-4 pb-1">

        {/* Zoom controls */}
        <div className="space-y-2">
          <p className="text-xs font-medium text-gray-500">
            {['km', 'kh'].includes(lang)
              ? 'ពង្រីក / បង្រួម'
              : 'Zoom'}
          </p>

          <div className="flex items-center gap-3">

            <div className="flex h-12 min-w-0 flex-1 items-center justify-between rounded-xl bg-gray-100">

              <button
                type="button"
                aria-label={t.zoomOut}
                onClick={() => zoomBy(1 / 1.2)}
                className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl text-black transition active:bg-gray-200"
              >
                <Minus size={20} strokeWidth={1.8} />
              </button>

              <span className="min-w-0 text-center text-sm font-semibold tabular-nums text-black">
                {Math.round(view.scale * 100)}%
              </span>

              <button
                type="button"
                aria-label={t.zoomIn}
                onClick={() => zoomBy(1.2)}
                className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl text-black transition active:bg-gray-200"
              >
                <Plus size={20} strokeWidth={1.8} />
              </button>

            </div>

            {/* Fit screen */}
            <button
              type="button"
              onClick={fit}
              className="flex min-h-12 min-w-[76px] flex-col items-center justify-center gap-1 rounded-xl px-2 text-black transition active:bg-gray-100"
            >
              <Maximize2 size={20} strokeWidth={1.8} />

              <span className="text-[11px] font-medium">
                {['km', 'kh'].includes(lang)
                  ? 'សមអេក្រង់'
                  : 'Fit screen'}
              </span>
            </button>

          </div>
        </div>

        {/* View controls */}
        <div className="grid grid-cols-3 gap-2 border-t border-gray-100 pt-4">

          {/* Center */}
          <button
            type="button"
            onClick={() => center()}
            className="flex min-h-[76px] min-w-0 flex-col items-center justify-center gap-2 rounded-xl bg-gray-100 px-1 py-3 text-black transition active:bg-gray-200"
          >
            <LocateFixed size={23} strokeWidth={1.7} />

            <span className="text-center text-[11px] font-medium leading-tight">
              {['km', 'kh'].includes(lang)
                ? 'កណ្តាល'
                : 'Center'}
            </span>
          </button>

          {/* Reset view */}
          <button
            type="button"
            onClick={resetView}
            disabled={blocked}
            className="flex min-h-[76px] min-w-0 flex-col items-center justify-center gap-2 rounded-xl bg-gray-100 px-1 py-3 text-black transition active:bg-gray-200 disabled:opacity-40"
          >
            <RotateCcw size={23} strokeWidth={1.7} />

            <span className="text-center text-[11px] font-medium leading-tight">
              {t.reset}
            </span>
          </button>

          {/* Focus connections */}
          <button
            type="button"
            disabled={blocked || !selected || !node}
            onClick={() => {
              if (!selected || !node || blocked) return
              setMenu(false)
              onPanelClose?.()
              void expand(selected)
            }}
            className="flex min-h-[76px] min-w-0 flex-col items-center justify-center gap-2 rounded-xl bg-gray-100 px-1 py-3 text-black transition active:bg-gray-200 disabled:opacity-40"
          >
            <Network size={23} strokeWidth={1.7} />

            <span className="text-center text-[11px] font-medium leading-tight">
              {['km', 'kh'].includes(lang)
                ? 'ផ្ដោតទំនាក់ទំនង'
                : 'Focus Connections'}
            </span>
          </button>

        </div>

        {/* Quick Add switch */}
        <button
          type="button"
          role="switch"
          aria-checked={quickAdd}
          aria-label={
            ['km', 'kh'].includes(lang)
              ? 'បន្ថែមរហ័ស'
              : 'Quick Add'
          }
          onClick={toggleQuickAdd}
          className="flex w-full items-center justify-between gap-4 border-t border-gray-100 pt-4 text-left"
        >
          <div className="min-w-0">
            <p className="text-sm font-medium text-black">
              {['km', 'kh'].includes(lang)
                ? 'បន្ថែមរហ័ស'
                : 'Quick Add'}
            </p>

            <p className="mt-1 text-xs text-gray-500">
              {['km', 'kh'].includes(lang)
                ? 'បង្ហាញប៊ូតុងបន្ថែមតួអង្គ'
                : 'Show quick add buttons'}
            </p>
          </div>

          <span
            aria-hidden="true"
            className={`relative h-8 w-14 shrink-0 rounded-full transition-colors duration-200 ${
              quickAdd
                ? 'bg-[#111111]'
                : 'bg-[#D0D5DD]'
            }`}
          >
            <span
              className={`absolute top-1 h-6 w-6 rounded-full bg-white shadow-sm transition-transform duration-200 ${
                quickAdd
                  ? 'translate-x-7'
                  : 'translate-x-1'
              } left-0`}
            />
          </span>
        </button>

        {/* Workspace hint */}
        <p className="text-xs text-gray-400">
          {['km', 'kh'].includes(lang)
            ? 'ប្រើម្រាមដៃពីរដើម្បីពង្រីក'
            : 'Pinch to zoom'}
        </p>

      </div>
    ) : (
      <>
        {tools}

        <p className="mt-3 text-xs text-gray-500">
          {graph.items.length} / 120 ·{' '}
          {['km', 'kh'].includes(lang)
            ? 'ប្រើម្រាមដៃពីរពង្រីក'
            : 'Pinch to zoom'}
        </p>
      </>
    )}
  </WorkspaceSheet>
)}

    {error&&<div role="alert" className="space-y-1 p-2 text-sm text-red-600"><p>{error}</p><button type="button" className="underline" onClick={onRefresh||reset}>{t.retry}</button></div>}
    {busy&&<p role="status" className="px-1 text-xs text-gray-500">{t.loading}</p>}
    {!error&&!busy&&!graph.items.length&&<p className="p-8 text-center text-sm text-gray-500">{t.empty}</p>}
    {graph.items.length>0&&<div ref={viewport} {...handlers} className={workspace?"relative min-h-0 flex-1 overflow-hidden bg-white":"relative h-[min(58dvh,520px)] min-h-[250px] overflow-hidden rounded-lg border border-gray-100 bg-white"} style={{touchAction:'none',userSelect:'none'}}>
        <div style={{width:layout.width,height:layout.height,transform:`translate(${view.x}px,${view.y}px) scale(${view.scale})`,transformOrigin:'top left'}} className="absolute left-0 top-0">
          <svg width={layout.width} height={layout.height} className="pointer-events-none absolute left-0 top-0" aria-hidden="true">
            {paths.map(e=><g key={e.id}><path d={e.d} fill="none" stroke={e.source_id===active||e.target_id===active?'#DDA600':'#B6B0C0'} strokeWidth="1.5" strokeLinejoin="round"/><text x={e.x} y={e.y} textAnchor="middle" fontSize="11" fill="#61566E" stroke="#FFFFFF" strokeWidth="3" paintOrder="stroke">{Array.from(e.label).length>22?Array.from(e.label).slice(0,22).join('')+'…':e.label}</text></g>)}
          </svg>
          {layout.positions.map(({node:n,x,y})=><button data-cr-node={n.character_id} key={n.character_id} type="button" aria-label={n.display_name} aria-pressed={active===n.character_id} onClick={()=>select(n)} disabled={blocked} style={{left:x-73,top:y-32,width:146}} className="absolute flex flex-col items-center gap-1 text-center disabled:opacity-70"><span className={`flex h-16 w-16 items-center justify-center overflow-hidden rounded-full border-2 bg-[#F2EFF6] ${readerFocus===n.character_id?'border-[#F6B800] ring-[3px] ring-[#F6B800] ring-offset-2':active===n.character_id?'border-[#F6B800]':'border-white'}`}>{n.profile_media?<PrivateCharacterImage media={n.profile_media} loading="lazy" alt="" className="h-full w-full object-cover"/>:<UserRound size={27} className="text-gray-400"/>}</span><span className={`flex max-w-full items-center justify-center gap-1 rounded bg-white px-1 text-xs ${readerFocus===n.character_id?'font-bold':'font-medium'}`} title={n.display_name}><span className="line-clamp-2 break-words">{n.display_name}</span>{authorToolbar&&<Pencil size={12} className="shrink-0 text-[#7945E7]" aria-hidden="true"/>}</span>{readerFocus===n.character_id&&<><span className="rounded-full bg-[#FFF3C4] px-1.5 py-0.5 text-[9px] font-semibold text-[#805E00]">{originCopy[0]}</span><span aria-hidden="true" className="pointer-events-none absolute left-1/2 top-0 h-16 w-16 -translate-x-1/2 rounded-full ring-4 ring-[#F6B800]/70 motion-safe:animate-pulse" style={{animationIterationCount:2}}/></>}</button>)}
          {authorToolbar&&onAdd&&quickSettled&&!blocked&&!panel&&!menu&&view.scale>=.35&&quickTargets.map(p=>{const label=({left:'Add Left',right:'Add Right',below:'Add Below'})[p.direction];const name=['km','kh'].includes(lang)?({left:'បន្ថែមឆ្វេង',right:'បន្ថែមស្តាំ',below:'បន្ថែមក្រោម'})[p.direction]:label;return <button key={`${p.node.character_id}:${p.direction}`} type="button" title={name} aria-label={`${name}: ${p.node.display_name}`} onClick={e=>{e.stopPropagation();setMenu(false);onAdd(p.node,p.direction)}} style={{left:p.x-16,top:p.y-16,width:32,height:32}} className="absolute flex items-center justify-center rounded-full border border-dashed border-[#D6A500] bg-[#FFFCF0] text-[#B48B00] active:bg-[#FFF1BB]"><Plus size={19}/></button>})}
              </div>

        {authorToolbar&&menu&&node&&!blocked&&<RelationshipNodeToolbar viewport={viewport} node={node} language={lang} onAddLeft={onAdd&&addAllowed&&options?.canSame?()=>action(n=>onAdd(n,'left')):null} onAddRight={onAdd&&addAllowed&&options?.canSame?()=>action(n=>onAdd(n,'right')):null} onBelow={onAdd&&addAllowed&&options?.canBelow?()=>action(n=>onAdd(n,'below')):null} onModify={onEdit?()=>action(onEdit):null} onConnect={onConnect&&options?.canConnect?()=>action(onConnect):null} onLeft={onPosition&&options?.left?()=>swap(options.left):null} onRight={onPosition&&options?.right?()=>swap(options.right):null} onUp={onPosition&&options?.up&&(!options.up.requiresConfirmation||onMove)?()=>directional(options.up):null} onDown={onPosition&&options?.down&&(!options.down.requiresConfirmation||onMove)?()=>directional(options.down):null} onMove={onMove&&options?.scopes.length?()=>action(onMove):null} onDelete={onRemove?()=>action(onRemove):null}/>}
        {(workspace || readerFocus) && (
          <WorkspaceMiniMap
            layout={layout}
            view={view}
            viewport={viewport}
            highlightId={readerFocus}
            onNavigate={navigateTo}
          />
        )}

    </div>}
    {dense&&<p className="text-xs text-gray-500">{t.dense}</p>}
    {graph.has_more&&<button type="button" className={`${control} w-full`} disabled={blocked} onClick={()=>void next()}>{windowInfo.anchor_id||windowInfo.search?t.next:t.more}<ChevronRight size={16}/></button>}
    {!authorToolbar&&menu&&node&&<div role="dialog" aria-modal="true" aria-label={node.display_name} className="fixed inset-0 z-[205] flex items-center justify-center bg-black/40 p-4"><div className="w-full max-w-xs space-y-2 rounded-2xl bg-white p-4 shadow-lg"><header className="flex items-center gap-2"><h3 className="min-w-0 flex-1 break-words font-semibold">{node.display_name}</h3><button type="button" onClick={()=>setMenu(false)} aria-label={t.close}><X size={20}/></button></header>
      {mode==='owner'&&<>{node.available&&onAdd&&<><button type="button" disabled={blocked} className={`${control} w-full`} onClick={()=>action(n=>onAdd(n,'same'))}><ArrowRight size={16}/>{t.same}</button><button type="button" disabled={blocked} className={`${control} w-full`} onClick={()=>action(n=>onAdd(n,'below'))}><ArrowDown size={16}/>{t.below}</button></>}{onEdit&&<button type="button" disabled={blocked} className={`${control} w-full`} onClick={()=>action(onEdit)}><Pencil size={16}/>{t.edit}</button>}{node.available&&onConnect&&<button type="button" disabled={blocked} className={`${control} w-full`} onClick={()=>action(onConnect)}>{t.connect}</button>}{node.available&&onMove&&<button type="button" disabled={blocked} className={`${control} w-full`} onClick={()=>action(onMove)}>{t.move}</button>}</>}
      {mode==='reader'&&onOpen&&<button type="button" className={`${control} w-full`} disabled={blocked} onClick={()=>action(onOpen)}>{t.open}</button>}
      <button type="button" disabled={blocked} className={`${control} w-full`} onClick={()=>action(n=>void expand(n.character_id))}>{t.expand}<ChevronRight size={16}/></button>
    </div></div>}
  </section>
}
