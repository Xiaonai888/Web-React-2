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
export async function runNativeEngineGate(){
  const dir=await mkdtemp(join(tmpdir(),'shadow-dictionary-'));
  let english,networkAttempts=0;const fetchOriginal=globalThis.fetch;
  try{
    const {build}=await import('vite');
    await build({configFile:false,publicDir:false,logLevel:'warn',build:{outDir:dir,emptyOutDir:true,minify:false,lib:{entry:join(ROOT,'khmerScanner.js'),formats:['es'],fileName:()=> 'scanner.mjs'},rollupOptions:{output:{inlineDynamicImports:true}}}});
    globalThis.fetch=()=>{networkAttempts++;throw Error('Network forbidden during native scanner gate');};
    const {loadKhmerScanner}=await import(pathToFileURL(join(dir,'scanner.mjs')).href);
    const scanner=await loadKhmerScanner(),khmer=runKhmerQuality(scanner);
    if(khmer.failed)throw Error(`Khmer regression gate failed: ${JSON.stringify(khmer.cases.filter(c=>c.status==='failed'))}`);
    english=await loadBundledEnglishEngine();
    const text='ខ្មែរ 🙂 I recieve a letter. This is a example.';
    const result=await english.scan(text);
    if(!result.issues.some(x=>x.original.toLowerCase()==='recieve'&&x.suggestions.includes('receive'))||!result.issues.every(x=>text.slice(x.start,x.end)===x.original))throw Error('Native Harper spelling or offset gate failed');
    if(!result.issues.some(x=>x.kind==='grammar'&&x.suggestions.length))throw Error('Native Harper grammar classification gate failed');
    if(networkAttempts)throw Error(`Unexpected fetch attempts: ${networkAttempts}`);
    return {khmer,englishIssues:result.issues.length,networkAttempts};
  }finally{globalThis.fetch=fetchOriginal;try{await english?.dispose();}finally{await rm(dir,{recursive:true,force:true});}}
}
export async function verifyDictionaryBuild(){
  const assets=await verifyCompiledDictionary();
  const deps=await inspectDictionaryDependencies(REPO_ROOT);
  if(!deps.ok)throw Error(deps.issues.join('\n'));
  verifyRuntimeCoverage();
  return {assets,...await runNativeEngineGate()};
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){try{console.log(JSON.stringify(await verifyDictionaryBuild(),null,2));}catch(e){console.error(e.stack||e.message);process.exitCode=1;}}
