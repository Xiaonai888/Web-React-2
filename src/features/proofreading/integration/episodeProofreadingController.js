import {createLocalScanner} from '../local/localScanner.js';
import {normalizeLocalSettings} from '../local/localSettings.js';
import {createEditorHighlightController} from '../editor/editorHighlightController.js';
import {createEditorSuggestionController} from '../editor/editorSuggestionController.js';
import {createEpisodeScanScheduler,enabledForScan,automaticScanDelay} from './episodeScanScheduler.js';

// Owns one mounted contentEditable EP. No save/API call here: onCommit is the
// parent's existing editor-history + state callback, called once per correction.
export function createEpisodeProofreadingController({root,accountId,episodeId,localScanner,versions={},customOptions={},onCommit,onChange=()=>{},onIssueClick}={}){
  if(!root?.ownerDocument||typeof onCommit!=='function'||typeof episodeId!=='string'||!episodeId.trim())throw Error('Editor, episode ID and commit callback required');
  const local=localScanner??createLocalScanner({accountId});
  let config=normalizeLocalSettings(local.getSettings()),disposed=false,serial=0,starting=false,notifying=false,initialPending=true;
  let status=enabledForScan(config)?'idle':'disabled',result=null,review=null;
  const scheduler=createEpisodeScanScheduler(reason=>{void scan({reason});});
  const highlights=createEditorHighlightController({root,settings:config,onInvalidate:invalidate});
  const suggestions=createEditorSuggestionController({root,highlights,localScanner:local,onCommit,onChange:value=>{review=value;publish();},onRescan:reason=>{schedule(reason);}});
  function state(){return {settings:normalizeLocalSettings(config),status,fromCache:result?.fromCache===true,engines:result?.engines??{},truncated:result?.truncated===true,review:review??{issues:[],activeId:null,selectedCount:0,ignoredCount:0,canUndo:false}};}
  function publish(){if(disposed||notifying)return;notifying=true;try{onChange(state());}finally{notifying=false;}}
  function cancelActive(){serial++;local.cancel();}
  function schedule(reason){if(disposed||highlights.isComposing())return false;const delay=automaticScanDelay(config,reason);if(delay===null)return false;scheduler.schedule(reason,delay);status='scheduled';publish();return true;}
  function invalidate(reason){if(disposed)return;
    if(reason==='new-scan'||starting)return;
    cancelActive();result=null;status=enabledForScan(config)?'stale':'disabled';suggestions.invalidate();
    if(reason==='composition'){scheduler.cancel();}
    else if(reason==='composition-end'&&initialPending){schedule('resume-initial');}
    else if(['input','mutation','composition-end'].includes(reason)){schedule(reason);}
    publish();
  }
  async function scan({force=false,reason='manual'}={}){
    if(disposed)return {status:'disposed'};
    if(!enabledForScan(config)){status='disabled';publish();return {status};}
    if(highlights.isComposing())return {status:'composing'};
    scheduler.cancel();cancelActive();const ticketId=serial;initialPending=false;
    let ticket;starting=true;try{result=null;suggestions.invalidate();ticket=highlights.capture();}finally{starting=false;}
    if(!ticket)return {status:'unavailable'};
    status='scanning';publish();
    try{
      const next=await local.scan({episodeId,text:ticket.snapshot.text,versions,customOptions,force});
      if(disposed||ticketId!==serial)return {status:'stale'};
      const shown=suggestions.open(ticket,next);
      if(disposed||ticketId!==serial||shown.status==='stale')return {status:'stale'};
      result=next;status=['ok','partial','error','disabled'].includes(next.status)?next.status:'error';publish();return {status,reason,shown:shown.shown??0};
    }catch(error){if(disposed||ticketId!==serial||error?.name==='ScanCancelledError')return {status:'stale'};
      result=null;status='error';highlights.invalidate('scan-error');status='error';publish();return {status};}
  }
  function refresh(reason){scheduler.cancel();cancelActive();result=null;highlights.invalidate(reason);status=enabledForScan(config)?'idle':'disabled';publish();schedule(reason);}
  function updateSettings(next){if(disposed)throw Error('Editor closed');const previous=config,wasScanning=status==='scanning'||scheduler.pending();
    const saved=local.updateSettings(next);config=normalizeLocalSettings(saved.value);scheduler.cancel();serial++;
    const semantic=['km','en'].some(k=>previous.languages[k]!==config.languages[k])||['spelling','grammar','unknown'].some(k=>previous[k]!==config[k]);
    const display=highlights.setSettings(config);
    if(!enabledForScan(config)){refresh('settings');return saved;}
    if(semantic||display.status==='rescan'||wasScanning||previous.mode!==config.mode){refresh('settings');}
    else publish(); // Appearance-only changes preserve review selection and avoid re-scanning.
    return saved;
  }
  function personal(method,...args){if(disposed)throw Error('Editor closed');const value=local[method](...args);refresh('personal');return value;}
  function click(event){if(!onIssueClick||disposed||highlights.isComposing()||event.defaultPrevented)return;
    const selection=root.ownerDocument.getSelection?.();if(selection&&!selection.isCollapsed)return;
    const issue=highlights.issueAtPoint(event.clientX,event.clientY);if(issue){try{suggestions.focus(issue.id);onIssueClick(issue);}catch{/* stale or unsupported */}}
  }
  root.addEventListener('click',click);
  const settingsController=Object.freeze({learning:local.learning??null,getSettings:()=>normalizeLocalSettings(config),updateSettings,getPersonalDictionary:()=>local.getPersonalDictionary(),addWord:(...a)=>personal('addWord',...a),ignoreWord:(...a)=>personal('ignoreWord',...a),removeWord:(...a)=>personal('removeWord',...a),clearPersonalDictionary:()=>personal('clearPersonalDictionary'),async clearCache(){if(disposed)throw Error('Editor closed');const pending=status==='scanning'||scheduler.pending();scheduler.cancel();serial++;if(pending){result=null;highlights.invalidate('cache-clear');status=enabledForScan(config)?'stale':'disabled';publish();}return await local.clearCache();}});
  publish();schedule('mount');
if(enabledForScan(config)&&local.learning){
  void local.learning.runOnEntry().catch(()=>{});
}
  return Object.freeze({getState:state,scan,suggestions,settingsController,updateScanInputs(next={}){if(disposed)return;versions=next.versions??{};customOptions=next.customOptions??{};refresh('inputs');},dispose(){if(disposed)return;disposed=true;serial++;scheduler.dispose();root.removeEventListener('click',click);suggestions.dispose();highlights.dispose();local.cancel();if(!localScanner)void local.dispose().catch(()=>{});}});
}
