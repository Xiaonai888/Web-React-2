import { useLayoutEffect, useRef, useState } from 'react'

// Same visual language as ChatStoryEditorPage's ToolbarIcon and MessageToolbarAction.
// This toolbar lives outside the scaled graph canvas, inside the visible viewport.
function ToolbarIcon({name}) {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" className="h-[19px] w-[19px] shrink-0" aria-hidden="true">
    {name==='addLeft'?<><path d="M14 5v8m-4-4h8M10 19H3m3-3-3 3 3 3"/></>:name==='addRight'?<><path d="M10 5v8m-4-4h8M14 19h7m-3-3 3 3-3 3"/></>:name==='same'?<><path d="M3 6h10M3 12h8M3 18h6M13 12h8m-3.5-3.5L21 12l-3.5 3.5"/></>:
      name==='below'?<><path d="M4 6h6"/><path d="M4 12h8"/><path d="M4 18h11"/><path d="M19 6v11"/><path d="m15.5 13.5 3.5 3.5 3.5-3.5"/></>:
      name==='modify'?<><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4Z"/></>:
      name==='connect'?<><circle cx="9" cy="7" r="3"/><path d="M3.5 20v-1.5a5.5 5.5 0 0 1 11 0V20"/><path d="M18 8v6"/><path d="M15 11h6"/></>:
      name==='left'?<><path d="m12 5-7 7 7 7M19 5l-7 7 7 7"/></>:
      name==='right'?<><path d="m5 5 7 7-7 7m7-14 7 7-7 7"/></>:
      name==='up'?<><path d="m5 12 7-7 7 7m-14 7 7-7 7 7"/></>:
      name==='down'?<><path d="m5 5 7 7 7-7M5 12l7 7 7-7"/></>:
      name==='move'?<><path d="M12 3v18M3 12h18M9 6l3-3 3 3M9 18l3 3 3-3M6 9l-3 3 3 3M18 9l3 3-3 3"/></>:
      <><path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="m19 6-1 14H6L5 6"/><path d="M10 11v5"/><path d="M14 11v5"/></>}
  </svg>
}
const copy={
  en:['Add Left','Add Right','Add Below','Modify','Connect','Left','Right','Up','Down','Move','Delete'],
  km:['បន្ថែមឆ្វេង','បន្ថែមស្តាំ','បន្ថែមក្រោម','កែ','ភ្ជាប់','ឆ្វេង','ស្តាំ','លើ','ចុះ','ផ្លាស់ទី','លុប'],
  zh:['左侧添加','右侧添加','下方添加','修改','连接','左','右','上','下','移动','删除'],
  ja:['左に追加','右に追加','下に追加','編集','接続','左','右','上へ','下へ','移動','削除'],
  ko:['왼쪽 추가','오른쪽 추가','아래 추가','수정','연결','왼쪽','오른쪽','위','아래로','이동','삭제'],
}
// All coordinates are CSS pixels relative to the viewport, not graph coordinates.
export function toolbarPosition(bounds,anchor,width,height){
  const margin=8,gap=8
  const clamp=(x,min,max)=>Math.max(min,Math.min(Math.max(min,max),x))
  const centered=anchor.left+(anchor.width-width)/2
  const below=anchor.bottom+gap,above=anchor.top-gap-height
  return {left:clamp(centered,margin,bounds.width-width-margin),top:clamp(below+height<=bounds.height-margin?below:above>=margin?above:below,margin,bounds.height-height-margin)}
}
export default function RelationshipNodeToolbar({viewport,node,language,onAddLeft,onAddRight,onBelow,onModify,onConnect,onLeft,onRight,onUp,onDown,onMove,onDelete}){
  const toolbar=useRef(null),drag=useRef(null),dragged=useRef(false),[position,setPosition]=useState(null)
  const actions=[onAddLeft,onAddRight,onBelow,onModify,onConnect,onLeft,onRight,onUp,onDown,onMove,onDelete]
  const keys=['addLeft','addRight','below','modify','connect','left','right','up','down','move','delete']
  const labels=copy[language==='kh'?'km':language]||copy.en
  const count=actions.filter(Boolean).length
  const columns=count>7?2:count
  useLayoutEffect(()=>{
    const area=viewport.current,bar=toolbar.current
    if(!area||!bar||!node?.character_id||!count)return
    const anchor=area.querySelector(`[data-cr-node="${node.character_id}"]`)
    if(!anchor)return
    function update(){
      const a=area.getBoundingClientRect(),b=anchor.getBoundingClientRect()
      const width=Math.min(columns*48+(columns-1)*3+16,Math.max(0,area.clientWidth-16))
      if(width<=0||area.clientHeight<=0||b.right<a.left||b.left>a.right||b.bottom<a.top||b.top>a.bottom){setPosition(null);return}
      // Measure after assigning the responsive width, so wrapped labels are included.
      bar.style.width=`${width}px`
      bar.style.maxHeight=`${Math.max(1,area.clientHeight-16)}px`
      const next=toolbarPosition({width:area.clientWidth,height:area.clientHeight},{left:b.left-a.left,top:b.top-a.top,bottom:b.bottom-a.top,width:b.width},width,bar.offsetHeight)
      setPosition({...next,width})
    }
    update()
    const observer=typeof ResizeObserver==='function'?new ResizeObserver(update):null
    observer?.observe(area);observer?.observe(anchor);observer?.observe(bar)
    window.addEventListener('resize',update)
    return()=>{observer?.disconnect();window.removeEventListener('resize',update)}
  },[viewport,node?.character_id,count,columns,language])
  // Very short viewports (landscape) can scroll a tall two-column menu without
  // changing its button sizes or handing the gesture to the graph canvas.
  function startScroll(e){e.stopPropagation();dragged.current=false;drag.current={id:e.pointerId,y:e.clientY,start:e.clientY}}
  function moveScroll(e){e.stopPropagation();const d=drag.current,bar=toolbar.current;if(!d||d.id!==e.pointerId||!bar||bar.scrollHeight<=bar.clientHeight)return;if(!dragged.current&&Math.abs(e.clientY-d.start)<5)return;if(!dragged.current){dragged.current=true;try{bar.setPointerCapture(e.pointerId)}catch{}}bar.scrollTop+=d.y-e.clientY;d.y=e.clientY}
  function endScroll(e){e.stopPropagation();drag.current=null}
  useLayoutEffect(()=>{const bar=toolbar.current;if(!bar)return;const wheel=e=>{e.stopPropagation();e.preventDefault();bar.scrollTop+=e.deltaY};bar.addEventListener('wheel',wheel,{passive:false});return()=>bar.removeEventListener('wheel',wheel)},[count])
  if(!count)return null
  return <div ref={toolbar} data-cr-toolbar="true" role="group" aria-label={node.display_name} className="absolute z-30 grid min-h-[64px] max-w-[calc(100%-16px)] items-stretch gap-[3px] rounded-[8px] bg-[#303033] px-2 py-1.5 shadow-sm overflow-y-auto overscroll-contain" style={{gridTemplateColumns:`repeat(${columns},minmax(0,1fr))`,left:position?.left??8,top:position?.top??8,width:position?.width,visibility:position?'visible':'hidden'}} onPointerDown={startScroll} onPointerMove={moveScroll} onPointerUp={endScroll} onPointerCancel={endScroll} onLostPointerCapture={endScroll} onClickCapture={e=>{if(dragged.current){e.preventDefault();e.stopPropagation();dragged.current=false}}} onClick={e=>e.stopPropagation()}>
    {actions.map((action,i)=>action&&<button key={keys[i]} type="button" title={labels[i]} aria-label={labels[i]} onClick={action} className="flex min-h-[48px] min-w-0 flex-col items-center justify-center gap-1 rounded-[6px] px-0 py-1.5 text-white active:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white"><ToolbarIcon name={keys[i]}/><span className="max-w-full break-words text-center text-[8px] font-normal leading-tight">{labels[i]}</span></button>)}
  </div>
}
