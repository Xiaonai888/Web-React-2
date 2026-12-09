import {accountScope} from './localSettings.js';
import {KHMER_SCAN_POLICY_VERSION} from '../khmer/khmerPrediction.js';
import {prepareScanSettings,validateEpisodeText,SCAN_SCHEMA,LANGUAGES} from '../shared/scanSettings.js';
import {combineScanResults} from '../shared/scanResults.js';
const DB='shadow-proofreading-local-v1',STORE='results';
export const CACHE_LIMITS=Object.freeze({maxEntries:60,maxBytes:2*1024*1024,maxRecordBytes:256*1024,ttlMs:7*24*60*60*1000});
const encoder=new TextEncoder();
function stable(v){if(Array.isArray(v))return v.map(stable);if(v&&typeof v==='object')return Object.fromEntries(Object.keys(v).sort().map(k=>[k,stable(v[k])]));return v;}
async function digest(value,crypto){if(!crypto?.subtle)return null;return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',encoder.encode(value))),n=>n.toString(16).padStart(2,'0')).join('');}
export async function makeScanCacheKey({accountId,episodeId,text,settings,versions,crypto=globalThis.crypto}){
  validateEpisodeText(text);const scope=accountScope(accountId),prepared=prepareScanSettings(settings);
  if(typeof episodeId!=='string'||!episodeId.trim()||episodeId.length>200||!LANGUAGES.some(l=>prepared.languages[l]))return null;
  if(!LANGUAGES.every(l=>!prepared.languages[l]||(typeof versions?.[l]==='string'&&versions[l].trim()&&versions[l].length<=200)))return null;
  try{const inputs=[SCAN_SCHEMA,scope,episodeId,text,stable(prepared),stable(Object.fromEntries(LANGUAGES.filter(l=>prepared.languages[l]).map(l=>[l,versions[l]])))];if(prepared.languages.km)inputs.push(KHMER_SCAN_POLICY_VERSION);const hash=await digest(JSON.stringify(inputs),crypto);return hash?`${scope}:${hash}`:null;}catch{return null;}
}
// A successful cached scan must still match the exact original spans, engine versions and schema.
export function validateCachedResult(result,text,settings,versions){
  if(result?.schema!==SCAN_SCHEMA||result.status!=='ok'||result.truncated||!Array.isArray(result.issues)||result.issues.length>1000)return null;
  const prepared=prepareScanSettings(settings),entries={};
  for(const l of LANGUAGES){if(!prepared.languages[l]){if(result.engines?.[l]?.status!=='disabled')return null;continue;}const e=result.engines?.[l];if(e?.status!=='ok'||e.version!==versions?.[l]||e.truncated||e.segmentationSkipped)return null;entries[l]={result:{language:l,version:e.version,issues:result.issues.filter(x=>x?.language===l)}};}
  const checked=combineScanResults(text,prepared,entries);return checked.status==='ok'&&checked.issues.length===result.issues.length?checked:null;
}
const sizeOf=v=>encoder.encode(JSON.stringify(v)).byteLength;
function prune(rows,now){let bytes=0;const keep=new Set();for(const r of rows.filter(x=>x&&typeof x.key==='string'&&Number.isFinite(x.created)&&x.created<=now&&now-x.created<CACHE_LIMITS.ttlMs&&Number.isSafeInteger(x.bytes)&&x.bytes>0&&x.bytes<=CACHE_LIMITS.maxRecordBytes).sort((a,b)=>b.created-a.created)){if(keep.size>=CACHE_LIMITS.maxEntries||bytes+r.bytes>CACHE_LIMITS.maxBytes)continue;keep.add(r.key);bytes+=r.bytes;}return keep;}
function idbFactory(){try{return globalThis.indexedDB??null;}catch{return null;}}
function openDb(factory){return new Promise((resolve,reject)=>{const request=factory.open(DB,1);let settled=false;const fail=()=>{if(!settled){settled=true;reject(Error('Local scan cache unavailable'));}};request.onupgradeneeded=()=>{if(!request.result.objectStoreNames.contains(STORE))request.result.createObjectStore(STORE,{keyPath:'key'});};request.onerror=fail;request.onblocked=fail;request.onsuccess=()=>{const db=request.result;if(settled){db.close();return;}settled=true;db.onversionchange=()=>db.close();resolve(db);};});}
async function txRun(db,mode,work){return new Promise((resolve,reject)=>{let value;const tx=db.transaction(STORE,mode);tx.oncomplete=()=>resolve(value);tx.onabort=tx.onerror=()=>reject(tx.error||Error('Local cache transaction failed'));try{work(tx.objectStore(STORE),v=>{value=v;});}catch(e){try{tx.abort();}catch{}reject(e);}});}
export function createScanCache(accountId,{indexedDB=idbFactory(),now=Date.now}={}){
  const scope=accountScope(accountId),memory=new Map();let dbPromise=null,closed=false,epoch=0;
  const validKey=key=>typeof key==='string'&&key.startsWith(`${scope}:`)&&/^[a-f0-9]{64}$/.test(key.slice(scope.length+1));
  const fresh=r=>r&&r.scope===scope&&r.created<=now()&&now()-r.created<CACHE_LIMITS.ttlMs;
  async function db(){if(closed||!indexedDB)return null;if(!dbPromise)dbPromise=openDb(indexedDB).catch(()=>null);return dbPromise;}
  function trimMemory(){const keep=prune([...memory.values()],now());for(const k of memory.keys())if(!keep.has(k))memory.delete(k);}
  return Object.freeze({
    async get(key){if(closed||!validKey(key))return null;const id=epoch;try{const local=memory.get(key);if(fresh(local))return JSON.parse(JSON.stringify(local.result));memory.delete(key);const conn=await db();if(!conn||closed)return null;const row=await txRun(conn,'readonly',(s,done)=>{const q=s.get(key);q.onsuccess=()=>done(q.result);});return !closed&&id===epoch&&fresh(row)?row.result:null;}catch{return null;}},
    async put(key,result){if(closed||!validKey(key)||result?.status!=='ok'||result.truncated)return false;const id=epoch;let row;try{row={key,scope,created:now(),result:JSON.parse(JSON.stringify(result)),bytes:0};row.bytes=sizeOf(row)+16;if(row.bytes>CACHE_LIMITS.maxRecordBytes)return false;}catch{return false;}memory.set(key,row);trimMemory();try{const conn=await db();if(!conn||closed||id!==epoch)return false;return await txRun(conn,'readwrite',(s,done)=>{const q=s.getAll();q.onsuccess=()=>{const rows=q.result.filter(r=>r.key!==key);const keep=prune([...rows,row],now());for(const r of rows)if(!keep.has(r.key))s.delete(r.key);if(keep.has(key))s.put(row);else s.delete(key);done(keep.has(key));};});}catch{return false;}},
    async clear(){epoch++;memory.clear();try{const conn=await db();if(!conn||closed)return false;await txRun(conn,'readwrite',(s)=>{const q=s.getAll();q.onsuccess=()=>{for(const r of q.result)if(r.scope===scope)s.delete(r.key);};});return true;}catch{return false;}},
    async close(){closed=true;epoch++;memory.clear();const conn=await dbPromise;conn?.close();}
  });
}
