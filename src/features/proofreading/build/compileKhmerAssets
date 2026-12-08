// Node/build only. The browser must never import this module.
import {createHash} from 'node:crypto';
import {mkdir,readFile,writeFile,rename,rm} from 'node:fs/promises';
import {join,dirname,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {ROOT,gitBlobId} from '../khmer/installSources.mjs';
import {SOURCES,DATA_SCHEMA} from '../khmer/sourceManifest.mjs';
import {verifyChuonNathCoverage,KHMER_WORD} from '../khmer/vendor/chuon-nath/chuonNathCoverage.mjs';

const letter=/[\u1780-\u17B3]/u;
export const normalizeWord=w=>String(w).normalize('NFC').trim();
export const isWord=w=>typeof w==='string'&&KHMER_WORD.test(w)&&letter.test(w);
const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
export const ASSET_PATH='generated/khmer-data.json';
export const COMPILER_VERSION=2;

export function parseSpelling(text){
  const words=new Map();
  for(const line of text.split(/\r?\n/u)){
    const [raw='',count='',...extra]=line.trim().split(/\s+/u);
    const word=normalizeWord(raw),n=Number(count);
    if(extra.length||!isWord(word)||!Number.isSafeInteger(n)||n<1)continue;
    words.set(word,Math.max(n,words.get(word)||0));
  }
  return [...words].sort(([a],[b])=>a<b?-1:a>b?1:0);
}
export function parseVariants(text){
  const seen=new Set(),result=[];
  for(const line of text.split(/\r?\n/u)){
    if(!line.trim()||line.trim().startsWith('#'))continue;
    const words=[...new Set(line.split('=').map(normalizeWord))];
    if(words.length<2||!words.every(isWord))continue;
    const k=JSON.stringify(words);if(!seen.has(k)){seen.add(k);result.push(words);}
  }
  return result;
}
export function parseFrequency(text){
  const source=JSON.parse(text);
  if(!source||typeof source!=='object'||Array.isArray(source))throw Error('Invalid frequency dictionary');
  const map=new Map();
  for(const [raw,n] of Object.entries(source)){
    const w=normalizeWord(raw);
    if(isWord(w)&&Number.isSafeInteger(n)&&n>0)map.set(w,Math.max(n,map.get(w)||0));
  }
  return Object.fromEntries([...map].sort(([a],[b])=>a<b?-1:a>b?1:0));
}
export async function readVerifiedInputs(root=ROOT){
  const sources=new Map();
  for(const item of SOURCES){
    const bytes=await readFile(join(root,'vendor',item.destination)).catch(e=>{throw Error(`Missing source: ${item.destination}. Run prepareDictionaryBuild.mjs --install-sources`,{cause:e});});
    if(gitBlobId(bytes)!==item.sha)throw Error(`Source hash mismatch: ${item.destination}`);
    sources.set(item.destination,bytes.toString('utf8'));
  }
  return sources;
}
export function makeKhmerAsset({coverage,spellingText,frequencyText,taggerText,variantsText}){
  const chuon=[...new Set(coverage.data.standalone)].sort();
  if(chuon.length!==coverage.standaloneUnique||chuon.length!==16632||!chuon.every(isWord)||!chuon.includes('កាក់ៗ')||chuon.includes('កម្ម--'))throw Error('Chuon Nath coverage mismatch');
  const spelling=parseSpelling(spellingText),frequency=parseFrequency(frequencyText),variants=parseVariants(variantsText),tagger=JSON.parse(taggerText);
  if(spelling.length<30000||Object.keys(frequency).length<10000||!variants.length||!Number.isInteger(tagger?.version)||!tagger.weights||Array.isArray(tagger.weights)||Object.keys(tagger.weights).length<100||!Object.values(tagger.weights).every(Number.isFinite))throw Error('Incomplete Aksara data');
  // Bound forms and context entries remain in the verified vendor source. They
  // are not automatically accepted as standalone words or correction rules.
  const payload={schema:DATA_SCHEMA,compilerVersion:COMPILER_VERSION,chuon,spelling,frequency,tagger,variants};
  const version=digest(JSON.stringify(payload)).slice(0,24);
  return {...payload,version};
}
export async function buildKhmerAsset({root=ROOT}={}){
  const sources=await readVerifiedInputs(root);
  const coverage=await verifyChuonNathCoverage({root:join(root,'vendor','chuon-nath')});
  const prefix='aksara/public/dictionaries/';
  return makeKhmerAsset({coverage,spellingText:sources.get(prefix+'km_symspell_dictionary.txt'),frequencyText:sources.get(prefix+'km_frequency_dictionary.json'),taggerText:sources.get(prefix+'km_kcc_tagger.json'),variantsText:sources.get(prefix+'khmer-multiple-spellings.txt')});
}
export async function compileKhmerAssets({root=ROOT}={}){
  const data=await buildKhmerAsset({root});
  const path=join(root,ASSET_PATH),tmp=`${path}.${process.pid}.tmp`;
  await mkdir(dirname(path),{recursive:true});
  try{await writeFile(tmp,JSON.stringify(data)+'\n',{flag:'wx'});await rename(tmp,path);}finally{await rm(tmp,{force:true});}
  return {version:data.version,chuonWords:data.chuon.length,repetitionSignWords:data.chuon.filter(w=>w.includes('ៗ')).length,spellingEntries:data.spelling.length,frequencyEntries:Object.keys(data.frequency).length,variantGroups:data.variants.length};
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){try{console.log(JSON.stringify(await compileKhmerAssets(),null,2));}catch(e){console.error(e.message);process.exitCode=1;}}
