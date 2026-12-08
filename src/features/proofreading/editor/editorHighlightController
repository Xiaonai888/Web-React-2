import {captureEditorText} from './editorTextMap.js';
import {createEditorHighlights,filterEditorIssues} from './editorHighlights.js';
import {normalizeLocalSettings} from '../local/localSettings.js';

// UI-independent adapter. Parent owns the Local Scanner and provides its result.
// A ticket is tied to one capture; input, IME, new scan, navigation invalidate it.
export function createEditorHighlightController({root,settings={},onInvalidate=()=>{}}={}){
  if(!root?.ownerDocument)throw new TypeError('Expected an editor element');
  const renderer=createEditorHighlights(root),win=root.ownerDocument.defaultView;
  let config=normalizeLocalSettings(settings),revision=0,disposed=false,composing=false,active=null;
  function invalidate(reason='changed'){if(disposed)return;revision++;active=null;renderer.clear();onInvalidate(reason);}
  const onInput=()=>invalidate('input');
  const onStart=()=>{composing=true;invalidate('composition');};
  const onEnd=()=>{composing=false;invalidate('composition-end');};
  root.addEventListener('input',onInput);root.addEventListener('compositionstart',onStart);root.addEventListener('compositionend',onEnd);
  const observer=typeof win?.MutationObserver==='function'?new win.MutationObserver(()=>invalidate('mutation')):null;
  observer?.observe(root,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['contenteditable','hidden','aria-hidden']});
  function flushMutations(){if(observer?.takeRecords().length)invalidate('mutation');}
  function capture(){if(disposed||composing||(!config.languages.km&&!config.languages.en))return null;flushMutations();invalidate('new-scan');return {revision,snapshot:captureEditorText(root)};}
  function isCurrent(ticket){flushMutations();return !disposed&&!composing&&ticket?.revision===revision&&ticket.snapshot?.root===root&&captureEditorText(root).text===ticket.snapshot.text;}
  function present(ticket,result){if(!isCurrent(ticket))return {status:'stale',shown:0};
    if(!['ok','partial'].includes(result?.status)||!Array.isArray(result.issues)){active=null;renderer.clear();return {status:'unavailable',shown:0};}
    active={ticket,result};return renderer.render(ticket.snapshot,result.issues,config);}
  function setSettings(next){if(disposed)return {status:'disposed',shown:0};const previous=config;config=normalizeLocalSettings(next);
    const changed=['km','en'].some(l=>config.languages[l]!==previous.languages[l])||['spelling','grammar','unknown'].some(k=>config[k]!==previous[k]);
    if(changed||(!config.languages.km&&!config.languages.en)){invalidate('settings');return {status:'rescan',shown:0};}
    if(active&&isCurrent(active.ticket))return renderer.render(active.ticket.snapshot,active.result.issues,config);
    renderer.clear();return {status:'ok',shown:0};}
  function getReviewIssues(){if(!active||!isCurrent(active.ticket))return [];return filterEditorIssues(active.result.issues,config);}
  function issueAtPoint(x,y){if(!active||!isCurrent(active.ticket))return null;return renderer.issueAtPoint(x,y);}
  function dispose(){if(disposed)return;disposed=true;revision++;active=null;observer?.disconnect();root.removeEventListener('input',onInput);root.removeEventListener('compositionstart',onStart);root.removeEventListener('compositionend',onEnd);renderer.dispose();}
  return Object.freeze({capture,present,setSettings,getReviewIssues,issueAtPoint,invalidate,dispose,isComposing:()=>composing});
}
