import { useCallback, useEffect, useRef, useState } from 'react'
import { distance, midpoint, zoomAt, fitViewport, navigatorWorld, navigatorView, clampNavigatorView } from './relationshipViewport.mjs'

export default function useRelationshipViewport(layout, highlightId) {
  const viewport=useRef(null), current=useRef({scale:1,x:0,y:0}), pointers=useRef(new Map())
  const moved=useRef(false), suppressUntil=useRef(0), frame=useRef(0)
  const worldRef=useRef(null)
  worldRef.current=navigatorWorld(layout.width,layout.height)
  const [view,setView]=useState(current.current)
  const apply=useCallback(next=>{
    const v=viewport.current
    current.current=v?clampNavigatorView(next,v.clientWidth,v.clientHeight,worldRef.current):next
    if(!frame.current)frame.current=requestAnimationFrame(()=>{frame.current=0;setView(current.current)})
  },[])
  useEffect(()=>()=>{if(frame.current)cancelAnimationFrame(frame.current);frame.current=0},[])
  function point(e){const r=viewport.current.getBoundingClientRect();return {x:e.clientX-r.left,y:e.clientY-r.top}}
  function start(e){
    if(e.pointerType==='mouse'&&e.button!==0)return
    const p=pointers.current
    if(!p.size){moved.current=false;suppressUntil.current=0}
    if(p.size>=2)return
    const at=point(e);p.set(e.pointerId,{...at,start:at})
    if(p.size===2){moved.current=true;for(const id of p.keys())try{viewport.current.setPointerCapture(id)}catch{}}
  }
  function move(e){
    const p=pointers.current, old=p.get(e.pointerId);if(!old)return
    const at=point(e), before=[...p.values()];p.set(e.pointerId,{...at,start:old.start})
    if(p.size===2){
      const after=[...p.values()], d=distance(...before)
      if(d>2)apply(zoomAt(current.current,current.current.scale*distance(...after)/d,midpoint(...before),midpoint(...after)))
      moved.current=true;return
    }
    if(!moved.current&&distance(at,old.start)<5)return
    if(!moved.current){moved.current=true;try{viewport.current.setPointerCapture(e.pointerId)}catch{}}
    apply({...current.current,x:current.current.x+at.x-old.x,y:current.current.y+at.y-old.y})
  }
  function end(e){if(!pointers.current.delete(e.pointerId))return;if(moved.current)suppressUntil.current=Date.now()+350}
  function clickCapture(e){if(moved.current&&pointers.current.size||Date.now()<suppressUntil.current){e.preventDefault();e.stopPropagation()}}
  const center=useCallback((scale=1)=>{
    const v=viewport.current;if(!v)return
    const focus=layout.positions.find(p=>p.node.character_id===highlightId)
    apply({scale,x:v.clientWidth/2-(focus?.x??layout.width/2)*scale,y:focus?v.clientHeight/2-focus.y*scale:8})
  },[apply,layout,highlightId])
  const fit=()=>{const v=viewport.current;if(v)apply(fitViewport(v.clientWidth,v.clientHeight,layout.width,layout.height))}
  const zoomBy=factor=>{const v=viewport.current;if(v)apply(zoomAt(current.current,current.current.scale*factor,{x:v.clientWidth/2,y:v.clientHeight/2}))}
  const navigateTo=useCallback((x,y)=>{
    const v=viewport.current;if(!v)return
    const next=navigatorView(current.current,v.clientWidth,v.clientHeight,worldRef.current,x,y)
    if(next)apply(next)
  },[apply])
  // Non-passive wheel only inside the graph, not the surrounding page.
  useEffect(()=>{
    const v=viewport.current;if(!v)return
    const wheel=e=>{e.preventDefault();const c=current.current;if(e.ctrlKey||e.metaKey)apply(zoomAt(c,c.scale*Math.exp(-e.deltaY*.004),point(e)));else apply({...c,x:c.x-e.deltaX,y:c.y-e.deltaY})}
    v.addEventListener('wheel',wheel,{passive:false});return()=>v.removeEventListener('wheel',wheel)
  },[apply,layout.positions.length>0])
  return {viewport,view,center,fit,zoomBy,navigateTo,handlers:{onPointerDown:start,onPointerMove:move,onPointerUp:end,onPointerCancel:end,onLostPointerCapture:end,onClickCapture:clickCapture}}
}
