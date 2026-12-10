import { useCallback, useEffect, useRef, useState } from 'react'
import { fetchOwnerGraph, fetchReaderGraph } from '../../../../services/characterRelationships.service'
import { isActiveReaderSession } from '../../../../utils/readerActiveAccount'
import { crId } from '../../../../utils/characterRelationshipRules'
import { emptyGraph, GRAPH_LIMIT, mergeGraph } from '../../../../utils/characterRelationshipGraph'

// One in-flight graph request, with bounded windows and revision-aware invalidation.
export default function useRelationshipGraph({ id, mode, token, revision, highlightId }) {
  const focus = mode==='reader' && crId(highlightId) ? highlightId : null
  const [graph,setGraph]=useState(emptyGraph), [busy,setBusy]=useState(true), [error,setError]=useState(''), [windowInfo,setWindowInfo]=useState({page:1})
  const current=useRef(emptyGraph()), request=useRef(null), info=useRef({page:1}), alive=useRef(false)
  const load=useCallback(async ({page=1,anchor_id=null,search='',replace=false}={})=>{
    request.current?.abort();const controller=new AbortController();request.current=controller
    const previous=current.current
    const nextCount=search?10:anchor_id||page!==1?20:30
    const reset=replace||previous.items.length+nextCount>GRAPH_LIMIT
    const known=reset?(anchor_id&&previous.items.some(n=>n.character_id===anchor_id)?[anchor_id]:[]):previous.items.map(n=>n.character_id)
    const publish=g=>{current.current=g;setGraph(g)}
    setBusy(true);setError('')
    if(reset)publish(emptyGraph())
    const call=mode==='reader'?fetchReaderGraph:fetchOwnerGraph
    try{
      let result=await call(id,{page,anchor_id,search,known_ids:known},{token,signal:controller.signal})
      if(controller.signal.aborted||!alive.current||!isActiveReaderSession(token))return
      if(mode==='owner'&&revision!=null&&result.structure.revision!==revision)throw new Error('Structure changed. Refresh the editor before continuing.')
      let merged=mergeGraph(previous,result,{replace:reset,reader:mode==='reader',anchor:anchor_id})
      if(merged.changed){
        publish(emptyGraph());page=1;anchor_id=focus;search=''
        result=await call(id,{page:1,anchor_id,known_ids:[]},{token,signal:controller.signal})
        if(controller.signal.aborted||!alive.current||!isActiveReaderSession(token))return
        merged=mergeGraph(emptyGraph(),result,{replace:true,reader:mode==='reader'})
      }
      publish(merged.graph);info.current={page,anchor_id,search};setWindowInfo(info.current)
    }catch(e){if(!controller.signal.aborted&&alive.current){publish(emptyGraph());setError(e.message||'Graph unavailable.')}}
    finally{if(request.current===controller&&alive.current&&!controller.signal.aborted)setBusy(false)}
  },[id,mode,token,revision,focus])
  useEffect(()=>{alive.current=true;void load({anchor_id:focus,replace:true});return()=>{alive.current=false;request.current?.abort()}},[load,focus])
  // Reader maps may become private while open. Recheck on return to the tab;
  // no durable cache. Existing signed URLs still have their normal short TTL.
  useEffect(()=>{if(mode!=='reader')return;const refresh=()=>{if(document.visibilityState==='visible')void load({anchor_id:focus,replace:true});else {request.current?.abort();current.current=emptyGraph();setGraph(current.current)}};document.addEventListener('visibilitychange',refresh);return()=>document.removeEventListener('visibilitychange',refresh)},[mode,load,focus])
  return {graph,busy,error,windowInfo,reset:()=>load({replace:true}), focusOrigin:()=>focus?load({anchor_id:focus,replace:true}):Promise.resolve(), search:value=>load({search:value,replace:true}), expand:id=>load({anchor_id:id}), next:()=>load({...info.current,page:info.current.page+1})}
}
