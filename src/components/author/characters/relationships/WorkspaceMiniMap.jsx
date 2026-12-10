import { useEffect, useRef, useState } from 'react'
import { getDisplayLanguageId, useDisplayTranslation } from '../../../../utils/displayLanguage'
import { navigatorWorld, navigatorPosition, radarSide, radarPointer, RADAR_CURSOR } from './relationshipViewport.mjs'

// Adaptive square map, fixed 26 × 26 cursor (CSS pixels). The cursor indicates
// the camera center, NOT the changing area visible at the current zoom.
const CURSOR=RADAR_CURSOR, HALF=CURSOR/2
const copy={en:'Navigate graph',km:'ផ្លាស់ទីក្រាប',kh:'ផ្លាស់ទីក្រាប',zh:'导航关系图',ja:'関係図の移動',ko:'관계도 이동'}
export default function WorkspaceMiniMap({ layout, view, viewport, highlightId, onNavigate }) {
  useDisplayTranslation()
  const label=copy[getDisplayLanguageId()]||copy.en
  const [size,setSize]=useState({width:0,height:0}),[visible,setVisible]=useState(false),[dragging,setDragging]=useState(false),[focused,setFocused]=useState(false)
  const previous=useRef(null),timer=useRef(null),pointer=useRef(null),mapRef=useRef(null)
  function reveal(){setVisible(true);clearTimeout(timer.current);timer.current=setTimeout(()=>setVisible(false),2000)}
  useEffect(()=>()=>clearTimeout(timer.current),[])
  useEffect(()=>{
    const el=viewport.current
    if(!el)return
    const measure=()=>setSize({width:el.clientWidth,height:el.clientHeight})
    measure()
    const observer=typeof ResizeObserver==='function'?new ResizeObserver(measure):null
    observer?.observe(el)
    window.addEventListener('resize',measure)
    return()=>{observer?.disconnect();window.removeEventListener('resize',measure)}
  },[viewport])
  useEffect(()=>{
    const old=previous.current
    previous.current={scale:view.scale,x:view.x,y:view.y}
    if(!old||(old.scale===view.scale&&old.x===view.x&&old.y===view.y))return
    reveal()
  },[view.scale,view.x,view.y])
  const world=navigatorWorld(layout.width,layout.height)
  const point=navigatorPosition(view,size.width,size.height,world)
  const SIDE=radarSide(layout,size.width,size.height)
  if(!point||!SIDE)return null
  const TRAVEL=SIDE-CURSOR
  const showing=visible||dragging||focused
  const x=point.x*TRAVEL,y=point.y*TRAVEL
  const mapScale=TRAVEL/world.size
  function go(e){
    const p=radarPointer(e.clientX,e.clientY,mapRef.current?.getBoundingClientRect(),SIDE)
    if(!p)return
    onNavigate?.(p.x,p.y)
    reveal()
  }
  function down(e){
    e.stopPropagation();if(!onNavigate||pointer.current!==null||e.button!==0)return
    pointer.current=e.pointerId;setDragging(true);setFocused(false)
    try{e.currentTarget.setPointerCapture(e.pointerId)}catch{}
    go(e)
  }
  function move(e){e.stopPropagation();if(pointer.current===e.pointerId)go(e)}
  function end(e){e.stopPropagation();if(pointer.current!==e.pointerId)return;pointer.current=null;setDragging(false);reveal()}
  function key(e){
    const d={ArrowLeft:[-.08,0],ArrowRight:[.08,0],ArrowUp:[0,-.08],ArrowDown:[0,.08],Home:[.5-point.x,.5-point.y]}[e.key]
    if(!d||!onNavigate)return
    e.preventDefault();e.stopPropagation();onNavigate(point.x+d[0],point.y+d[1]);reveal()
  }
  return <aside className={`absolute bottom-3 right-3 z-20 rounded-lg border border-gray-300 bg-white/95 p-1.5 shadow-sm transition-opacity duration-300 motion-reduce:transition-none ${showing?'opacity-100':'pointer-events-none opacity-0'}`} style={{width:SIDE+14}} onClick={e=>e.stopPropagation()}>
    <div ref={mapRef} role="group" aria-label={label} tabIndex={onNavigate?0:undefined} onFocus={e=>{setFocused(e.currentTarget.matches(':focus-visible'));reveal()}} onBlur={()=>{setFocused(false);reveal()}} onKeyDown={key} onPointerDown={down} onPointerMove={move} onPointerUp={end} onPointerCancel={end} onLostPointerCapture={end} className="relative cursor-crosshair overflow-hidden rounded-[3px] bg-white ring-1 ring-inset ring-gray-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-yellow-500" style={{width:SIDE,height:SIDE,touchAction:'none'}}>
      <svg viewBox={`0 0 ${SIDE} ${SIDE}`} className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden="true">
        <g transform={`translate(${HALF-world.left*mapScale} ${HALF-world.top*mapScale}) scale(${mapScale})`}>
          {layout.paths.slice(0,300).map(e=><path key={e.id} d={e.d} fill="none" stroke="#B8B8BE" strokeWidth=".7" vectorEffect="non-scaling-stroke"/>)}
          {layout.positions.map(({node,x,y})=><circle key={node.character_id} cx={x} cy={y} r={(node.character_id===highlightId?2.5:1.7)/mapScale} fill={node.character_id===highlightId?'#F6B800':'#909099'}/>)}
        </g>
        <rect x={x} y={y} width={CURSOR} height={CURSOR} fill="#F6B800" fillOpacity=".14" stroke="#C69300" strokeWidth="1.3"/>
      </svg>
    </div>
    <div className="text-center text-[10px] tabular-nums text-gray-600">{Math.round(view.scale*100)}%</div>
  </aside>
}
