// One pending timer per editor. No network, no polling, no scan on every keystroke.
export const LIVE_SCAN_DELAY = 1000;
export const EP_SCAN_DELAY = 120;
export function createEpisodeScanScheduler(run,{setTimer=globalThis.setTimeout,clearTimer=globalThis.clearTimeout}={}){
  if(typeof run!=='function')throw new TypeError('Scan callback required');
  let timer=null,revision=0,disposed=false;
  function cancel(){revision++;if(timer!==null){clearTimer(timer);timer=null;}}
  function schedule(reason,delay=EP_SCAN_DELAY){if(disposed)return false;cancel();const ticket=revision;
    timer=setTimer(()=>{if(disposed||ticket!==revision)return;timer=null;run(reason);},Math.max(0,delay));return true;}
  return Object.freeze({schedule,cancel,pending:()=>timer!==null,dispose(){cancel();disposed=true;}});
}
export function enabledForScan(s){return Boolean((s?.languages?.km||s?.languages?.en)&&(s.spelling||s.grammar||s.unknown));}
// Whole current EP after an idle pause in live mode; incremental scanning is not
// assumed safe for grammar/context. The worker and existing cache handle the cost.
export function automaticScanDelay(settings,reason){
  if(!enabledForScan(settings)||settings.mode==='manual')return null;
  if(['input','mutation','composition-end'].includes(reason))return settings.mode==='live'?LIVE_SCAN_DELAY:null;
  if(['mount','settings','personal','replace','undo','inputs','resume-initial'].includes(reason))return EP_SCAN_DELAY;
  return null;
}
