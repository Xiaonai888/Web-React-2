import {prepareKhmerOptions} from '../khmer/khmerRules.js';
import {prepareEnglishOptions} from '../english/englishOptions.js';
export const RELEASE_LIMIT=8*1024*1024;
const fail=()=>{throw Error('Invalid published dictionary');};
function exact(value,keys){if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).length!==keys.length||keys.some(k=>!Object.hasOwn(value,k)))fail();}
const isId=id=>typeof id==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/u.test(id);
const validGeneration=g=>Number.isSafeInteger(g)&&g>=0;
// Cache metadata: the digest detects local corruption; HTTPS + Supabase RPC establish source trust.
export function validateManifest(m){
  exact(m,['schema','generation','releaseId','sha256','byteLength']);
  if(m.schema!==1||!validGeneration(m.generation))fail();
  if(m.generation===0){if(m.releaseId!==null||m.sha256!==null||m.byteLength!==0)fail();}
  else if(!isId(m.releaseId)||typeof m.sha256!=='string'||!/^[0-9a-f]{64}$/u.test(m.sha256)||!Number.isSafeInteger(m.byteLength)||m.byteLength<1||m.byteLength>RELEASE_LIMIT)fail();
  return {...m};
}
export function sameManifest(a,b){return Boolean(a&&b&&['schema','generation','releaseId','sha256','byteLength'].every(k=>a[k]===b[k]));}
export function validateRelease(payload){
  exact(payload,['schema','km','en']);if(payload.schema!==1)fail();const out={};
  for(const l of ['km','en']){
    const p=payload[l];exact(p,['allowedWords','corrections','grammarRules']);
    for(const [k,max] of [['allowedWords',19000],['corrections',20000],['grammarRules',2000]])if(!Array.isArray(p[k])||p[k].length>max)fail();
    for(const w of p.allowedWords)if(typeof w!=='string'||w!==w.normalize('NFC'))fail();
    for(const [k,fields] of [['corrections',['wrong','correct','safe']],['grammarRules',['wrong','correct']]])for(const r of p[k]){
      exact(r,fields);if(typeof r.wrong!=='string'||typeof r.correct!=='string'||r.wrong!==r.wrong.normalize('NFC')||r.correct!==r.correct.normalize('NFC')||r.wrong===r.correct||(k==='corrections'&&typeof r.safe!=='boolean'))fail();
    }
    const checked=(l==='km'?prepareKhmerOptions:prepareEnglishOptions)(p),key=w=>l==='en'?w.toLowerCase():w;
    for(const items of [p.allowedWords,p.corrections.map(r=>r.wrong),p.grammarRules.map(r=>r.wrong)])if(new Set(items.map(key)).size!==items.length)fail();
    const allowed=new Set(p.allowedWords.map(key));if(p.corrections.some(r=>allowed.has(key(r.wrong))))fail();
    out[l]={allowedWords:checked.allowedWords,corrections:checked.corrections,grammarRules:checked.grammarRules.map(({wrong,correct})=>({wrong,correct}))};
  }
  return out;
}
export async function digestBytes(bytes,crypto=globalThis.crypto){
  if(!crypto?.subtle)fail();return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
}
export async function verifyRelease(manifest,bytes,crypto=globalThis.crypto){
  const m=validateManifest(manifest);
  if(!m.generation||!(bytes instanceof Uint8Array)||bytes.byteLength!==m.byteLength)fail();
  if(await digestBytes(bytes,crypto)!==m.sha256)fail();
  return validateRelease(JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes)));
}
export async function decodeSyncResponse(value,current,crypto=globalThis.crypto){
  const status=value?.status;
  if(!['empty','unchanged','updated'].includes(status))fail();
  exact(value,status==='updated'?['schema','generation','releaseId','status','payload']:['schema','generation','releaseId','status']);
  if(value.schema!==1||!validGeneration(value.generation))fail();
  const g=value.generation,id=value.releaseId,previous=current?.manifest;
  if(status==='empty'){
    if(g!==0||id!==null||(previous&&previous.generation>0))fail();
    return {manifest:validateManifest({schema:1,generation:0,releaseId:null,sha256:null,byteLength:0}),bytes:new Uint8Array(),options:null};
  }
  if(!g||!isId(id))fail();
  if(status==='unchanged'){
    if(!previous||previous.generation!==g||previous.releaseId!==id||!current.options)fail();
    return current;
  }
  if(previous&&g<=previous.generation)fail();
  const options=validateRelease(value.payload);
  const bytes=new TextEncoder().encode(JSON.stringify({schema:1,...options})+'\n');
  if(bytes.byteLength>RELEASE_LIMIT)fail();
  const manifest=validateManifest({schema:1,generation:g,releaseId:id,sha256:await digestBytes(bytes,crypto),byteLength:bytes.byteLength});
  return {manifest,bytes,options};
}
// Published lists are authoritative. Personal words are merged later by localScanner.
export function publishedOptions(base={},published){if(!published)return base;return {...base,km:{...base.km,...published.km},en:{...base.en,...published.en}};}
