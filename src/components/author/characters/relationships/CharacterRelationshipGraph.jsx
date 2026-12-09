import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowDown, ArrowRight, ChevronRight, Maximize2, Minus, Pencil, Plus, Search, UserRound, X } from 'lucide-react'
import { getDisplayLanguageId, useDisplayTranslation } from '../../../../utils/displayLanguage'
import { crTrimTo } from '../../../../utils/characterRelationshipRules'
import { layoutGraph } from '../../../../utils/characterRelationshipGraph'
import PrivateCharacterImage from '../../../events/PrivateCharacterImage'
import useRelationshipGraph from './useRelationshipGraph'

const en={search:'Search members',reset:'Reset view',more:'Load more',expand:'Expand connections',same:'Add Same Level',below:'Add Below',edit:'Edit member',open:'Open character',close:'Close',empty:'No members to display.',loading:'Loading…',retry:'Retry',hint:'Swipe or scroll to pan. Use + and − to zoom.',dense:'Many connections. Select a member to view its lines.',select:'Select a member',zoomIn:'Zoom in',zoomOut:'Zoom out',window:'Loaded members',result:'Search / branch results',next:'Next results',connect:'Connect Existing Member',move:'Move Position'}
const km={search:'ស្វែងរកសមាជិក',reset:'ផ្ទុកក្រាបឡើងវិញ',more:'ផ្ទុកបន្ថែម',expand:'ពង្រីកទំនាក់ទំនង',same:'បន្ថែមស្មើគ្នា',below:'បន្ថែមខាងក្រោម',edit:'កែសមាជិក',open:'បើកព័ត៌មានតួអង្គ',close:'បិទ',empty:'មិនមានសមាជិកសម្រាប់បង្ហាញ។',loading:'កំពុងផ្ទុក…',retry:'សាកម្តងទៀត',hint:'អូស ឬ Scroll ដើម្បីផ្លាស់ទី។ ប្រើ + និង − ដើម្បីពង្រីក។',dense:'ខ្សែទំនាក់ទំនងច្រើន។ ជ្រើសសមាជិកដើម្បីមើលខ្សែ។',select:'ជ្រើសសមាជិក',zoomIn:'ពង្រីក',zoomOut:'បង្រួម',window:'សមាជិកដែលបានផ្ទុក',result:'លទ្ធផលស្វែងរក / ទំនាក់ទំនង',next:'លទ្ធផលបន្ទាប់',connect:'ភ្ជាប់សមាជិកដែលមានស្រាប់',move:'ផ្លាស់ទី'}
const control='flex min-h-9 items-center justify-center gap-1 rounded-lg border border-[#E5E1EA] bg-white px-2 text-xs disabled:opacity-40'
export default function CharacterRelationshipGraph({ id, mode='reader', token, revision, disabled=false, highlightId, onAdd, onEdit, onOpen, onConnect, onMove, onRefresh }) {
  useDisplayTranslation();const lang=getDisplayLanguageId(),t=['km','kh'].includes(String(lang).toLowerCase())?km:en
  const {graph,busy,error,windowInfo,reset,search,expand,next}=useRelationshipGraph({id,mode,token,revision,highlightId})
  const [query,setQuery]=useState(''),[zoom,setZoom]=useState(1),[selected,setSelected]=useState(null),[menu,setMenu]=useState(false)
  const viewport=useRef(null),drag=useRef(null)
  const layout=useMemo(()=>layoutGraph(graph.items,graph.connections),[graph.items,graph.connections])
  const node=graph.items.find(n=>n.character_id===selected)
  const dense=layout.paths.length>250
  const active=selected||highlightId
  const paths=dense?layout.paths.filter(e=>e.source_id===active||e.target_id===active):layout.paths
  const blocked=disabled||busy
  useEffect(()=>{if(!node)setMenu(false)},[node])
  useEffect(()=>{
    if(!viewport.current||!layout.positions.length)return
    const v=viewport.current, focus=layout.positions.find(p=>p.node.character_id===highlightId)
    v.scrollLeft=Math.max(0,focus?focus.x*zoom-v.clientWidth/2:(layout.width*zoom-v.clientWidth)/2)
    if(focus)v.scrollTop=Math.max(0,focus.y*zoom-v.clientHeight/2)
  },[id,highlightId,layout.positions.length===0])
  function zoomBy(delta){setZoom(z=>Math.min(1.6,Math.max(.4,Math.round((z+delta)*10)/10)))}
  function startDrag(e){if(e.pointerType!=='mouse'||e.button!==0||e.target.closest('button'))return;const v=viewport.current;drag.current={x:e.clientX,y:e.clientY,left:v.scrollLeft,top:v.scrollTop,id:e.pointerId};v.setPointerCapture(e.pointerId)}
  function moveDrag(e){const d=drag.current;if(!d||e.pointerId!==d.id)return;const dx=e.clientX-d.x,dy=e.clientY-d.y;viewport.current.scrollLeft=d.left-dx;viewport.current.scrollTop=d.top-dy}
  function endDrag(e){if(drag.current?.id===e.pointerId)drag.current=null}
  function select(n){if(blocked)return;setSelected(n.character_id);setMenu(true)}
  function action(fn){setMenu(false);fn?.(node)}
  return <section className="space-y-2 rounded-xl border border-[#E5E1EA] bg-white p-2 text-[#171923]">
    {mode==='reader'&&graph.structure&&<h2 className="break-words px-1 text-lg font-semibold">{graph.structure.name}</h2>}
    <form className="flex gap-2" onSubmit={e=>{e.preventDefault();if(query.trim()&&!blocked){setMenu(false);void search(query.trim())}}}><input aria-label={t.search} placeholder={t.search} value={query} onChange={e=>setQuery(crTrimTo(e.target.value,100))} className="min-w-0 flex-1 rounded-lg border border-[#E5E1EA] px-2 py-2 text-sm"/><button type="submit" disabled={blocked||!query.trim()} aria-label={t.search} className={control}><Search size={17}/></button></form>
    <div className="flex flex-wrap items-center gap-1"><button type="button" className={control} onClick={()=>zoomBy(-.2)} disabled={zoom<=.4} aria-label={t.zoomOut}><Minus size={17}/></button><span className="px-1 text-xs tabular-nums">{Math.round(zoom*100)}%</span><button type="button" className={control} onClick={()=>zoomBy(.2)} disabled={zoom>=1.6} aria-label={t.zoomIn}><Plus size={17}/></button><button type="button" className={control} onClick={()=>{setZoom(1);setQuery('');setSelected(null);setMenu(false);void reset()}} disabled={blocked}><Maximize2 size={15}/>{t.reset}</button><span className="ml-auto text-xs text-gray-500">{graph.items.length} / 120</span></div>
    <p className="px-1 text-xs text-gray-500">{t.hint}</p>
    {error&&<div role="alert" className="space-y-1 p-2 text-sm text-red-600"><p>{error}</p><button type="button" className="underline" onClick={onRefresh||reset}>{t.retry}</button></div>}
    {busy&&<p role="status" className="px-1 text-xs text-gray-500">{t.loading}</p>}
    {!error&&!busy&&!graph.items.length&&<p className="p-8 text-center text-sm text-gray-500">{t.empty}</p>}
    {graph.items.length>0&&<div ref={viewport} onPointerDown={startDrag} onPointerMove={moveDrag} onPointerUp={endDrag} onPointerCancel={endDrag} onLostPointerCapture={endDrag} className="relative h-[min(58dvh,520px)] min-h-[250px] overflow-auto rounded-lg border border-gray-100 bg-[#FCFBFD]" style={{touchAction:'pan-x pan-y'}}>
      <div style={{width:layout.width*zoom,height:layout.height*zoom}} className="relative shrink-0 overflow-hidden">
        <div style={{width:layout.width,height:layout.height,transform:`scale(${zoom})`,transformOrigin:'top left'}} className="absolute left-0 top-0">
          <svg width={layout.width} height={layout.height} className="pointer-events-none absolute left-0 top-0" aria-hidden="true">
            {paths.map(e=><g key={e.id}><path d={e.d} fill="none" stroke={e.source_id===active||e.target_id===active?'#7945E7':'#B6B0C0'} strokeWidth="1.5" strokeLinejoin="round"/><text x={e.x} y={e.y} textAnchor="middle" fontSize="11" fill="#61566E" stroke="#FCFBFD" strokeWidth="3" paintOrder="stroke">{Array.from(e.label).length>22?Array.from(e.label).slice(0,22).join('')+'…':e.label}</text></g>)}
          </svg>
          {layout.positions.map(({node:n,x,y})=><button key={n.character_id} type="button" aria-label={n.display_name} aria-pressed={active===n.character_id} onClick={()=>select(n)} disabled={blocked} style={{left:x-73,top:y-32,width:146}} className="absolute flex flex-col items-center gap-1 text-center disabled:opacity-70"><span className={`flex h-16 w-16 items-center justify-center overflow-hidden rounded-full border-2 bg-[#F2EFF6] ${active===n.character_id?'border-[#7945E7]':'border-white'}`}>{n.profile_media?<PrivateCharacterImage media={n.profile_media} loading="lazy" alt="" className="h-full w-full object-cover"/>:<UserRound size={27} className="text-gray-400"/>}</span><span className="line-clamp-2 max-w-full break-words rounded bg-[#FCFBFD] px-1 text-xs font-medium" title={n.display_name}>{n.display_name}</span></button>)}
        </div>
      </div>
    </div>}
    {dense&&<p className="text-xs text-gray-500">{t.dense}</p>}
    {graph.has_more&&<button type="button" className={`${control} w-full`} disabled={blocked} onClick={()=>void next()}>{windowInfo.anchor_id||windowInfo.search?t.next:t.more}<ChevronRight size={16}/></button>}
    {menu&&node&&<div role="dialog" aria-modal="true" aria-label={node.display_name} className="fixed inset-0 z-[205] flex items-center justify-center bg-black/40 p-4"><div className="w-full max-w-xs space-y-2 rounded-2xl bg-white p-4 shadow-lg"><header className="flex items-center gap-2"><h3 className="min-w-0 flex-1 break-words font-semibold">{node.display_name}</h3><button type="button" onClick={()=>setMenu(false)} aria-label={t.close}><X size={20}/></button></header>
      {mode==='owner'&&<>{node.available&&onAdd&&<><button type="button" disabled={blocked} className={`${control} w-full`} onClick={()=>action(n=>onAdd(n,'same'))}><ArrowRight size={16}/>{t.same}</button><button type="button" disabled={blocked} className={`${control} w-full`} onClick={()=>action(n=>onAdd(n,'below'))}><ArrowDown size={16}/>{t.below}</button></>}{onEdit&&<button type="button" disabled={blocked} className={`${control} w-full`} onClick={()=>action(onEdit)}><Pencil size={16}/>{t.edit}</button>}{node.available&&onConnect&&<button type="button" disabled={blocked} className={`${control} w-full`} onClick={()=>action(onConnect)}>{t.connect}</button>}{node.available&&onMove&&<button type="button" disabled={blocked} className={`${control} w-full`} onClick={()=>action(onMove)}>{t.move}</button>}</>}
      {mode==='reader'&&onOpen&&<button type="button" className={`${control} w-full`} disabled={blocked} onClick={()=>action(onOpen)}>{t.open}</button>}
      <button type="button" disabled={blocked} className={`${control} w-full`} onClick={()=>action(n=>void expand(n.character_id))}>{t.expand}<ChevronRight size={16}/></button>
    </div></div>}
  </section>
}
