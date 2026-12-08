import {validateManifest,sameManifest} from './publishedDictionaryValidation.js';
// Only public rule bytes, never credentials, episode text or account data.
const DB='shadow-dictionary-public-v1',STORE='releases';
function browserDatabase(){try{return globalThis.indexedDB??null;}catch{return null;}}
export function createPublishedDictionaryStorage({indexedDB=browserDatabase()}={}){
  let pending;
  function open(){if(!indexedDB)return Promise.resolve(null);if(!pending)pending=new Promise(resolve=>{try{const r=indexedDB.open(DB,1);let done=false;const finish=v=>{if(done){v?.close();return;}done=true;resolve(v);};r.onupgradeneeded=()=>{if(!r.result.objectStoreNames.contains(STORE))r.result.createObjectStore(STORE);};r.onerror=r.onblocked=()=>finish(null);r.onsuccess=()=>{const db=r.result;db.onversionchange=()=>{db.close();pending=null;};finish(db);};}catch{resolve(null);}});return pending;}
  async function operation(mode,work){try{const db=await open();if(!db)return null;return await new Promise((resolve,reject)=>{const tx=db.transaction(STORE,mode);let result;tx.oncomplete=()=>resolve(result??null);tx.onerror=tx.onabort=()=>reject(tx.error);try{work(tx.objectStore(STORE),v=>{result=v;});}catch(e){tx.abort();reject(e);}});}catch{return null;}}
  return Object.freeze({
    read:origin=>operation('readonly',(store,done)=>{const r=store.get(origin);r.onsuccess=()=>done(r.result);}),
    save:(origin,row)=>operation('readwrite',(store,done)=>{const r=store.get(origin);r.onsuccess=()=>{
      const old=r.result;let m;try{m=validateManifest(old?.manifest);}catch{/* invalid metadata can be replaced */}
      if(m&&(m.generation>row.manifest.generation||(m.generation===row.manifest.generation&&!sameManifest(m,row.manifest)))){done(old);return;}
      store.put(row,origin);done(row);
    };})
  });
}
