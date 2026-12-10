import {applyPositionOperation,comparePosition,validLayoutOrder} from '../../../../utils/characterPositionRules.mjs'
import {id,integer,normalizeOperation,draftError} from './workspaceDraftModel.mjs'
const fail=code=>{throw draftError(code)}
const pair=(a,b)=>a<b?`${a}:${b}`:`${b}:${a}`
// Replay only against a COMPLETE metadata snapshot of one revision. Never replay
// branch operations against a partial 30-node rendering window.
// No signed media URLs are persisted or required. UI hydrates visible avatars separately.
export function replayWorkspaceGraph(base,operations,{availableIds=[]}={}){
  if(!base||base.complete!==true||!Array.isArray(base.items)||!Array.isArray(base.connections))fail('CR_BASE_INCOMPLETE')
  const limit=integer(base.limit,100,10000);if(base.items.length>limit||base.connections.length>30000)fail('CR_BASE_INCOMPLETE')
  const nodes=new Map(),edges=new Map(),incident=new Map(),outgoing=new Map(),available=new Set(availableIds.map(x=>id(x)))
  function putNode(n){nodes.set(n.character_id,n);incident.set(n.character_id,new Set());outgoing.set(n.character_id,new Set())}
  for(const raw of base.items){const character_id=id(raw.character_id);if(nodes.has(character_id)||typeof raw.display_name!=='string'||typeof raw.available!=='boolean'||!validLayoutOrder(raw.layout_order))fail('CR_BASE_INCOMPLETE');putNode({character_id,display_name:raw.display_name,level:integer(raw.level,0,9999),layout_order:raw.layout_order??null,available:raw.available});if(raw.available)available.add(character_id);else available.delete(character_id)}
  function putEdge(e){const k=pair(e.source_id,e.target_id);if(edges.has(k))fail('CR_DUPLICATE_CONNECTION');edges.set(k,e);incident.get(e.source_id).add(k);incident.get(e.target_id).add(k);outgoing.get(e.source_id).add(k)}
  function dropEdge(k){const e=edges.get(k);if(!e)fail('CR_NOT_FOUND');edges.delete(k);incident.get(e.source_id).delete(k);incident.get(e.target_id).delete(k);outgoing.get(e.source_id).delete(k)}
  function node(x){const n=nodes.get(x);if(!n)fail('CR_NOT_FOUND');return n}
  function assertLevel(e){if(node(e.target_id).level-node(e.source_id).level!==(e.position==='below'?1:0))fail('CR_LAYOUT_CONFLICT')}
  for(const raw of base.connections){const a=id(raw.source_id),c=id(raw.target_id);if(a===c||!['same','below'].includes(raw.position)||typeof raw.label!=='string')fail('CR_BASE_INCOMPLETE');node(a);node(c);const e={id:raw.id||pair(a,c),source_id:a,target_id:c,position:raw.position,label:raw.label};assertLevel(e);putEdge(e)}
  function requireAvailable(x){if(!available.has(x))fail('CR_CHARACTER_UNAVAILABLE')}
  function connect(a,c,position,label){if(incident.get(a).size>=100||incident.get(c).size>=100||edges.size>=30000)fail('CR_CONNECTION_LIMIT');const e={id:`local:${a}:${c}`,source_id:a,target_id:c,position,label};assertLevel(e);putEdge(e)}
  function exactEdge(a,c){const k=pair(a,c),e=edges.get(k);if(!e||e.source_id!==a||e.target_id!==c)fail('CR_NOT_FOUND');return k}
  for(const raw of operations){const o=normalizeOperation(raw),c=o.character_id,a=o.anchor_id
    if(o.action==='swap_order'||o.action==='relocate'){
      const next=applyPositionOperation({complete:true,items:[...nodes.values()],connections:[...edges.values()]},o)
      for(const n of next.items)Object.assign(node(n.character_id),n)
      for(const e of next.connections)Object.assign(edges.get(pair(e.source_id,e.target_id)),e)
    }else if(o.action==='add'){
      requireAvailable(c);if(nodes.has(c))fail('CR_DUPLICATE_MEMBER');if(nodes.size>=limit)fail('CR_QUOTA_FULL');if(!nodes.size&&a)fail('CR_INVALID_CONNECTION');if(nodes.size&&!a)fail('CR_ANCHOR_REQUIRED');if(a)requireAvailable(a)
      const level=a?node(a).level+(o.position==='below'?1:0):0;if(level>9999)fail('CR_LEVEL_LIMIT');putNode({character_id:c,display_name:o.display_name,level,layout_order:null,available:true});if(a)connect(a,c,o.position,o.label)
    }else if(o.action==='edit'){node(c).display_name=o.display_name}
    else if(o.action==='remove'){node(c);for(const k of [...incident.get(c)])dropEdge(k);nodes.delete(c);incident.delete(c);outgoing.delete(c)}
    else if(o.action==='connect'){node(a);node(c);requireAvailable(a);requireAvailable(c);connect(a,c,o.position,o.label)}
    else if(o.action==='edit_connection'){edges.get(exactEdge(a,c)).label=o.label}
    else if(o.action==='disconnect'){dropEdge(exactEdge(a,c))}
    else if(o.action==='move'){
      node(a);node(c);requireAvailable(a);requireAvailable(c)
      if(o.replace_source_id)dropEdge(exactEdge(o.replace_source_id,c))
      const branch=new Set([c]),queue=[c];if(o.include_branch)for(let i=0;i<queue.length;i++)for(const k of outgoing.get(queue[i])){const target=edges.get(k).target_id;if(!branch.has(target)){branch.add(target);queue.push(target)}}
      if(branch.has(a))fail('CR_LAYOUT_CONFLICT');const delta=node(a).level+(o.position==='below'?1:0)-node(c).level
      for(const x of branch){const next=node(x).level+delta;if(next<0||next>9999)fail('CR_LEVEL_LIMIT');node(x).level=next}
      for(const e of edges.values())assertLevel(e);connect(a,c,o.position,o.label)
    }
  }
  return {complete:true,revision:base.revision,limit,used:nodes.size,items:[...nodes.values()].sort(comparePosition),connections:[...edges.values()]}
}
