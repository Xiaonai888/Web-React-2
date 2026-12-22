import {CONFIG,storyId} from './config.js';
import {affinity} from './readerMemory.js';
import {seenPenalty} from './seenList.js';
// Pool must already be filtered by existing publication, language and section eligibility rules.
// Pass the same reserved Set across sections in a single allocation cycle.
export function selectStories({pool=[],profile={},seen={},states={},reserved=new Set(),limit=10,now=Date.now(),audience=null}={}){
 const count=Math.max(0,Math.min(48,Math.floor(Number(limit)||0))),unique=new Map();
 for(const s of pool.slice(0,CONFIG.poolLimit)){const id=storyId(s);if(id&&!unique.has(id)&&!reserved.has(id))unique.set(id,s)}
 const candidates=[...unique].map(([id,s])=>{const state=states[id]??{},penalty=seenPenalty(seen,id,now);return {id,s,state,score:affinity(profile,s,now)+Math.max(0,Math.min(10,Number(state.performance)||0))-penalty}}).filter(x=>Number.isFinite(x.score)&&x.state.status!=='cooling'&&!(x.state.status==='retesting'&&audience&&x.state.previousAudience===audience)).sort((a,b)=>b.score-a.score||a.id.localeCompare(b.id));
 const result=[];const take=(predicate,n)=>{let added=0;for(const x of candidates){if(added>=n||result.length>=count)break;if(reserved.has(x.id)||!predicate(x))continue;reserved.add(x.id);result.push(x.s);added++}};
 take(x=>x.state.status==='retesting',Math.floor(count*.1));take(x=>!x.state.status||x.state.status==='testing',Math.ceil(count*.25));take(x=>['growing','stable'].includes(x.state.status),Math.floor(count*.15));take(()=>true,count);return result;
}
