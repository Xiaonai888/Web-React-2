// Developer-only real-data integration gate. Run from the Web-React-2 root with npm dependencies installed.
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {performance} from 'node:perf_hooks';
import {verifyKhmerAssets} from './verifyKhmerAssets.mjs';
import {ROOT} from './installSources.mjs';
import {runKhmerQuality} from './khmerQualityReport.mjs';
async function main(){
  const assets=await verifyKhmerAssets();
  const {build}=await import('vite');
  const outDir=await mkdtemp(join(tmpdir(),'shadow-khmer-'));
  try{
    // Vite transpiles the real vendor TypeScript and embeds the compiled JSON.
    await build({configFile:false,publicDir:false,logLevel:'warn',build:{outDir,emptyOutDir:true,minify:false,sourcemap:false,lib:{entry:join(ROOT,'khmerScanner.js'),formats:['es'],fileName:()=> 'scanner.mjs'},rollupOptions:{output:{inlineDynamicImports:true}}}});
    const savedFetch=globalThis.fetch;
    let attemptedRequests=0;
    globalThis.fetch=()=>{attemptedRequests++;throw Error('Network prohibited in local integration test');};
    try{
      const start=performance.now();
      const {loadKhmerScanner}=await import(pathToFileURL(join(outDir,'scanner.mjs')).href);
      const scanner=await loadKhmerScanner();
      const initMs=Math.round(performance.now()-start);
      const report=runKhmerQuality(scanner);
      console.log(JSON.stringify({assets,initMs,attemptedRequests,heapUsedBytes:process.memoryUsage().heapUsed,...report},null,2));
      if(report.failed||attemptedRequests)process.exitCode=1;
    }finally{globalThis.fetch=savedFetch;}
  }finally{await rm(outDir,{recursive:true,force:true});}
}
try{await main();}catch(e){console.error(e.stack||e.message);process.exitCode=1;}
