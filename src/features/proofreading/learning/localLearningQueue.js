import {collectLearningCandidates,mergeQueue,pruneQueue,selectBatch} from './learningCandidates.js';
const DB='shadow-dictionary-learning-v1', STORE='queue';
function browserDB(){try{return globalThis.indexedDB??null;}catch{return null;}}
// One account per row. Read-modify-write runs in one IndexedDB transaction.
// No network transport or manuscript storage. Consent is checked at each collection.
export function createLocalLearningQueue(accountId,{indexedDB=browserDB(),now=Date.now}={}) {
  if(typeof accountId!=='string'||!accountId.trim()||accountId.length>200||/[\u0000-\u001f\u007f]/u.test(accountId)) throw Error('Stable account scope required');
  const scope=encodeURIComponent(accountId);let pending;
  function open(){
    if(!indexedDB)return Promise.resolve(null);
    if(!pending)pending=new Promise(resolve=>{
      try{const r=indexedDB.open(DB,1);let settled=false;const finish=db=>{if(settled){db?.close();return;}settled=true;resolve(db);};
        r.onupgradeneeded=()=>{if(!r.result.objectStoreNames.contains(STORE))r.result.createObjectStore(STORE);};
        r.onblocked=r.onerror=()=>finish(null);
        r.onsuccess=()=>{const db=r.result;db.onversionchange=()=>{db.close();pending=null;};finish(db);};
      }catch{resolve(null);}
    });return pending;
  }
  async function change(update){
    try{const db=await open();if(!db)return {persisted:false,count:0,batch:[]};
      return await new Promise((resolve,reject)=>{
        const tx=db.transaction(STORE,'readwrite'),store=tx.objectStore(STORE);let result;
        tx.oncomplete=()=>resolve(result);tx.onerror=tx.onabort=()=>reject(tx.error);
        const request=store.get(scope);
        request.onsuccess=()=>{try{
          const t=now(),rows=update(pruneQueue(request.result,t),t);
          if(rows.length)store.put(rows,scope);else store.delete(scope);
          result={persisted:true,count:rows.length,batch:selectBatch(rows,t)};
        }catch{tx.abort();}};
      });
    }catch{return {persisted:false,count:0,batch:[]};}
  }
  return Object.freeze({
    async collect(result,options={}){
      if(options.consent!==true)return {persisted:false,count:0,batch:[]};
      const candidates=collectLearningCandidates(result,options);
      return change((rows,t)=>mergeQueue(rows,candidates,t));
    },
    async peek({consent=false}={}){if(consent!==true)return {persisted:false,count:0,batch:[]};return change(rows=>rows);},
    async removeAccepted(items){
      const keys=new Set((Array.isArray(items)?items:[]).slice(0,620).map(x=>JSON.stringify([x?.language,x?.word])));
      if(!keys.size)return {persisted:true,count:0,batch:[]};
      return change(rows=>rows.filter(x=>!keys.has(JSON.stringify([x.language,x.word]))));
    },
    clear:()=>change(()=>[]),
    async close(){const db=await pending;db?.close();pending=null;}
  });
}
