// Fail-closed release gate. Run after the existing runtime and package edits.
import {readFile,mkdtemp,rm} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {tmpdir} from 'node:os';
import {pathToFileURL} from 'node:url';
import {ROOT} from '../khmer/installSources.mjs';
import {ASSET_PATH,buildKhmerAsset} from './compileKhmerAssets.mjs';
import {inspectDictionaryDependencies} from './dictionaryDependencies.mjs';
import {createKhmerEngine} from '../khmer/khmerEngine.js';
import {prepareKhmerOptions} from '../khmer/khmerRules.js';
import {runKhmerQuality} from '../khmer/khmerQualityReport.mjs';
import {loadBundledEnglishEngine} from '../english/englishEngine.js';
export const REPO_ROOT=resolve(ROOT,'../../../..');
export async function verifyCompiledDictionary({root=ROOT}={}){
  const expected=await buildKhmerAsset({root});
  const actual=JSON.parse(await readFile(join(root,ASSET_PATH),'utf8'));
  if(JSON.stringify(actual)!==JSON.stringify(expected))throw Error('Compiled asset differs from verified source; recompile with Batch 12');
  return {version:expected.version,chuonWords:expected.chuon.length};
}
export function verifyRuntimeCoverage(){
  // Exercise actual engine and settings validation. An isolated source word is
  // enough to detect the previous U+17D7 filter without a segmentation guess.
  const word='កាក់ៗ';
  class Breaker{getSegments(t){return [t];}isKnownWord(){return false;}}
  class Spell{createDictionaryEntry(){}lookup(){return [];}}
  const engine=createKhmerEngine({data:{schema:1,version:'gate',chuon:[word],spelling:[],frequency:{},variants:[]},KhmerBreaker:Breaker,SymSpell:Spell,Verbosity:{CLOSEST:1}});
  if(engine.wordCount!==1||engine.scan(word).issues.length)throw Error('Khmer runtime filter excludes repetition-sign words; replace khmerEngine.js before release');
  if(!prepareKhmerOptions({allowedWords:[word]}).allowedWords.includes(word))throw Error('Khmer rules filter excludes repetition-sign words');
  return true;
}
// Harper 2.4.0 binaryInlined is an embedded WASM data URL, not a network
// request. Serve exactly that package's bytes in memory during initialization.
// All other fetches, including during scans, must still fail closed.
export function createNativeFetchGuard(){
  let allowedUrl=null,networkAttempts=0,localWasmLoads=0;
  const prefix=/^data:application\/(?:wasm|octet-stream);base64,/u;
  function allowHarper(binary){
    const url=typeof binary?.url==='string'?binary.url:binary?.url?.href;
    if(typeof url!=='string'||!prefix.test(url)||url.length>128*1024*1024)throw Error('Harper binary is not a bundled WASM data URL');
    allowedUrl=url;
  }
  async function fetchLocal(input,init){
    const url=typeof input==='string'?input:input instanceof URL?input.href:input?.url;
    const method=String(init?.method??input?.method??'GET').toUpperCase();
    if(allowedUrl===null||url!==allowedUrl||method!=='GET'||init?.body!=null){
      networkAttempts++;throw Error('Network forbidden during native scanner gate');
    }
    const bytes=Buffer.from(url.slice(url.indexOf(',')+1),'base64');
    if(bytes.length<8||bytes.subarray(0,8).toString('hex')!=='0061736d01000000')throw Error('Invalid bundled Harper WASM header');
    localWasmLoads++;
    return new Response(bytes,{headers:{'Content-Type':'application/wasm'}});
  }
  return Object.freeze({allowHarper,seal(){allowedUrl=null;},fetch:fetchLocal,
    report:()=>({networkAttempts,localWasmLoads})});
}
export async function runNativeEngineGate(){
  const dir=await mkdtemp(join(tmpdir(),'shadow-dictionary-'));
  let english;const fetchOriginal=globalThis.fetch,guard=createNativeFetchGuard();
  try{
    const {build}=await import('vite');
    await build({configFile:false,publicDir:false,logLevel:'warn',build:{outDir:dir,emptyOutDir:true,minify:false,lib:{entry:join(ROOT,'khmerScanner.js'),formats:['es'],fileName:()=> 'scanner.mjs'},rollupOptions:{output:{inlineDynamicImports:true}}}});
    globalThis.fetch=guard.fetch;
    const {loadKhmerScanner}=await import(pathToFileURL(join(dir,'scanner.mjs')).href);
    const scanner=await loadKhmerScanner(),khmer=runKhmerQuality(scanner);
    if(khmer.failed)throw Error(`Khmer regression gate failed: ${JSON.stringify(khmer.cases.filter(c=>c.status==='failed'))}`);
    const {binaryInlined}=await import('harper.js/binaryInlined');
    guard.allowHarper(binaryInlined);
    // The loader initializes the actual bundled Harper engine, not a fixture.
    try{english=await loadBundledEnglishEngine();}finally{guard.seal();}
    const text='ខ្មែរ 🙂 I recieve a letter. This is a example.';
    const result=await english.scan(text);
    const diagnostic=JSON.stringify(result.issues.map(({kind,original,suggestions,message,start,end})=>({kind,original,suggestions,message,start,end})));
    const isArticle=x=>x.kind==='grammar'&&x.original==='a'&&x.message==='Incorrect indefinite article.'&&x.suggestions.includes('an');
    if(!result.issues.some(x=>x.original.toLowerCase()==='recieve'&&x.kind==='spelling'&&x.suggestions.includes('receive'))||!result.issues.every(x=>text.slice(x.start,x.end)===x.original))throw Error(`Native Harper spelling or offset gate failed: ${diagnostic}`);
    if(!result.issues.some(isArticle))throw Error(`Native Harper grammar classification gate failed: ${diagnostic}`);
    const grammarOnly=await english.scan(text,{spelling:false,grammar:true,unknown:false});
    if(!grammarOnly.issues.some(isArticle)||grammarOnly.issues.some(x=>x.kind!=='grammar'))throw Error(`Native Harper grammar-only gate failed: ${JSON.stringify(grammarOnly.issues)}`);
    const spellingOnly=await english.scan(text,{spelling:true,grammar:false,unknown:false});
    if(!spellingOnly.issues.some(x=>x.kind==='spelling'&&x.original==='recieve'&&x.suggestions.includes('receive'))||spellingOnly.issues.some(x=>x.kind!=='spelling'))throw Error(`Native Harper spelling-only gate failed: ${JSON.stringify(spellingOnly.issues)}`);
    await english.dispose();english=null;
    const {networkAttempts,localWasmLoads}=guard.report();
    if(networkAttempts)throw Error(`Unexpected network fetch attempts: ${networkAttempts}`);
    return {khmer,englishIssues:result.issues.length,networkAttempts,localWasmLoads};
  }finally{guard.seal();try{await english?.dispose();}finally{globalThis.fetch=fetchOriginal;await rm(dir,{recursive:true,force:true});}}
}
export async function verifyDictionaryBuild(){
  const assets=await verifyCompiledDictionary();
  const deps=await inspectDictionaryDependencies(REPO_ROOT);
  if(!deps.ok)throw Error(deps.issues.join('\n'));
  verifyRuntimeCoverage();
  return {assets,...await runNativeEngineGate()};
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){try{console.log(JSON.stringify(await verifyDictionaryBuild(),null,2));}catch(e){console.error(e.stack||e.message);process.exitCode=1;}}
