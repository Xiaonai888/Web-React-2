import {accountScope} from '../local/localSettings.js';
const DB='shadow-dictionary-delivery-v1', STORE='journal';
function browserDB(){try{return globalThis.indexedDB??null;}catch{return null;}}
// A separate journal keeps the existing queue database untouched. An atomic
// read/write reservation prevents multiple open tabs reserving the same day.
export function createLearningDeliveryStorage(accountId,{indexedDB=browserDB()}={}){
  const scope=accountScope(accountId);let opening;
  function open(){
    if(!indexedDB)return Promise.reject(Error('Learning journal unavailable'));
    if(!opening)opening=new Promise((resolve,reject)=>{
      const request=indexedDB.open(DB,1);let done=false;
      const fail=()=>{if(!done){done=true;reject(Error('Learning journal unavailable'));}};
      request.onupgradeneeded=()=>{if(!request.result.objectStoreNames.contains(STORE))request.result.createObjectStore(STORE);};
      request.onerror=request.onblocked=fail;
      request.onsuccess=()=>{const db=request.result;if(done){db.close();return;}done=true;db.onversionchange=()=>{db.close();opening=null;};resolve(db);};
    }).catch(error=>{opening=null;throw error;});
    return opening;
  }
  async function mutate(update){
    const db=await open();
    return new Promise((resolve,reject)=>{
      const tx=db.transaction(STORE,'readwrite'), store=tx.objectStore(STORE);let result,problem;
      tx.oncomplete=()=>resolve(result);
      tx.onerror=tx.onabort=()=>reject(problem??tx.error??Error('Learning journal write failed'));
      const request=store.get(scope);
      request.onsuccess=()=>{try{result=update(request.result??null);if(!result?.state)throw Error('Missing journal state');store.put(result.state,scope);}catch(error){problem=error;tx.abort();}};
    });
  }
  return Object.freeze({mutate,async close(){const db=await opening?.catch(()=>null);db?.close();opening=null;}});
}
