import {draftError,id} from './workspaceDraftModel.mjs'
import { getActiveReaderToken, getReaderSessionIdentity } from '../../../../utils/readerActiveAccount.js'
import { invalidateRegistrationCache } from '../../../../services/characterRegistrationCache.mjs'

// Only invalidate the active account's new-draft library after IndexedDB commits.
function changed(key){try{const token=getActiveReaderToken(),user=getReaderSessionIdentity(token)?.userId;if(user&&key===workspaceLocalKey(user,null))invalidateRegistrationCache(token,['drafts','draft-details'])}catch{}}
const DB='shadow_character_workspace_v1',STORE='drafts'
export function workspaceLocalKey(userId,structureId=null){if(typeof userId!=='string'||!userId.trim()||userId.length>128)throw draftError('CR_LOGIN_REQUIRED');return `${encodeURIComponent(userId)}:${structureId==null?'new':id(structureId)}`}
export function createWorkspaceLocalStore(indexedDBImpl=globalThis.indexedDB){
  function open(){return new Promise((resolve,reject)=>{if(!indexedDBImpl){reject(draftError('CR_LOCAL_STORAGE_UNAVAILABLE'));return}const r=indexedDBImpl.open(DB,1);let blocked=false;r.onupgradeneeded=()=>{if(!r.result.objectStoreNames.contains(STORE))r.result.createObjectStore(STORE,{keyPath:'key'})};r.onerror=()=>reject(r.error);r.onblocked=()=>{blocked=true;reject(draftError('CR_LOCAL_STORAGE_BLOCKED'))};r.onsuccess=()=>{const db=r.result;if(blocked){db.close();return}db.onversionchange=()=>db.close();resolve(db)}})}
  async function transaction(mode,work){const db=await open();return new Promise((resolve,reject)=>{let tx,result,error;try{tx=db.transaction(STORE,mode);tx.oncomplete=()=>{db.close();resolve(result)};tx.onabort=()=>{db.close();reject(error||tx.error||draftError('CR_LOCAL_STORAGE_FAILED'))};tx.onerror=()=>{};const store=tx.objectStore(STORE);work(store,v=>{result=v},e=>{error=e;tx.abort()})}catch(e){db.close();reject(e)}})}
  const read=key=>transaction('readonly',(s,done)=>{const r=s.get(key);r.onsuccess=()=>done(r.result||null)})
  // Compare-and-swap prevents two tabs from silently replacing each other's drafts.
  const write=(key,draft,expectedGeneration=0)=>transaction('readwrite',(s,done,abort)=>{const r=s.get(key);r.onsuccess=()=>{if((r.result?.generation||0)!==expectedGeneration){abort(draftError('CR_LOCAL_DRAFT_CONFLICT'));return}const row={key,generation:expectedGeneration+1,updatedAt:Date.now(),draft};s.put(row);done(row)}}).then(row=>{changed(key);return row})
  const remove=(key,expectedGeneration)=>transaction('readwrite',(s,done,abort)=>{const r=s.get(key);r.onsuccess=()=>{if((r.result?.generation||0)!==expectedGeneration){abort(draftError('CR_LOCAL_DRAFT_CONFLICT'));return}s.delete(key);done(true)}}).then(result=>{changed(key);return result})
  return {read,write,remove}
}
