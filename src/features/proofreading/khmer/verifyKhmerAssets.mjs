// Developer/CI only. The compiler and verifier must use identical data and version logic.
import {readFile} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {ROOT} from './installSources.mjs';
import {SOURCES} from './sourceManifest.mjs';
import {buildKhmerAsset,ASSET_PATH} from '../build/compileKhmerAssets.mjs';
export async function verifyKhmerAssets({root=ROOT}={}){
  let expected;
  try{expected=await buildKhmerAsset({root});}
  catch(e){throw Error(`Cannot verify source data. Run installSources.mjs first if sources are missing. ${e.message}`,{cause:e});}
  let bytes;
  try{bytes=await readFile(join(root,ASSET_PATH));}
  catch(e){throw Error('Missing compiled dictionary. Run compileDictionary.mjs after installing sources.',{cause:e});}
  if(JSON.stringify(JSON.parse(bytes.toString('utf8')))!==JSON.stringify(expected))throw Error('Compiled dictionary does not match verified sources. Recompile before building.');
  return {version:expected.version,sourceFiles:SOURCES.length,chuonWords:expected.chuon.length,spellingEntries:expected.spelling.length,frequencyEntries:Object.keys(expected.frequency).length,variantGroups:expected.variants.length,compiledBytes:bytes.length};
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
  try{console.log(JSON.stringify(await verifyKhmerAssets(),null,2));}catch(e){console.error(e.message);process.exitCode=1;}
}
