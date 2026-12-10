import { useEffect, useRef, useState } from 'react'
import { viewportRegion } from './relationshipViewport.mjs'

// Read-only navigator. No pointer interception, network request or persisted media.
export default function WorkspaceMiniMap({ layout, view, viewport, highlightId }) {
  const [size,setSize]=useState({width:0,height:0}), [visible,setVisible]=useState(false)
  const previous=useRef(null)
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
    setVisible(true)
    const timeout=setTimeout(()=>setVisible(false),2000)
    return()=>clearTimeout(timeout)
  },[view.scale,view.x,view.y])
  const region=viewportRegion(view,size.width,size.height,layout.width,layout.height)
  if(!region||!layout.positions.length)return null
  const radius=Math.max(5,Math.max(layout.width,layout.height)/100)
  const offscreen=region.width===0||region.height===0
  return <aside aria-hidden="true" className={`pointer-events-none absolute bottom-3 right-3 z-20 w-[116px] rounded-lg border border-gray-300 bg-white/95 p-1.5 shadow-sm transition-opacity duration-300 motion-reduce:transition-none ${visible?'opacity-100':'opacity-0'}`}>
    <svg viewBox={`0 0 ${layout.width} ${layout.height}`} className="block h-[78px] w-full" preserveAspectRatio="xMidYMid meet">
      {layout.paths.slice(0,300).map(e=><path key={e.id} d={e.d} fill="none" stroke="#B8B8BE" strokeWidth="1" vectorEffect="non-scaling-stroke"/>)}
      {layout.positions.map(({node,x,y})=><circle key={node.character_id} cx={x} cy={y} r={node.character_id===highlightId?radius*1.45:radius} fill={node.character_id===highlightId?"#F6B800":"#909099"}/>)}
      {!offscreen&&<rect x={region.x} y={region.y} width={region.width} height={region.height} fill="#F6B800" fillOpacity=".14" stroke="#C69300" strokeWidth="1.5" vectorEffect="non-scaling-stroke"/>}
      {offscreen&&<circle cx={region.x} cy={region.y} r={radius*1.4} fill="#C69300" stroke="white" strokeWidth="1" vectorEffect="non-scaling-stroke"/>}
    </svg>
    <div className="text-center text-[10px] tabular-nums text-gray-600">{Math.round(view.scale*100)}%</div>
  </aside>
}
