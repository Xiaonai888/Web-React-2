import {RELEASE_LIMIT,validateManifest,sameManifest,verifyRelease,decodeSyncResponse} from './publishedDictionaryValidation.js';
import {createPublishedDictionaryStorage} from './publishedDictionaryStorage.js';
// Only a PUBLIC Supabase project URL and publishable (or legacy anon) key.
// Never put a service_role, sb_secret, or Gemini key in Vite configuration.
export const DICTIONARY_PUBLIC_ORIGIN=import.meta.env?.VITE_SUPABASE_URL||'';
export const DICTIONARY_PUBLIC_KEY=import.meta.env?.VITE_SUPABASE_PUBLISHABLE_KEY||import.meta.env?.VITE_SUPABASE_ANON_KEY||'';
export const CHECK_INTERVAL_MS=24*60*60*1000;
export const RETRY_INTERVAL_MS=15*60*1000;
const SYNC_PATH='/rest/v1/rpc/shadow_dictionary_sync';
function originOnly(value){if(!value)return '';const u=new URL(value);if(u.protocol!=='https:'||u.username||u.password||u.pathname!=='/'||u.search||u.hash)throw Error('Dictionary requires a public HTTPS project URL');return u.origin;}
function publicKey(value){
  if(!value)return '';
  if(/^sb_publishable_[a-zA-Z0-9_-]+$/u.test(value))return value;
  try{const parts=value.split('.');if(parts.length===3&&parts.every(p=>/^[a-zA-Z0-9_-]+$/u.test(p))){const payload=JSON.parse(atob(parts[1].replace(/-/g,'+').replace(/_/g,'/')));if(payload.role==='anon')return value;}}catch{}
  throw Error('Dictionary requires a public Supabase key');
}
async function bounded(response,limit){
  const size=response.headers?.get('Content-Length');if(size!==null&&size!==undefined&&(!/^\d+$/u.test(size)||Number(size)>limit))throw Error('Dictionary download too large');
  if(!response.body?.getReader)throw Error('Dictionary stream unavailable');
  const reader=response.body.getReader();let total=0;const parts=[];
  try{for(;;){const {done,value}=await reader.read();if(done)break;total+=value.byteLength;if(total>limit)throw Error('Dictionary download too large');parts.push(value);}}finally{await reader.cancel().catch(()=>{});}
  const bytes=new Uint8Array(total);let offset=0;for(const part of parts){bytes.set(part,offset);offset+=part.byteLength;}return bytes;
}
export function createPublishedDictionary({origin=DICTIONARY_PUBLIC_ORIGIN,key=DICTIONARY_PUBLIC_KEY,fetcher=globalThis.fetch,storage,crypto=globalThis.crypto,now=Date.now}={}){
  origin=originOnly(origin);key=publicKey(key);let current=null,pending=null,nextCheck=0,loaded=false;
  // New namespace: never reuse the former static-storage cache rows.
  const scope=`supabase-rpc-v1:${origin}`;
  const db=storage??createPublishedDictionaryStorage();
  const result=()=>current?.options?{key:`${current.manifest.generation}:${current.manifest.sha256}`,manifest:{...current.manifest},options:current.options}:null;
  async function decode(row){try{const manifest=validateManifest(row?.manifest);let options=null;
    if(manifest.generation)options=await verifyRelease(manifest,row.bytes,crypto);
    else if(!(row.bytes instanceof Uint8Array)||row.bytes.length!==0)return null;
    return {manifest,bytes:row.bytes,checkedAt:Number.isFinite(row.checkedAt)?row.checkedAt:0,options};
  }catch{return null;}}
  async function sync(){
    const headers={'apikey':key,'Content-Type':'application/json','Accept':'application/json'};
    // Legacy anon JWT can be used as Bearer; new publishable keys are not JWTs.
    if(!key.startsWith('sb_publishable_'))headers.Authorization=`Bearer ${key}`;
    const response=await fetcher(`${origin}${SYNC_PATH}`,{method:'POST',headers,body:JSON.stringify({p_known_generation:current?.manifest.generation??-1}),credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',cache:'no-store',signal:AbortSignal.timeout(15000)});
    if(!response.ok){await response.body?.cancel?.().catch(()=>{});throw Error('Dictionary unavailable');}
    const bytes=await bounded(response,RELEASE_LIMIT+4096);
    return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
  }
  async function refresh(){
    if(!origin||!key||!crypto?.subtle)return null;
    if(!loaded){loaded=true;try{current=await decode(await db.read(scope));}catch{/* bundled fallback */}
      if(current&&current.checkedAt<=now()&&current.checkedAt>0)nextCheck=current.checkedAt+CHECK_INTERVAL_MS;}
    if(now()<nextCheck)return result();
    nextCheck=now()+RETRY_INTERVAL_MS;
    try{
      const next=await decodeSyncResponse(await sync(),current,crypto);
      const row={manifest:next.manifest,bytes:next.bytes,checkedAt:now()};current={...row,options:next.options};
      try{const saved=await decode(await db.save(scope,row));if(saved&&(saved.manifest.generation>row.manifest.generation||(saved.manifest.generation===row.manifest.generation&&!sameManifest(saved.manifest,row.manifest))))current=saved;}catch{/* in-memory fallback */}
      nextCheck=now()+CHECK_INTERVAL_MS;
    }catch{/* retain last validated pack or bundled base; no alternate network route */}
    return result();
  }
  return Object.freeze({get(){if(!pending)pending=refresh().finally(()=>{pending=null;});return pending;}});
}
let singleton;
export function getPublishedDictionary(){try{if(!singleton)singleton=createPublishedDictionary();return singleton.get();}catch{return Promise.resolve(null);}}
