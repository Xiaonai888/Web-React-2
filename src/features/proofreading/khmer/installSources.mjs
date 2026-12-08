// Developer-only setup: node src/features/proofreading/khmer/installSources.mjs
// No API keys, no npm postinstall, no execution of downloaded code.
import {createHash} from 'node:crypto';
import {mkdir, readFile, writeFile, rename, rm} from 'node:fs/promises';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {dirname, join, resolve} from 'node:path';
import {SOURCES} from './sourceManifest.mjs';
export const ROOT = dirname(fileURLToPath(import.meta.url));
export const gitBlobId = bytes => createHash('sha1').update(`blob ${bytes.length}\0`).update(bytes).digest('hex');
const valid = (bytes, item) => gitBlobId(bytes) === item.sha;
async function download(item) {
  const urls = [
    `https://raw.githubusercontent.com/${item.repo}/main/${item.path}`,
    `https://api.github.com/repos/${item.repo}/git/blobs/${item.sha}`,
  ];
  const errors = [];
  for (const [i,url] of urls.entries()) {
    try {
      const response = await fetch(url,{headers:{Accept:i ? 'application/vnd.github.raw+json':'application/octet-stream'},signal:AbortSignal.timeout(90000)});
      if (!response.ok) throw Error(`HTTP ${response.status}`);
      const bytes = Buffer.from(await response.arrayBuffer());
      if (bytes.length > 32*1024*1024) throw Error('unexpected source size');
      if (valid(bytes,item)) return bytes;
      if (i) {
        const obj = JSON.parse(bytes.toString('utf8'));
        if (obj.encoding === 'base64' && typeof obj.content === 'string') {
          const decoded = Buffer.from(obj.content,'base64');
          if (valid(decoded,item)) return decoded;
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
    const bytes=await downloader(item);
    if(!valid(bytes,item)) throw Error(`Source integrity failure: ${item.path}`);
    await mkdir(dirname(file),{recursive:true});
    const tmp=`${file}.${process.pid}.tmp`;
    try {await writeFile(tmp,bytes,{flag:'wx'});await rename(tmp,file);} finally {await rm(tmp,{force:true});}
    console.log(`Verified ${item.destination}`);count++;
  }
  console.log(`Verified ${count}/${SOURCES.length} source files; original licenses retained.`);
  return count;
}
if(process.argv[1] && pathToFileURL(resolve(process.argv[1])).href===import.meta.url) {
  try {await installSources();const {compileDictionary}=await import('./compileDictionary.mjs');await compileDictionary();}
  catch(e){console.error(e.message);process.exitCode=1;}
}
