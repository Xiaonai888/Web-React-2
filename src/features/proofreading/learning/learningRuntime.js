import {createLearningConsent} from './learningConsent.js';
import {createLocalLearningQueue} from './localLearningQueue.js';
import {createLearningCollection} from './learningCollection.js';
import {createLearningDeliveryStorage} from './learningDeliveryStorage.js';
import {createLearningDelivery} from './learningDelivery.js';
import {createLearningTransport} from './learningTransport.js';
const env=import.meta.env??{};
const TOKEN_KEY='shadow_reader_token';
export function readerTokenForAccount(accountId,storages){
  try{
    const stores=storages??[globalThis.sessionStorage,globalThis.localStorage];
    // Match the active session, not an older account in the other storage.
    const token=stores.map(s=>s?.getItem(TOKEN_KEY)).find(Boolean);
    if(typeof token!=='string'||token.length>8192)return '';
    const parts=token.split('.');if(parts.length!==3)return '';
    const b=parts[1].replace(/-/g,'+').replace(/_/g,'/');
    const c=JSON.parse(atob(b.padEnd(Math.ceil(b.length/4)*4,'=')));
    // This is a local account guard only. Backend requireUser verifies signature and session.
    return c.type==='reader'&&String(c.user_id)===accountId&&c.session_id&&c.device_id&&c.jwt_id&&Number.isSafeInteger(c.exp)&&c.exp>Date.now()/1000?token:'';
  }catch{return '';}
}
export function createLearningTokenProvider({accountId,apiOrigin,getReaderToken=()=>readerTokenForAccount(accountId),fetcher=globalThis.fetch,getEnabled=()=>false}={}){
  const url=new URL(apiOrigin);if(url.protocol!=='https:'||url.username||url.password||url.pathname!=='/'||url.search||url.hash)throw Error('Invalid learning token origin');
  return async()=>{
    const token=getReaderToken();if(!token||!getEnabled())throw Error('Learning session unavailable');
    const r=await fetcher(url.origin+'/api/dictionary-learning/token',{method:'POST',headers:{Authorization:`Bearer ${token}`,'Content-Type':'application/json',Accept:'application/json'},body:'{}',credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(12000)});
    if(!r.ok){await r.body?.cancel?.().catch(()=>{});throw Error('Learning token unavailable');}
    const reader=r.body?.getReader();if(!reader)throw Error('Learning token unavailable');
    const decoder=new TextDecoder('utf-8',{fatal:true});let size=0,json='';
    try{for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>4096)throw Error('Learning token too large');json+=decoder.decode(value,{stream:true});}json+=decoder.decode();}finally{await reader.cancel().catch(()=>{});}
    const {ok,data}=JSON.parse(json);
    if(!getEnabled()||!getReaderToken()||ok!==true||data?.schema!==1||typeof data.token!=='string'||data.token.length>2048||!/^[-\w]+\.[-\w]+\.[-\w]+$/.test(data.token)||!Number.isSafeInteger(data.expiresAt)||data.expiresAt<=Date.now())throw Error('Invalid learning token');
    return data.token;
  };
}
// Feature is opt-in and deployment-gated. No requests on scan/typing.
export function createLearningRuntime(accountId,{enabled=env.VITE_SHADOW_DICTIONARY_LEARNING_ENABLED==='true',origin=env.VITE_SUPABASE_URL,key=env.VITE_SUPABASE_PUBLISHABLE_KEY,apiOrigin=env.VITE_API_URL||'https://shadow-backend-kucw.onrender.com',getReaderToken=()=>readerTokenForAccount(accountId),consent,queue,journal,sendBatch,eventTarget=globalThis.window}={}){
  if(!enabled||!accountId||accountId==='shadow-docs-device')return null;
  let closed=false,busy=false;
  const hasSession=()=>{try{return Boolean(getReaderToken());}catch{return false;}};
  if(!hasSession())return null;
  try{
    consent??=createLearningConsent(accountId);queue??=createLocalLearningQueue(accountId);journal??=createLearningDeliveryStorage(accountId);
    const collection=createLearningCollection(accountId,{consent,queue});
    const getEnabled=()=>!closed&&!busy&&hasSession()&&collection.getEnabled();
    const send=sendBatch??createLearningTransport({origin,key,getToken:createLearningTokenProvider({accountId,apiOrigin,getReaderToken,getEnabled})});
    const delivery=createLearningDelivery({journal,getEnabled,readCandidates:async()=>{const r=await collection.peek();if(!r.persisted)throw Error('Queue unavailable');return r.batch;},removeAccepted:async items=>{const r=await queue.removeAccepted(items);if(!r.persisted)throw Error('Queue unavailable');},sendBatch:async(batch,options)=>{if(!getEnabled())throw Error('Learning disabled');return send(batch,options);}});
    let entryAttempted=false;
    async function erase(){const [cleared,revoked]=await Promise.all([collection.clear(),delivery.revoke()]);return {persisted:cleared.persisted===true&&revoked===true};}
    async function setEnabled(value){if(closed||busy||typeof value!=='boolean'||(value&&!hasSession()))throw Error('Learning unavailable');busy=true;try{const r=await collection.setEnabled(value);if(value)return r;const revoked=await delivery.revoke();return {...r,cleared:r.cleared&&revoked};}finally{busy=false;}}
    async function clear(){if(closed||busy)throw Error('Learning unavailable');busy=true;try{return await erase();}finally{busy=false;}}
    const storageKey=`shadow.proofreading.learning.consent.v1:${encodeURIComponent(accountId)}`;
    function onStorage(e){if(!closed&&!busy&&(e.key===storageKey||e.key===null)&&!collection.getEnabled()){void clear().catch(()=>{});}}
    eventTarget?.addEventListener?.('storage',onStorage);
    return Object.freeze({getEnabled,setEnabled,clear,
      collect(result,options){if(getEnabled())void collection.collect(result,options).catch(()=>{});},
      runOnEntry(){if(entryAttempted||!getEnabled())return Promise.resolve({status:'disabled'});entryAttempted=true;return delivery.run();},
      async close(){if(closed)return;closed=true;eventTarget?.removeEventListener?.('storage',onStorage);await delivery.close();await collection.close();}
    });
  }catch{return null;}
}
