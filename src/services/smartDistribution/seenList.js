import {CONFIG,DAY} from './config.js';
const key=id=>`shadow:distribution:seen:v1:${encodeURIComponent(String(id))}`;
export function pruneSeen(list={},now=Date.now()) {return Object.fromEntries(Object.entries(list).filter(([,v])=>Number.isFinite(v?.at)&&now-v.at<CONFIG.seenDays*DAY).sort((a,b)=>b[1].at-a[1].at).slice(0,CONFIG.seenLimit));}
export function loadSeen(scope,now=Date.now()){if(!scope)return {};try{return pruneSeen(JSON.parse(localStorage.getItem(key(scope))||'{}')||{},now)}catch{return {}}}
// Record only a visible impression; eventId must remain stable for the exposure.
export function markSeen(scope,id,eventId,now=Date.now()) {if(!scope||!id||!eventId)return {};const list=loadSeen(scope,now),old=list[id];if(old?.events?.includes(eventId))return list;const events=[...(old?.events??[]),eventId].slice(-3);list[id]={at:now,events};const next=pruneSeen(list,now);try{localStorage.setItem(key(scope),JSON.stringify(next))}catch{}return next;}
export function seenPenalty(list,id,now=Date.now()){const v=list?.[id];if(!v||now-v.at>=CONFIG.seenDays*DAY)return 0;return (v.events?.length??0)>=3?Infinity:(v.events?.length??0)*2;}
