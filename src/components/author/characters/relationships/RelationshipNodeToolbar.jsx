import { useLayoutEffect, useRef, useState } from 'react'

// Same visual language as ChatStoryEditorPage's ToolbarIcon and MessageToolbarAction.
// This toolbar lives outside the scaled graph canvas, inside the visible viewport.
function ToolbarIcon({name}) {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" className="h-[19px] w-[19px] shrink-0" aria-hidden="true">
    {name==='same'?<><path d="M3 6h10M3 12h8M3 18h6M13 12h8m-3.5-3.5L21 12l-3.5 3.5"/></>:
      name==='below'?<><path d="M4 6h6"/><path d="M4 12h8"/><path d="M4 18h11"/><path d="M19 6v11"/><path d="m15.5 13.5 3.5 3.5 3.5-3.5"/></>:
      name==='modify'?<><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4Z"/></>:
      name==='connect'?<><circle cx="9" cy="7" r="3"/><path d="M3.5 20v-1.5a5.5 5.5 0 0 1 11 0V20"/><path d="M18 8v6"/><path d="M15 11h6"/></>:
      name==='move'?<><path d="M12 3v18M3 12h18M9 6l3-3 3 3M9 18l3 3 3-3M6 9l-3 3 3 3M18 9l3 3-3 3"/></>:
      <><path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="m19 6-1 14H6L5 6"/><path d="M10 11v5"/><path d="M14 11v5"/></>}
  </svg>
}
const copy={
  en:['Same','Below','Modify','Connect','Move','Delete'],
  km:['ស្មើ','ក្រោម','កែ','ភ្ជាប់','ផ្លាស់ទី','លុប'],
  zh:['同级','下方','修改','连接','移动','删除'],
  ja:['同列','下','編集','接続','移動','削除'],
  ko:['같은 층','아래','수정','연결','이동','삭제'],
}
// All coordinates are CSS pixels relative to the viewport, not graph coordinates.
export function toolbarPosition(bounds,anchor,width,height){
  const margin=8,gap=8
  const clamp=(x,min,max)=>Math.max(min,Math.min(Math.max(min,max),x))
  const centered=anchor.left+(anchor.width-width)/2
  const below=anchor.bottom+gap,above=anchor.top-gap-height
  return {left:clamp(centered,margin,bounds.width-width-margin),top:clamp(below+height<=bounds.height-margin?below:above>=margin?above:below,margin,bounds.height-height-margin)}
}
export default function RelationshipNodeToolbar({viewport,node,language,onSame,onBelow,onModify,onConnect,onMove,onDelete}){
  const toolbar=useRef(null),[position,setPosition]=useState(null)
  const actions=[onSame,onBelow,onModify,onConnect,onMove,onDelete]
  const keys=['same','below','modify','connect','move','delete']
  const labels=copy[language==='kh'?'km':language]||copy.en
  const count=actions.filter(Boolean).length
  useLayoutEffect(()=>{
    const area=viewport.current,bar=toolbar.current
    if(!area||!bar||!node?.character_id||!count)return
    const anchor=area.querySelector(`[data-cr-node="${node.character_id}"]`)
    if(!anchor)return
    function update(){
      const a=area.getBoundingClientRect(),b=anchor.getBoundingClientRect()
      const width=Math.min(count*48+(count-1)*3+16,Math.max(0,area.clientWidth-16))
      if(width<=0||area.clientHeight<=0||b.right<a.left||b.left>a.right||b.bottom<a.top||b.top>a.bottom){setPosition(null);return}
      // Measure after assigning the responsive width, so wrapped labels are included.
      bar.style.width=`${width}px`
      const next=toolbarPosition({width:area.clientWidth,height:area.clientHeight},{left:b.left-a.left,top:b.top-a.top,bottom:b.bottom-a.top,width:b.width},width,bar.offsetHeight)
      setPosition({...next,width})
    }
    update()
    const observer=typeof ResizeObserver==='function'?new ResizeObserver(update):null
    observer?.observe(area);observer?.observe(anchor);observer?.observe(bar)
    window.addEventListener('resize',update)
    return()=>{observer?.disconnect();window.removeEventListener('resize',update)}
  },[viewport,node?.character_id,count,language])
  if(!count)return null
  return <div ref={toolbar} data-cr-toolbar="true" role="group" aria-label={node.display_name} className="absolute z-30 grid min-h-[64px] max-w-[calc(100%-16px)] items-stretch gap-[3px] rounded-[8px] bg-[#303033] px-2 py-1.5 shadow-sm" style={{gridTemplateColumns:`repeat(${count},minmax(0,1fr))`,left:position?.left??8,top:position?.top??8,width:position?.width,visibility:position?'visible':'hidden'}} onPointerDown={e=>e.stopPropagation()} onPointerMove={e=>e.stopPropagation()} onPointerUp={e=>e.stopPropagation()} onClick={e=>e.stopPropagation()}>
    {actions.map((action,i)=>action&&<button key={keys[i]} type="button" title={labels[i]} aria-label={labels[i]} onClick={action} className="flex min-w-0 flex-col items-center justify-center gap-1 rounded-[6px] px-0 py-1.5 text-white active:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white"><ToolbarIcon name={keys[i]}/><span className="max-w-full break-words text-center text-[8px] font-normal leading-tight">{labels[i]}</span></button>)}
  </div>
}
