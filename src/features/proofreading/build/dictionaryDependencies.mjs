// A plan for the existing package.json / package-lock.json edit. No package
// is installed or fetched by this module, and no runtime CDN is configured.
import {readFile} from 'node:fs/promises';
import {join} from 'node:path';
export const REQUIRED_DEPENDENCIES=Object.freeze({'harper.js':'2.4.0'});
export const REQUIRED_NODE_MAJOR=20;
export async function inspectDictionaryDependencies(repoRoot){
  const pkg=JSON.parse(await readFile(join(repoRoot,'package.json'),'utf8'));
  const lock=JSON.parse(await readFile(join(repoRoot,'package-lock.json'),'utf8').catch(e=>{if(e.code==='ENOENT')return '{}';throw e;}));
  const issues=[];
  if(Number(process.versions.node.split('.')[0])<REQUIRED_NODE_MAJOR)issues.push('Node 20 or newer is required');
  for(const [name,version] of Object.entries(REQUIRED_DEPENDENCIES)){
    if(pkg.dependencies?.[name]!==version)issues.push(`package.json: add exact dependency ${name}@${version}`);
    if(lock.packages?.['']?.dependencies?.[name]!==version||lock.packages?.[`node_modules/${name}`]?.version!==version)issues.push(`package-lock.json: regenerate lock for ${name}@${version}`);
  }
  if(!pkg.devDependencies?.vite&&!pkg.dependencies?.vite)issues.push('Existing Vite dependency missing');
  return {ok:issues.length===0,issues};
}
