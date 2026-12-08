import {prepareKhmerOptions} from '../khmer/khmerRules.js';
import {prepareEnglishOptions} from '../english/englishOptions.js';
export const MANIFEST_PATH='smart-dictionary/manifest.json';
export const RELEASE_LIMIT=8*1024*1024;
const fail=()=>{throw Error('Invalid published dictionary');};
function exact(value,keys){if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).length!==keys.length||keys.some(k=>!Object.hasOwn(value,k)))fail();}
export function validateManifest(m){
  exact(m,['schema','generation','releaseId','sha256','byteLength','objectKey']);
  if(m.schema!==1||!Number.isSafeInteger(m.generation)||m.generation<1||typeof m.releaseId!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/u.test(m.releaseId)||typeof m.sha256!=='string'||!/^[0-9a-f]{64}$/u.test(m.sha256)||!Number.isSafeInteger(m.byteLength)||m.byteLength<1||m.byteLength>RELEASE_LIMIT||m.objectKey!==`smart-dictionary/releases/${m.releaseId}/${m.sha256}.json`)fail();
  return {...m};
}
export function sameManifest(a,b){return Boolean(a&&b&&['schema','generation','releaseId','sha256','byteLength','objectKey'].every(k=>a[k]===b[k]));}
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
export async function verifyRelease(manifest,bytes,crypto=globalThis.crypto){
  const m=validateManifest(manifest);
  if(!(bytes instanceof Uint8Array)||bytes.byteLength!==m.byteLength||!crypto?.subtle)fail();
  const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
  if(hash!==m.sha256)fail();
  return validateRelease(JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes)));
}
// Published lists are authoritative. Preserve unrelated caller settings (e.g. maxIssues).
// Personal words are merged later by the unchanged localScanner.
export function publishedOptions(base={},published){if(!published)return base;return {...base,km:{...base.km,...published.km},en:{...base.en,...published.en}};}
