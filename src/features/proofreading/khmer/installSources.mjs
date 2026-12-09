// Developer-only setup: node src/features/proofreading/khmer/installSources.mjs
// No API keys, no npm postinstall, no execution of downloaded code.
import {createHash} from 'node:crypto';
import {mkdir, readFile, writeFile, link, rm, mkdtemp} from 'node:fs/promises';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {dirname, join, resolve} from 'node:path';
import {SOURCES} from './sourceManifest.mjs';
export const ROOT = dirname(fileURLToPath(import.meta.url));
const MAX_SOURCE_BYTES = 32*1024*1024;
export const gitBlobId = bytes => createHash('sha1').update(`blob ${bytes.length}\0`).update(bytes).digest('hex');
const valid = (bytes, item) => gitBlobId(bytes) === item.sha;
function verifySourceBytes(value,item) {
  if (!(value instanceof Uint8Array) || value.byteLength > MAX_SOURCE_BYTES) throw Error('unexpected source size or type');
  // Own a private copy so bytes cannot be changed by an injected downloader
  // between verification and persistence.
  const bytes=Buffer.from(value);
  if(!valid(bytes,item)) throw Error(`Source integrity failure: ${item.path}`);
  return bytes;
}
async function readBoundedResponse(response) {
  const length=Number(response.headers.get('content-length'));
  if(length>MAX_SOURCE_BYTES) throw Error('unexpected source size');
  if(!response.body) throw Error('missing response body');
  const reader=response.body.getReader();
  const chunks=[];let total=0;
  try {
    for (;;) {
      const {done,value}=await reader.read();
      if(done) break;
      total+=value.byteLength;
      if(total>MAX_SOURCE_BYTES) throw Error('unexpected source size');
      chunks.push(Buffer.from(value));
    }
    return Buffer.concat(chunks,total);
  } catch(error) {await reader.cancel().catch(()=>{});throw error;}
  finally {reader.releaseLock();}
}
async function download(item) {
  const urls = [
    `https://raw.githubusercontent.com/${item.repo}/main/${item.path}`,
    `https://api.github.com/repos/${item.repo}/git/blobs/${item.sha}`,
  ];
  const errors = [];
  for (const [i,url] of urls.entries()) {
    try {
      const response = await fetch(url,{headers:{Accept:i ? 'application/vnd.github.raw+json':'application/octet-stream'},redirect:'error',signal:AbortSignal.timeout(90000)});
      if (!response.ok) throw Error(`HTTP ${response.status}`);
      const bytes = await readBoundedResponse(response);
      if (valid(bytes,item)) return bytes;
      if (i) {
        const obj = JSON.parse(bytes.toString('utf8'));
        if (obj.encoding === 'base64' && typeof obj.content === 'string') {
          const decoded = Buffer.from(obj.content,'base64');
          if (decoded.length <= MAX_SOURCE_BYTES && valid(decoded,item)) return decoded;
        }
      }
      throw Error('Git blob hash mismatch; source changed or response invalid');
    } catch(e) { errors.push(e.message); }
  }
  throw Error(`${item.repo}/${item.path}: ${errors.join(' | ')}`);
}
export async function installSources({root=ROOT, downloader=download}={}) {
  const vendor=join(root,'vendor');
  let count=0;
  for(const item of SOURCES) {
    const file=join(vendor,item.destination);
    const existing=await readFile(file).catch(e=>{if(e.code==='ENOENT')return null;throw e;});
    if(existing && valid(existing,item)) {count++;continue;}
    if(existing) throw Error(`Existing source differs from manifest: ${file}. Preserve it and remove/rename manually before retrying.`);
    const bytes=verifySourceBytes(await downloader(item),item);
    await mkdir(dirname(file),{recursive:true});
    const stage=await mkdtemp(join(dirname(file),'.source-stage-'));
    const tmp=join(stage,'verified-source');
    try {
      await writeFile(tmp,bytes,{flag:'wx'});
      // Atomically publish without replacing an existing source, even if
      // another installation finishes while this download is in progress.
      try {await link(tmp,file);}
      catch(e) {
        if(e.code!=='EEXIST') throw e;
        const current=await readFile(file);
        if(!valid(current,item)) throw Error(`Existing source differs from manifest: ${file}`);
      }
    } finally {await rm(stage,{recursive:true,force:true});}
    console.log(`Verified ${item.destination}`);count++;
  }
  console.log(`Verified ${count}/${SOURCES.length} source files; original licenses retained.`);
  return count;
}
if(process.argv[1] && pathToFileURL(resolve(process.argv[1])).href===import.meta.url) {
  try {await installSources();const {compileDictionary}=await import('./compileDictionary.mjs');await compileDictionary();}
  catch(e){console.error(e.message);process.exitCode=1;}
}
