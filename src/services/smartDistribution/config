export const CONFIG = Object.freeze({ poolLimit:1000, seenLimit:200, seenDays:7, interestDays:90, interestLimit:40, cacheMs:21600000, minAudienceSample:30, coolingDays:[7,14,30] });
export const DAY=86400000;
export const storyId=s=>String(s?.id??s?.story_id??'');
export const features=s=>[...new Set([s?.main_genre,...(Array.isArray(s?.tags)?s.tags:[]),s?.story_type].filter(x=>typeof x==='string'&&x.trim()).map(x=>x.trim().toLowerCase().slice(0,80)))].slice(0,12);
