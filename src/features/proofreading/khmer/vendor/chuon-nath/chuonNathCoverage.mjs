// Developer-only coverage gate; never import this Node module into the browser.
// Original headwords and IDs are retained separately from derived scanner forms.
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {dirname,join,resolve} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
const ROOT=dirname(fileURLToPath(import.meta.url));
export const KHMER_WORD=/^[\u1780-\u17D3\u17D7\u17DD\u200C\u200D]+$/u;
const HAS_LETTER=/[\u1780-\u17B3]/u;
const isWord=w=>KHMER_WORD.test(w)&&HAS_LETTER.test(w);
const normalize=w=>w.normalize('NFC').trim();
const hash=b=>createHash('sha256').update(b).digest('hex');
const blob=b=>createHash('sha1').update(`blob ${b.length}\0`).update(b).digest('hex');
const SOURCE_BLOBS={'kh_dictionary_words.csv':'4da27e5f0a09919c75d6e181e873f76aa4c79d0d','LICENSE':'8000a6faacf471c537530805ab29523c7732e11a','README.adoc':'30684b6fc71c93c9f5792252c675e7a083d9625f'};
const HEADWORDS_SHA256='7aeda5fffbdc21acada9b0aa59106be0e50de2d34c2a1c865787d39b4f46cab6';
export function parseOriginalWordList(raw){
  return raw.replace(/^\uFEFF/u,'').split(/\r?\n/u).filter(line=>line.length>0).map(line=>{
    if(line.startsWith('"')&&line.endsWith('"'))return line.slice(1,-1).replace(/""/gu,'"');
    return line;
  });
}
export function classifyHeadword(original){
  if(typeof original!=='string')throw TypeError('Expected original headword');
  const value=normalize(original);
  if(isWord(value))return {kind:'word',value};
  // The full CSV uses -- to mark bound forms, whereas the exported word list
  // replaces -- with commas. Do not accept these as standalone words blindly.
  if(/--|^-|-$/.test(value))return {kind:'bound',value};
  const withoutPunctuation=value.replace(/[!?,.។]+$/u,'').trim();
  if(isWord(withoutPunctuation))return {kind:'punctuated',value,form:withoutPunctuation};
  // Preserve original spaces, hyphens, abbreviations and all other entries.
  // Do not concatenate or split these into automatically accepted words.
  return {kind:'context',value};
}
export function prepareChuonNath(rows){
  const counts={word:0,punctuated:0,bound:0,context:0};
  const words=new Set(),punctuated=new Set(),bound=new Set(),context=new Set(),ids=new Set();
  for(const row of rows){
    assert(Array.isArray(row)&&row.length===2&&Number.isSafeInteger(row[0])&&row[0]>0&&!ids.has(row[0]),'Invalid or duplicate ID');
    ids.add(row[0]);const item=classifyHeadword(row[1]);counts[item.kind]++;
    if(item.kind==='word')words.add(item.value);
    else if(item.kind==='punctuated')punctuated.add(item.form);
    else if(item.kind==='bound')bound.add(item.value);
    else context.add(item.value);
  }
  const standalone=[...words].sort();
  // Derived punctuation-stripped forms are candidates for explicit review, not
  // mandatory correction targets. Exact source spelling remains authoritative.
  return {counts,standalone,punctuationCandidates:[...punctuated].sort(),boundForms:[...bound].sort(),contextEntries:[...context].sort()};
}
export async function verifyChuonNathCoverage({root=ROOT}={}){
  const files={};
  for(const [name,expected] of Object.entries(SOURCE_BLOBS)){
    const b=await readFile(join(root,name));assert.equal(blob(b),expected,`Source integrity: ${name}`);files[name]=b;
  }
  const extracted=await readFile(join(root,'chuon-nath-headwords.json'));
  assert.equal(hash(extracted),HEADWORDS_SHA256,'Headword extraction integrity');
  const doc=JSON.parse(extracted.toString('utf8'));assert.equal(doc.schema,1);assert.equal(doc.rows.length,17328);
  const source=parseOriginalWordList(files['kh_dictionary_words.csv'].toString('utf8'));assert.equal(source.length,doc.rows.length);
  for(let i=0;i<source.length;i++)assert.equal(source[i],doc.rows[i][1].replace(/--/gu,','),`Headword mismatch at row ${i+1}`);
  const data=prepareChuonNath(doc.rows);
  assert.equal(Object.values(data.counts).reduce((a,b)=>a+b,0),doc.rows.length);
  assert.equal(data.standalone.length,16632);
  assert(data.standalone.includes('កាក់ៗ'));
  assert(!data.standalone.includes('កម្ម--'));
  assert(data.boundForms.includes('កម្ម--'));
  assert(data.contextEntries.includes('តំណិះ ដំណៀល'));
  const previous=/^[\u1780-\u17D3\u17DD\u200C\u200D]+$/u;
  const previousSet=new Set(source.map(normalize).filter(w=>previous.test(w)));
  return {sourceRows:doc.rows.length,uniqueOriginalHeadwords:new Set(doc.rows.map(r=>r[1])).size,classifiedRows:data.counts,standaloneUnique:data.standalone.length,repetitionSignWords:data.standalone.filter(w=>w.includes('\u17D7')).length,additionalStandaloneComparedToBatch01:data.standalone.filter(w=>!previousSet.has(w)).length,punctuationCandidates:data.punctuationCandidates.length,boundForms:data.boundForms.length,contextEntries:data.contextEntries.length,sourceCommit:doc.source.commit,status:'PASS',data};
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){try{const {data,...report}=await verifyChuonNathCoverage();console.log(JSON.stringify(report,null,2));}catch(e){console.error(e.stack||e.message);process.exitCode=1;}}
