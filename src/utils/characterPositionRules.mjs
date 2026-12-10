// Canonical ordering matches PostgreSQL: layout_order NULLS LAST, UUID ASC.
export const validLayoutOrder = v => v == null || (Number.isInteger(v) && v >= 1 && v <= 10000)
export const compareMemberOrder = (a,b) => (a.layout_order??Infinity)-(b.layout_order??Infinity) || (a.character_id<b.character_id?-1:a.character_id>b.character_id?1:0)
export const comparePosition = (a,b) => a.level-b.level || compareMemberOrder(a,b)
const fail = code => { throw Object.assign(new Error(code),{code}) }
const requireAvailable = n => { if(!n?.available) fail('CR_CHARACTER_UNAVAILABLE') }

// Use the complete graph, not the visible window. No mutation, network or wallet access.
export function positionContext(graph,characterId){
  if(graph?.complete!==true||!Array.isArray(graph.items)||!Array.isArray(graph.connections))fail('CR_BASE_INCOMPLETE')
  const byId=new Map(graph.items.map(n=>[n.character_id,n])),selected=byId.get(characterId)
  if(!selected)fail('CR_NOT_FOUND')
  const rows=new Map(),outgoing=new Map()
  for(const n of graph.items){if(!rows.has(n.level))rows.set(n.level,[]);rows.get(n.level).push(n)}
  for(const row of rows.values())row.sort(compareMemberOrder)
  for(const e of graph.connections){if(!byId.has(e.source_id)||!byId.has(e.target_id))fail('CR_BASE_INCOMPLETE');if(!outgoing.has(e.source_id))outgoing.set(e.source_id,[]);outgoing.get(e.source_id).push(e.target_id)}
  const branch=new Set([characterId]),queue=[characterId]
  for(let i=0;i<queue.length;i++)for(const child of outgoing.get(queue[i])||[]){if(!branch.has(child)){branch.add(child);queue.push(child)}}
  const row=rows.get(selected.level),index=row.findIndex(n=>n.character_id===characterId)
  const levels=[...rows.keys()].sort((a,b)=>a-b)
  const scopes={character:new Set([characterId]),branch,level:new Set(row.map(n=>n.character_id))}
  return {byId,selected,rows,levels,scopes,left:row[index-1]??null,right:row[index+1]??null}
}

