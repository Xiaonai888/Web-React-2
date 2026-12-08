// Developer/CI only. Verify real installed sources and the compiled asset without modifying them.
import {readFile} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {ROOT,gitBlobId} from './installSources.mjs';
import {SOURCES,DATA_SCHEMA} from './sourceManifest.mjs';
import {parseChuonNath,parseFrequency,parseVariants} from './compileDictionary.mjs';
export async function verifyKhmerAssets({root=ROOT}={}) {
  const sources=new Map();
  for (const item of SOURCES) {
    let bytes;
    try {bytes=await readFile(join(root,'vendor',item.destination));}
    catch(e){throw new Error(`Missing/unreadable source ${item.destination}. Run installSources.mjs first.`,{cause:e});}
    if(gitBlobId(bytes)!==item.sha)throw new Error(`Source hash mismatch: ${item.destination}`);
    sources.set(item.destination,bytes.toString('utf8'));
  }
  const prefix='aksara/public/dictionaries/';
  const expected={schema:DATA_SCHEMA,version:createHash('sha256').update(JSON.stringify({schema:DATA_SCHEMA,sources:SOURCES.map(x=>x.sha)})).digest('hex').slice(0,24),
    chuon:parseChuonNath(sources.get('chuon-nath/kh_dictionary_words.csv')),
    spelling:parseFrequency(sources.get(prefix+'km_symspell_dictionary.txt')),
    frequency:JSON.parse(sources.get(prefix+'km_frequency_dictionary.json')),
    tagger:JSON.parse(sources.get(prefix+'km_kcc_tagger.json')),
    variants:parseVariants(sources.get(prefix+'khmer-multiple-spellings.txt'))};
  if(expected.chuon.length<10000||expected.spelling.length<30000||Object.keys(expected.frequency).length<10000||!expected.tagger.weights||!expected.variants.length)throw new Error('Incomplete upstream dataset');
  let bytes;
  try{bytes=await readFile(join(root,'generated','khmer-data.json'));}catch(e){throw new Error('Missing compiled dictionary. Run compileDictionary.mjs after installing sources.',{cause:e});}
  if(JSON.stringify(JSON.parse(bytes.toString('utf8')))!==JSON.stringify(expected))throw new Error('Compiled dictionary does not match verified sources. Recompile before building.');
  return {version:expected.version,sourceFiles:SOURCES.length,chuonWords:expected.chuon.length,spellingEntries:expected.spelling.length,frequencyEntries:Object.keys(expected.frequency).length,variantGroups:expected.variants.length,compiledBytes:bytes.length};
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){try{console.log(JSON.stringify(await verifyKhmerAssets(),null,2));}catch(e){console.error(e.message);process.exitCode=1;}}
