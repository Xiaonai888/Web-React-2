import {compareMemberOrder} from '../../../../utils/characterPositionRules.mjs'
import {normalizeOperation,draftError,MAX_OPERATIONS} from './workspaceDraftModel.mjs'
export const addDirections=['left','right','below']
const fail=(code,message)=>{throw draftError(code,message)}
export function addContext(graph){
  const rows=new Map(),degree=new Map(),below=new Set()
  for(const n of graph.items){if(!rows.has(n.level))rows.set(n.level,[]);rows.get(n.level).push(n);degree.set(n.character_id,0)}
  for(const r of rows.values())r.sort(compareMemberOrder)
  for(const e of graph.connections){degree.set(e.source_id,(degree.get(e.source_id)||0)+1);degree.set(e.target_id,(degree.get(e.target_id)||0)+1);if(e.position==='below')below.add(e.source_id)}
  return {rows,degree,below}
}
export function eligibleAnchor(graph,n,context){return n?.available===true&&graph.connections.length<30000&&(context.degree.get(n.character_id)||0)<100}
export function quickAddTargets(graph,positions){
  if(!graph?.complete||graph.used>=graph.limit)return []
  const c=addContext(graph),out=[]
  for(const p of positions){const n=p.node;if(!eligibleAnchor(graph,n,c))continue;const row=c.rows.get(n.level);if(!row?.length)continue
    if(row[0].character_id===n.character_id)out.push({node:n,direction:'left',x:p.x-100,y:p.y})
    if(row.at(-1).character_id===n.character_id)out.push({node:n,direction:'right',x:p.x+100,y:p.y})
    if(n.level<9999&&!c.below.has(n.character_id))out.push({node:n,direction:'below',x:p.x,y:p.y+100})
  }
  return out
}
export function planAddOperations(graph,body,remaining=MAX_OPERATIONS){
  if(!graph?.complete)fail('CR_BASE_INCOMPLETE')
  const {direction,...raw}=body
  const op=normalizeOperation({action:'add',...raw,...(raw.anchor_id?{position:direction==='below'?'below':'same'}:{})})
  if(graph.items.some(n=>n.character_id===op.character_id))fail('CR_DUPLICATE_MEMBER','Character is already in this structure.')
  if(graph.used>=graph.limit)fail('CR_QUOTA_FULL')
  const ops=[op]
  if(!op.anchor_id){if(graph.items.length)fail('CR_ANCHOR_REQUIRED');if(remaining<1)fail('CR_DRAFT_LIMIT','Save the structure before adding more characters.');return ops}
  if(!addDirections.includes(direction))fail('CR_INVALID_PAYLOAD')
  const anchor=graph.items.find(n=>n.character_id===op.anchor_id),c=addContext(graph)
  if(!eligibleAnchor(graph,anchor,c))fail('CR_CONNECTION_LIMIT','This member cannot accept another connection.')
  if(direction==='below'){if(anchor.level>=9999)fail('CR_LEVEL_LIMIT');if(remaining<1)fail('CR_DRAFT_LIMIT','Save the structure before adding more characters.');return ops}
  // SQL adds an unranked member; move it adjacent to the anchor using the existing
  // atomic publish sequence. Preserve all other members' relative order.
  const row=[...c.rows.get(anchor.level),{character_id:op.character_id,layout_order:null,available:true}].sort(compareMemberOrder)
  const desired=row.filter(n=>n.character_id!==op.character_id)
  const target=desired.findIndex(n=>n.character_id===op.anchor_id)+(direction==='right'?1:0)
  let index=row.findIndex(n=>n.character_id===op.character_id)
  while(index!==target){const next=index+Math.sign(target-index),neighbor=row[next]
    if(!neighbor.available)fail('CR_CHARACTER_UNAVAILABLE','Cannot move past an unavailable character. Remove that member first.')
    ops.push({action:'swap_order',character_id:op.character_id,anchor_id:neighbor.character_id})
    if(ops.length>remaining)fail('CR_DRAFT_LIMIT','This insertion exceeds the remaining draft operations. Save first, or choose a closer position.')
    ;[row[index],row[next]]=[row[next],row[index]];index=next
  }
  if(ops.length>remaining)fail('CR_DRAFT_LIMIT','Save the structure before adding more characters.')
  return ops
}
export function findMembers(graph,query){const q=String(query||'').trim().toLowerCase();return q?graph.items.filter(n=>n.display_name.toLowerCase().includes(q)):[]}
