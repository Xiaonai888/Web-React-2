import test from 'node:test'
import assert from 'node:assert/strict'
import { emptyGraph, mergeGraph, layoutGraph, GRAPH_LIMIT } from '../src/utils/characterRelationshipGraph.js'
const id=n=>`00000000-0000-4000-8000-${String(n).padStart(12,'0')}`
const node=(n,level=0)=>({character_id:id(n),display_name:`Member ${n}`,level,available:true,profile_media:{url:'test'}})
const edge=(n,a,b,position='below')=>({id:id(n),source_id:id(a),target_id:id(b),position,label:'Relation'})
const response=(items,connections=[],retained_ids=[],revision=1)=>({structure:{id:id(900),name:'Map',revision},items,connections,retained_ids,has_more:false})
const init=(items,edges=[])=>mergeGraph(emptyGraph(),response(items,edges)).graph

test('same level uses the same y coordinate and below uses a greater y',()=>{
 const l=layoutGraph([node(1),node(2),node(3,1)],[edge(11,1,2,'same'),edge(12,1,3)])
 const a=new Map(l.positions.map(p=>[p.node.character_id,p]));assert.equal(a.get(id(1)).y,a.get(id(2)).y);assert.ok(a.get(id(3)).y>a.get(id(1)).y);assert.equal(l.paths.length,2)
})
test('two parents share one child node',()=>{
 const l=layoutGraph([node(1),node(2),node(3,1)],[edge(11,1,3),edge(12,2,3)]);assert.equal(l.positions.length,3);assert.equal(l.paths.length,2)
})
test('sparse levels do not allocate huge empty rows',()=>{
 const l=layoutGraph([node(1),node(2,9999)],[]);assert.ok(l.height<500)
})
test('merge retains authorized nodes and removes revoked nodes and edges',()=>{
 const g=init([node(1),node(2)],[edge(11,1,2,'same')]);const r=mergeGraph(g,response([node(3)],[edge(12,1,3,'same')],[id(1)])).graph;assert.deepEqual(r.items.map(n=>n.character_id),[id(1),id(3)]);assert.deepEqual(r.connections.map(e=>e.id),[id(12)])
})
test('revision change drops all old state',()=>{
 const g=init([node(1)]);const r=mergeGraph(g,response([node(2)],[],[id(1)],2));assert.equal(r.changed,true);assert.deepEqual(r.graph,emptyGraph())
})
test('replacement branch preserves only its still-authorized anchor',()=>{
 const g=init([node(1),node(2)]);const r=mergeGraph(g,response([node(3)],[],[id(1),id(2)]),{replace:true,anchor:id(1)}).graph;assert.deepEqual(r.items.map(n=>n.character_id),[id(1),id(3)])
})
test('replacement search cannot retain unrelated prior results',()=>{
 const g=init([node(1)]);const r=mergeGraph(g,response([node(2)],[],[id(1)]),{replace:true}).graph;assert.equal(r.items.length,1);assert.equal(r.items[0].character_id,id(2))
})
test('reader rejects an unavailable or unsigned node',()=>{
 for(const row of [{...node(1),available:false},{...node(1),profile_media:null}])assert.throws(()=>mergeGraph(emptyGraph(),response([row]),{reader:true}))
})
test('merge deduplicates nodes and edges',()=>{
 const g=init([node(1),node(2)],[edge(11,1,2,'same')]);const r=mergeGraph(g,response([node(2)], [edge(11,1,2,'same')],[id(1),id(2)])).graph;assert.equal(r.items.length,2);assert.equal(r.connections.length,1)
})
test('bounded graph rejects more than 120 nodes',()=>{
 const items=Array.from({length:GRAPH_LIMIT},(_,i)=>node(i+1));const g={...emptyGraph(),structure:response([]).structure,items};assert.throws(()=>mergeGraph(g,response([node(121)],[],items.map(n=>n.character_id))))
})
test('120 node layout is finite and non-overlapping',()=>{
 const l=layoutGraph(Array.from({length:120},(_,i)=>node(i+1,i%4)),[]);assert.equal(l.positions.length,120);assert.equal(new Set(l.positions.map(p=>`${p.x}:${p.y}`)).size,120);assert.ok(Number.isFinite(l.height)&&Number.isFinite(l.width))
})
test('edges with missing endpoint are ignored',()=>assert.equal(layoutGraph([node(1)],[edge(11,1,2)]).paths.length,0))
