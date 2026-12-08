// Compatibility entry point for Batch 01. Batch 12 is the single authoritative compiler.
import {resolve,join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {readFile} from 'node:fs/promises';
import {ROOT} from './installSources.mjs';
import {parseOriginalWordList} from './vendor/chuon-nath/chuonNathCoverage.mjs';
import {normalizeWord,isWord,parseSpelling,parseVariants,compileKhmerAssets,ASSET_PATH} from '../build/compileKhmerAssets.mjs';
export {normalizeWord,parseVariants};
export function parseChuonNath(csv){
  return [...new Set(parseOriginalWordList(csv).map(normalizeWord).filter(isWord))].sort();
}
// Preserve the old public parser's insertion order for callers; production uses Batch 12.
export function parseFrequency(raw){
  const parsed=new Map(parseSpelling(raw));
  const result=new Map();
  for(const line of raw.split(/\r?\n/u)){
    const word=normalizeWord(line.trim().split(/\s+/u)[0]||'');
    if(parsed.has(word))result.set(word,parsed.get(word));
  }
  return [...result];
}
export async function compileDictionary({root=ROOT}={}){
  await compileKhmerAssets({root});
  return JSON.parse(await readFile(join(root,ASSET_PATH),'utf8'));
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
  try{const data=await compileDictionary();console.log(`Compiled ${data.chuon.length} Chuon Nath words; version ${data.version}`);}
  catch(e){console.error(e.message);process.exitCode=1;}
}
