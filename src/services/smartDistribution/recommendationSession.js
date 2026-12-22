import { allocateSections } from './allocation.js';
import { readProfile } from './profileStore.js';
import { loadSeen } from './seenList.js';
import { fetchDistributionPool } from './distributionApi.js';
const sessions = new Map();
const TTL = 120000;
export async function getRecommendationSession({scope, storyType='', sections, states={}, audience, version='1', now=Date.now()}) {
 if (!scope || !Array.isArray(sections)) throw new Error('DISTRIBUTION_SCOPE_REQUIRED');
 const key=JSON.stringify([scope,storyType,version,audience,sections.map(s=>[s.key,s.limit])]);
 const old=sessions.get(key);
 if(old?.pending) return old.pending;
 if(old?.result && now-old.at<TTL) return old.result;
 if(!old && sessions.size>=8){const k=[...sessions.keys()].find(k=>!sessions.get(k).pending);if(k===undefined)throw new Error('DISTRIBUTION_BUSY');sessions.delete(k);}
 const entry={};sessions.set(key,entry);
 entry.pending=fetchDistributionPool({storyType,limit:100}).then(pool=>{
 const result=allocateSections({pool,sections,profile:readProfile(scope,now),seen:loadSeen(scope,now),states,audience,now});
 entry.result=result;entry.at=Date.now();return result;
 }).catch(error=>{if(sessions.get(key)===entry)sessions.delete(key);throw error;}).finally(()=>{entry.pending=null;});
 return entry.pending;
}
export function clearRecommendationSessions(){sessions.clear();}
export function filterSessionStories(rows,blockedIds=[]){const blocked=new Set(Array.from(blockedIds,String));return (rows||[]).filter(s=>!blocked.has(String(s.id??s.story_id)));}
