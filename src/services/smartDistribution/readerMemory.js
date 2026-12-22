import {CONFIG,DAY,features} from './config.js';
export function decayInterest(profile={},now=Date.now()) {
 return Object.fromEntries(Object.entries(profile).filter(([,v])=>Number.isFinite(v?.score)&&Number.isFinite(v?.at)&&now-v.at<CONFIG.interestDays*DAY).map(([k,v])=>[k,{score:v.score*Math.pow(0.5,Math.max(0,now-(v.decayedAt??v.at))/(30*DAY)),at:v.at,decayedAt:now}]).sort((a,b)=>b[1].score-a[1].score).slice(0,CONFIG.interestLimit));
}
// Call only for an already deduplicated qualified reading event.
export function recordInterest(profile,story,now=Date.now()) {
 const next=decayInterest(profile,now);
 for(const key of features(story)) next[key]={score:Math.min(100,(next[key]?.score??0)+1),at:now,decayedAt:now};
 return decayInterest(next,now);
}
export function affinity(profile,story,now=Date.now()) {
 const p=decayInterest(profile,now), keys=features(story); return keys.length?keys.reduce((sum,k)=>sum+(p[k]?.score??0),0)/keys.length:0;
}
