// Only pending operation key and exact amount are persisted, never tokens or
// balances. IndexedDB readwrite transactions serialize across tabs in this origin.
const UUID=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i
export function createReferralIntentJournal({userId,scope,isCurrent,indexedDB=globalThis.indexedDB}={}){
  if(!UUID.test(userId)||!scope||typeof isCurrent!=='function')throw new TypeError('Reader scope required')
  let opening
  function open(){
    if(!indexedDB) return Promise.reject(new Error('REFERRAL_JOURNAL_UNAVAILABLE'))
    if(!opening)opening=new Promise((resolve,reject)=>{
      const req=indexedDB.open('shadow-referral-intents-v1',1)
      req.onupgradeneeded=()=>{if(!req.result.objectStoreNames.contains('intents'))req.result.createObjectStore('intents',{keyPath:'id'})}
      req.onsuccess=()=>{const db=req.result;db.onversionchange=()=>{db.close();opening=null};resolve(db)}
      req.onerror=()=>reject(req.error||new Error('REFERRAL_JOURNAL_UNAVAILABLE'))
      req.onblocked=()=>reject(new Error('REFERRAL_JOURNAL_UNAVAILABLE'))
    }).catch(e=>{opening=null;throw e})
    return opening
  }
  function id(s,kind){if(s!==scope||!isCurrent()||!['transfer','withdrawal'].includes(kind))throw new Error('REFERRAL_SESSION_CHANGED');return `${userId}:${kind}`}
  function clean(intent){if(!intent||!UUID.test(intent.key)||typeof intent.diamonds!=='string'||!/^\d{1,16}(?:\.\d{1,8})?$/.test(intent.diamonds)||!/[1-9]/.test(intent.diamonds))throw new Error('REFERRAL_INVALID_INTENT');return {key:intent.key,diamonds:intent.diamonds}}
  async function transaction(s,kind,mode,operation){const key=id(s,kind),db=await open();id(s,kind)
    return new Promise((resolve,reject)=>{const tx=db.transaction('intents',mode),store=tx.objectStore('intents');let output,problem
      tx.oncomplete=()=>resolve(output);tx.onabort=()=>reject(problem||tx.error||new Error('REFERRAL_JOURNAL_UNAVAILABLE'));tx.onerror=()=>{}
      const req=store.get(key);req.onsuccess=()=>{try{id(s,kind);output=operation(store,key,req.result)}catch(e){problem=e;tx.abort()}}
    })
  }
  return Object.freeze({
    read:(s,k)=>transaction(s,k,'readonly',(_store,_id,row)=>row?clean(row):null),
    save:(s,k,intent)=>{const value=clean(intent);return transaction(s,k,'readwrite',(store,key,row)=>{if(row)return false;store.add({id:key,...value});return true})},
    remove:(s,k,key)=>transaction(s,k,'readwrite',(store,record,row)=>{if(!row)return true;if(row.key!==key)throw new Error('REFERRAL_INTENT_CONFLICT');store.delete(record);return true}),
  })
}
