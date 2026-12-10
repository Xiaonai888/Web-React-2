// Separate account-local opt-in; the default is always off. No tokens or manuscript.
export const LEARNING_CONSENT_VERSION = 1;
function browserStorage(){try{return globalThis.localStorage??null;}catch{return null;}}
export function createLearningConsent(accountId,{storage=browserStorage()}={}){
  if(typeof accountId!=='string'||!accountId.trim()||accountId.length>200||/[\u0000-\u001f\u007f]/u.test(accountId))throw Error('Stable account scope required');
  const key=`shadow.proofreading.learning.consent.v1:${encodeURIComponent(accountId)}`;
  let revoked=false;
  function get(){if(revoked)return false;try{const value=JSON.parse(storage?.getItem(key)??'null');return value?.version===LEARNING_CONSENT_VERSION&&value.enabled===true;}catch{return false;}}
  function set(enabled){
    if(typeof enabled!=='boolean')throw Error('Explicit consent required');
    if(!enabled)revoked=true;
    try{
      if(!storage)return {enabled:false,persisted:false};
      storage.setItem(key,JSON.stringify({version:LEARNING_CONSENT_VERSION,enabled}));
      revoked=false;
      return {enabled:get(),persisted:true};
    }catch{return {enabled:false,persisted:false};}
  }
  return Object.freeze({get,set});
}
