import {useEffect,useRef,useState} from 'react';
import {createEpisodeProofreadingController} from './episodeProofreadingController.js';
import {normalizeLocalSettings} from '../local/localSettings.js';
import '../editor/editorHighlights.css';
import {getPublishedDictionary} from './publishedDictionary.js';
import {publishedOptions} from './publishedDictionaryValidation.js';
import {enabledForScan} from './episodeScanScheduler.js';
const empty=()=>({settings:normalizeLocalSettings(),status:'disabled',review:{issues:[],selectedCount:0,activeId:null,canUndo:false},engines:{}});
// Pass the mounted DOM element (a callback-ref state), not just editorRef.current
// from a render. Keep the owner mounted while the Find & Replace overlay is open.
// versions and customOptions are immutable per dictionary release; change inputKey
// when published data changes. Account or episode changes tear down old workers.
export function useEpisodeProofreading({root,accountId,episodeId,versions={},customOptions={},inputKey='',onCommit,onIssueClick,localScanner}={}){
  // Vite embeds only the verified version string, not the full Khmer dataset.
  // An unavailable version leaves the cache disabled for Khmer (never guess).
  const bundledKm=typeof __SHADOW_KHMER_DICTIONARY_VERSION__==='string'?__SHADOW_KHMER_DICTIONARY_VERSION__:undefined;
  const effectiveVersions=bundledKm?{...versions,km:bundledKm}:versions;
  const [published,setPublished]=useState(null);
  const mergedOptions=publishedOptions(customOptions,published?.options);
  const releaseInputKey=JSON.stringify([inputKey,published?.key??null]);
  const latest=useRef({});latest.current={versions:effectiveVersions,customOptions:mergedOptions,onCommit,onIssueClick};
  const [binding,setBinding]=useState(null),[snapshot,setSnapshot]=useState(empty);
  const instance=useRef(null),lastInput=useRef(releaseInputKey);
  useEffect(()=>{
    setBinding(null);setSnapshot(empty());
    if(!root||!accountId||!episodeId||typeof latest.current.onCommit!=='function')return;
    let active=true;lastInput.current=releaseInputKey;
    const controller=createEpisodeProofreadingController({root,accountId,episodeId:String(episodeId),localScanner,versions:latest.current.versions,customOptions:latest.current.customOptions,onCommit:value=>latest.current.onCommit(value),onIssueClick:issue=>latest.current.onIssueClick?.(issue),onChange:value=>{if(active)setSnapshot(value);}});
    instance.current=controller;setBinding({controller,root,accountId,episodeId,localScanner});
    return()=>{active=false;controller.dispose();if(instance.current===controller)instance.current=null;};
  },[root,accountId,episodeId,localScanner]);
  useEffect(()=>{if(instance.current&&lastInput.current!==releaseInputKey){lastInput.current=releaseInputKey;instance.current.updateScanInputs({versions:latest.current.versions,customOptions:latest.current.customOptions});}},[releaseInputKey]);
  const controller=binding?.root===root&&binding?.accountId===accountId&&binding?.episodeId===episodeId&&binding?.localScanner===localScanner?binding.controller:null;
  const enabled=Boolean(controller&&enabledForScan(snapshot.settings));
  // Check at episode entry or on enabling, not on input, scan or replacement.
  useEffect(()=>{if(!enabled)return;let active=true;
    void getPublishedDictionary().then(next=>{if(active&&next)setPublished(old=>old?.key===next.key?old:next);}).catch(()=>{});
    return()=>{active=false;};
  },[enabled,root,accountId,episodeId]);
  return {controller,state:controller?snapshot:empty()};
}
