// Explicit developer-only installation. Never add this to runtime or to an
// automatic network-dependent postinstall. Normal preparation is offline.
import {installSources,ROOT} from '../khmer/installSources.mjs';
import {compileKhmerAssets} from './compileKhmerAssets.mjs';
import {verifyCompiledDictionary,REPO_ROOT} from './verifyDictionaryBuild.mjs';
import {inspectDictionaryDependencies} from './dictionaryDependencies.mjs';
try{
  const args=process.argv.slice(2);
  if(args.some(a=>a!=='--install-sources'))throw Error('Usage: node prepareDictionaryBuild.mjs [--install-sources]');
  if(args.includes('--install-sources'))await installSources({root:ROOT});
  const compiled=await compileKhmerAssets();
  await verifyCompiledDictionary();
  console.log(JSON.stringify({compiled,dependencies:await inspectDictionaryDependencies(REPO_ROOT)},null,2));
  console.log('Assets prepared; runtime release gate and production build still required.');
}catch(e){console.error(e.stack||e.message);process.exitCode=1;}
