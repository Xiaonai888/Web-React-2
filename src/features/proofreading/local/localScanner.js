import {createSharedScanner,ScanCancelledError} from '../shared/sharedScanner.js';
import {prepareScanSettings,validateEpisodeText} from '../shared/scanSettings.js';
import {createLocalSettings} from './localSettings.js';
import {createPersonalDictionary,mergePersonalOptions} from './personalDictionary.js';
import {createScanCache,makeScanCacheKey,validateCachedResult} from './scanCache.js';
import {createLearningRuntime} from '../learning/learningRuntime.js';
// The caller supplies immutable version strings from the actual bundled engines.
// If a version is unavailable or differs from a returned version, skip cache rather than guess.
export function createLocalScanner({accountId,scanner=createSharedScanner(),settings=createLocalSettings(accountId),personal=createPersonalDictionary(accountId),cache=createScanCache(accountId),crypto=globalThis.crypto,learning=createLearningRuntime(accountId)}={}){
  let generation=0,disposed=false;
  const ensure=()=>{if(disposed)throw Error('Local scanner disposed');};
  function cancel(){generation++;scanner.cancel();}
  function current(id){if(disposed||id!==generation)throw new ScanCancelledError();}
  function updateSettings(next){ensure();cancel();const saved=settings.save(next);scanner.setLanguages(saved.value.languages);if(!saved.value.cacheResults)void cache.clear();return saved;}
  function changePersonal(action,...args){ensure();cancel();return personal[action](...args);}
  return Object.freeze({
    learning,getSettings:()=>settings.get(),getPersonalDictionary:()=>personal.get(),updateSettings,
    resetSettings(){return updateSettings({});},
    addWord:(l,w)=>changePersonal('add',l,w),ignoreWord:(l,w)=>changePersonal('ignore',l,w),removeWord:(l,w)=>changePersonal('remove',l,w),clearPersonalDictionary:()=>changePersonal('clear'),
    async scan({episodeId,text,versions,customOptions={},force=false}={}){
      ensure();validateEpisodeText(text);cancel();const id=generation;
      const local=settings.get();const options=mergePersonalOptions({...customOptions,languages:local.languages,spelling:local.spelling,grammar:local.grammar,unknown:local.unknown},personal.get());
      prepareScanSettings(options);scanner.setLanguages(local.languages);
      const key=local.cacheResults?await makeScanCacheKey({accountId,episodeId,text,settings:options,versions,crypto}):null;current(id);
      if(key&&!force){const saved=await cache.get(key);current(id);const checked=validateCachedResult(saved,text,options,versions);if(checked)return {...checked,fromCache:true};}
      const result=await scanner.scan(text,options);current(id);
      if(key&&validateCachedResult(result,text,options,versions)){await cache.put(key,result);current(id);}
      // Only completed fresh scans are collected; learning cannot block proofreading.
      try{learning?.collect(result,options);}catch{/* optional learning */}
      return {...result,fromCache:false};
    },
    async clearCache(){ensure();cancel();return cache.clear();},cancel,
    async dispose(){if(disposed)return;cancel();disposed=true;scanner.dispose();await Promise.allSettled([cache.close(),learning?.close()]);}
  });
}
