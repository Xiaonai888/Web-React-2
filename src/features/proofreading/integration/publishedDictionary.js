import {MANIFEST_PATH,RELEASE_LIMIT,validateManifest,sameManifest,verifyRelease} from './publishedDictionaryValidation.js';
import {createPublishedDictionaryStorage} from './publishedDictionaryStorage.js';
// PUBLIC HTTPS origin only (Cloudflare dictionary bucket custom domain).
// Empty disables remote updates; bundled Chuon Nath + Harper still work.
// Never put an R2 key, Gemini key, token or Render/Supabase URL here.
export const DICTIONARY_PUBLIC_ORIGIN =
import.meta.env?.VITE_SMART_DICTIONARY_PUBLIC_ORIGIN || '';
export const CHECK_INTERVAL_MS=24*60*60*1000;
export const RETRY_INTERVAL_MS=15*60*1000;
function originOnly(value){if(!value)return '';const u=new URL(value);if(u.protocol!=='https:'||u.username||u.password||u.pathname!=='/'||u.search||u.hash)throw Error('Dictionary must use a public HTTPS origin');return u.origin;}
async function bounded(response,limit){
  const size=response.headers?.get('Content-Length');if(size!==null&&size!==undefined&&(!/^\d+$/u.test(size)||Number(size)>limit))throw Error('Dictionary download too large');
  if(!response.body?.getReader)throw Error('Dictionary stream unavailable');
  const reader=response.body.getReader();let total=0;const parts=[];
  try{for(;;){const {done,value}=await reader.read();if(done)break;total+=value.byteLength;if(total>limit)throw Error('Dictionary download too large');parts.push(value);}}finally{await reader.cancel().catch(()=>{});}
  const bytes=new Uint8Array(total);let offset=0;for(const part of parts){bytes.set(part,offset);offset+=part.byteLength;}return bytes;
}
export function createPublishedDictionary({origin=DICTIONARY_PUBLIC_ORIGIN,fetcher=globalThis.fetch,storage,crypto=globalThis.crypto,now=Date.now}={}){
  origin=originOnly(origin);let current=null,pending=null,nextCheck=0,loaded=false;
  const db=storage??createPublishedDictionaryStorage();
  const result=()=>current?{key:`${current.manifest.generation}:${current.manifest.sha256}`,manifest:{...current.manifest},options:current.options}:null;
  async function decode(row){try{const manifest=validateManifest(row?.manifest),options=await verifyRelease(manifest,row.bytes,crypto);return {manifest,bytes:row.bytes,checkedAt:Number.isFinite(row.checkedAt)?row.checkedAt:0,options};}catch{return null;}}
  async function fetchFile(path,limit,{manifest=false}={}){
    const response=await fetcher(`${origin}/${path}`,{method:'GET',credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',cache:manifest?'no-store':'default',signal:AbortSignal.timeout(15000)});
    if(manifest&&response.status===404){await response.body?.cancel?.().catch(()=>{});return null;}
    if(!response.ok)throw Error('Dictionary unavailable');return bounded(response,limit);
  }
  async function refresh(){
    if(!origin||!crypto?.subtle)return null;
    if(!loaded){loaded=true;try{current=await decode(await db.read(origin));}catch{/* use bundled base */}
      if(current&&current.checkedAt<=now()&&current.checkedAt>0)nextCheck=current.checkedAt+CHECK_INTERVAL_MS;}
    if(now()<nextCheck)return result();
    nextCheck=now()+RETRY_INTERVAL_MS;
    try{
      const raw=await fetchFile(MANIFEST_PATH,4096,{manifest:true});if(!raw)return result();
      const m=validateManifest(JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(raw)));
      if(current&&(m.generation<current.manifest.generation||(m.generation===current.manifest.generation&&!sameManifest(m,current.manifest))))return result();
      const bytes=sameManifest(m,current?.manifest)?current.bytes:await fetchFile(m.objectKey,Math.min(m.byteLength,RELEASE_LIMIT));
      const options=sameManifest(m,current?.manifest)?current.options:await verifyRelease(m,bytes,crypto);
      const row={manifest:m,bytes,checkedAt:now()};current={...row,options};
      try{const saved=await decode(await db.save(origin,row));if(saved&&saved.manifest.generation>m.generation)current=saved;}catch{/* in-memory verified fallback */}
      nextCheck=now()+CHECK_INTERVAL_MS;
    }catch{/* last verified release or bundled base; no server fallback */}
    return result();
  }
  return Object.freeze({get(){if(!pending)pending=refresh().finally(()=>{pending=null;});return pending;}});
}
let singleton;
export function getPublishedDictionary(){try{if(!singleton)singleton=createPublishedDictionary();return singleton.get();}catch{return Promise.resolve(null);}}
