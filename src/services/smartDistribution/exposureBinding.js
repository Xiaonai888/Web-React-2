import { observeExposure } from './exposureObserver.js';
// Stable within a recommendation cycle, across remounts and sections.
export function bindStoryExposure(element,{scope,storyId,cycleId,onExposure}={}){
 if(!scope||!storyId||!cycleId)return ()=>{};
 return observeExposure(element,{scope,storyId,exposureId:JSON.stringify([cycleId,String(storyId)]),onExposure});
}
