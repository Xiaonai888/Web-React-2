// Bounded graph state: never persist grants or graph data to browser storage.
export const GRAPH_LIMIT = 120
export const emptyGraph = () => ({ structure: null, items: [], connections: [], has_more: false })
const validId = x => typeof x === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(x)
export function mergeGraph(previous, response, { replace = false, reader = false, anchor = null } = {}) {
  if (!validId(response?.structure?.id) || !Number.isSafeInteger(response.structure.revision) || !Array.isArray(response.items) || response.items.length > 30 || !Array.isArray(response.connections) || response.connections.length > 3000 || !Array.isArray(response.retained_ids) || response.retained_ids.length > GRAPH_LIMIT || typeof response.has_more !== 'boolean') throw new Error('Invalid graph response.')
  const changed = !!previous.structure && (previous.structure.id !== response.structure.id || previous.structure.revision !== response.structure.revision)
  // A changed revision invalidates even retained display names, media and old edges.
  if (changed && !replace) return { changed: true, graph: emptyGraph() }
  const retained = new Set(response.retained_ids)
  const nodes = new Map()
  if (!changed) for (const row of previous.items) {
    if (retained.has(row.character_id) && (!replace || row.character_id === anchor)) nodes.set(row.character_id, row)
  }
  for (const row of response.items) {
    if (!validId(row?.character_id) || !Number.isInteger(row.level) || row.level < 0 || row.level > 9999 || typeof row.display_name !== 'string' || (reader && (row.available !== true || !row.profile_media))) throw new Error('Invalid graph member.')
    nodes.set(row.character_id, row)
  }
  if (nodes.size > GRAPH_LIMIT) throw new Error('Graph window exceeded.')
  const edges = new Map()
  for (const edge of [...(!replace && !changed ? previous.connections : []), ...response.connections]) {
    if (validId(edge?.id) && nodes.has(edge.source_id) && nodes.has(edge.target_id) && edge.source_id !== edge.target_id && ['same','below'].includes(edge.position) && typeof edge.label === 'string') edges.set(edge.id, edge)
  }
  return { changed: false, graph: { structure: response.structure, items: [...nodes.values()], connections: [...edges.values()], has_more: response.has_more } }
}
const X = 190, Y = 156, PAD = 90
// Compact sparse levels. Stable ordering favors proximity to known parents and same-level neighbors.
export function layoutGraph(items, connections) {
  const levels = new Map(), lookup = new Map(items.map(n => [n.character_id,n]))
  for (const node of items) { if (!levels.has(node.level)) levels.set(node.level, []); levels.get(node.level).push(node) }
  const positions = new Map(), incoming = new Map(), peers = new Map()
  for (const e of connections) {
    if (!lookup.has(e.source_id) || !lookup.has(e.target_id)) continue
    if (e.position === 'below') { if (!incoming.has(e.target_id)) incoming.set(e.target_id, []); incoming.get(e.target_id).push(e.source_id) }
    else for (const [a,b] of [[e.source_id,e.target_id],[e.target_id,e.source_id]]) { if (!peers.has(a)) peers.set(a, []); peers.get(a).push(b) }
  }
  const rows = [...levels.entries()].sort((a,b)=>a[0]-b[0]), width = Math.max(360, Math.max(1,...rows.map(([,r])=>r.length))*X + PAD*2)
  rows.forEach(([level,row],i)=>{
    const parentX = n => { const xs=(incoming.get(n.character_id)||[]).map(id=>positions.get(id)?.x).filter(Number.isFinite); return xs.length?xs.reduce((a,b)=>a+b,0)/xs.length:Infinity }
    row.sort((a,b)=>(parentX(a)-parentX(b))||a.character_id.localeCompare(b.character_id))
    const remaining = new Map(row.map(n=>[n.character_id,n])), ordered=[]
    for (const n of row) { if(!remaining.delete(n.character_id))continue; ordered.push(n); for(const id of peers.get(n.character_id)||[]){if(remaining.has(id)){ordered.push(remaining.get(id));remaining.delete(id)}} }
    ordered.forEach((node,j)=>positions.set(node.character_id,{x:width/2+(j-(ordered.length-1)/2)*X,y:PAD+i*Y,level,node}))
  })
  const paths = connections.flatMap(edge=>{
    const a=positions.get(edge.source_id),b=positions.get(edge.target_id);if(!a||!b)return []
    if(a.y===b.y){const dir=b.x>a.x?1:-1;return [{...edge,d:`M ${a.x+dir*33} ${a.y} H ${b.x-dir*33}`,x:(a.x+b.x)/2,y:a.y-9}]}
    const start=a.y+35,end=b.y-35,mid=(start+end)/2
    return [{...edge,d:`M ${a.x} ${start} V ${mid} H ${b.x} V ${end}`,x:(a.x+b.x)/2,y:mid-8}]
  })
  return { positions:[...positions.values()], paths,width,height:Math.max(240,PAD*2+Math.max(0,rows.length-1)*Y+45) }
}