function relocationScope(graph,context,scope){
  const ids=context.scopes[scope];if(!ids)fail('CR_INVALID_PAYLOAD')
  let min=-9999,max=9999,available=true
  for(const id of ids){const n=context.byId.get(id);available=available&&n.available===true;min=Math.max(min,-n.level);max=Math.min(max,9999-n.level)}
  const crossing=[]
  for(const e of graph.connections){const a=ids.has(e.source_id),b=ids.has(e.target_id);if(a===b)continue
    const gap=context.byId.get(e.target_id).level-context.byId.get(e.source_id).level
    // A crossing edge must still point to the same level or the next level.
    if(b){min=Math.max(min,-gap);max=Math.min(max,1-gap)}else{min=Math.max(min,gap-1);max=Math.min(max,gap)}
    crossing.push({edge:e,gap,sign:b?1:-1})
  }
  return {ids,min,max,available,crossing}
}
function targetPlan(context,prepared,target){
  const delta=target-context.selected.level
  if(!prepared.available||!context.rows.has(target)||!delta||delta<prepared.min||delta>prepared.max)return null
  const changedEdges=prepared.crossing.flatMap(({edge,gap,sign})=>{const position=gap+sign*delta===0?'same':'below';return position===edge.position?[]:[{...edge,previous_position:edge.position,position}]})
  return {target_level:target,delta,movedIds:[...prepared.ids],changedEdges}
}
export function planRelocation(graph,characterId,scope,target){
  const context=positionContext(graph,characterId),prepared=relocationScope(graph,context,scope)
  if(!prepared.available)fail('CR_CHARACTER_UNAVAILABLE')
  const plan=targetPlan(context,prepared,target);if(!plan)fail('CR_LAYOUT_CONFLICT');return plan
}
// UI contract: hide actions with no legal target. A direction requiring edge changes
// opens a confirmation; it must never silently convert an edge.
export function getPositionOptions(graph,characterId){
  const context=positionContext(graph,characterId),{selected,levels,scopes}=context
  const options=[]
  for(const scope of ['character','branch','level']){
    if(scope!=='character'&&scopes[scope].size===1)continue
    // Hide equivalent scopes, rather than show two buttons for the same set.
    if(options.some(o=>o.memberIds.length===scopes[scope].size&&o.memberIds.every(id=>scopes[scope].has(id))))continue
    const prepared=relocationScope(graph,context,scope)
    // A crossing edge limits the legal delta to at most two values. Avoid
    // scanning all edges for every destination in a large structure.
    const targets=prepared.available?levels.filter(l=>l!==selected.level&&l-selected.level>=prepared.min&&l-selected.level<=prepared.max).map(level=>({level,requiresConfirmation:prepared.crossing.length>0})):[]
    if(targets.length)options.push({scope,memberIds:[...prepared.ids],targets})
  }
  const direct=options.find(o=>o.scope==='character'),upLevel=levels.filter(l=>l<selected.level).at(-1),downLevel=levels.find(l=>l>selected.level)
  const direction=level=>direct?.targets.find(t=>t.level===level)??null
  const degree=new Map(graph.items.map(n=>[n.character_id,0])),neighbors=new Set()
  for(const e of graph.connections){degree.set(e.source_id,(degree.get(e.source_id)||0)+1);degree.set(e.target_id,(degree.get(e.target_id)||0)+1);if(e.source_id===characterId)neighbors.add(e.target_id);if(e.target_id===characterId)neighbors.add(e.source_id)}
  const canAttach=selected.available===true&&degree.get(characterId)<100&&graph.connections.length<30000
  return {left:selected.available&&context.left?.available?context.left.character_id:null,right:selected.available&&context.right?.available?context.right.character_id:null,
    up:direction(upLevel),down:direction(downLevel),scopes:options,canSame:canAttach,canBelow:canAttach&&selected.level<9999,
    canConnect:canAttach&&graph.items.some(n=>n.available&&n.character_id!==characterId&&!neighbors.has(n.character_id)&&degree.get(n.character_id)<100&&(n.level===selected.level||n.level===selected.level+1))}
}
export function applyPositionOperation(graph,op){
  const context=positionContext(graph,op.character_id),selected=context.selected
  requireAvailable(selected)
  if(op.action==='swap_order'){
    const neighbor=context.byId.get(op.anchor_id);if(!neighbor)fail('CR_NOT_FOUND');requireAvailable(neighbor)
    const row=[...context.rows.get(selected.level)],a=row.findIndex(n=>n.character_id===selected.character_id),b=row.findIndex(n=>n.character_id===neighbor.character_id)
    if(Math.abs(a-b)!==1||b<0)fail('CR_LAYOUT_CONFLICT')
    ;[row[a],row[b]]=[row[b],row[a]]
    const ranks=new Map(row.map((n,i)=>[n.character_id,i+1]))
    return {...graph,items:graph.items.map(n=>ranks.has(n.character_id)?{...n,layout_order:ranks.get(n.character_id)}:n).sort(comparePosition)}
  }
  if(op.action!=='relocate')fail('CR_INVALID_ACTION')
  const plan=planRelocation(graph,op.character_id,op.scope,op.target_level)
  if(plan.changedEdges.length&&!op.allow_edge_changes)fail('CR_LAYOUT_CONFLICT')
  const moved=new Set(plan.movedIds),destinations=new Map()
  // Mirror SQL 26: stationary members first, then incoming group in original order.
  for(const row of context.rows.values())for(const n of row){if(!moved.has(n.character_id))continue;const level=n.level+plan.delta;if(!destinations.has(level))destinations.set(level,[]);destinations.get(level).push(n)}
  const updates=new Map()
  for(const [level,incoming] of destinations){const row=[...(context.rows.get(level)||[]).filter(n=>!moved.has(n.character_id)),...incoming];row.forEach((n,i)=>updates.set(n.character_id,{level,layout_order:i+1}))}
  const changes=new Map(plan.changedEdges.map(e=>[`${e.source_id}:${e.target_id}`,e.position]))
  return {...graph,items:graph.items.map(n=>updates.has(n.character_id)?{...n,...updates.get(n.character_id)}:n).sort(comparePosition),connections:graph.connections.map(e=>changes.has(`${e.source_id}:${e.target_id}`)?{...e,position:changes.get(`${e.source_id}:${e.target_id}`)}:e)}
}
