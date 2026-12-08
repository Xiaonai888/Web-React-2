import {createKhmerClient} from '../khmer/khmerClient.js';
import {createEnglishClient} from '../english/englishClient.js';
import {LANGUAGES,normalizeLanguages,prepareScanSettings,validateEpisodeText} from './scanSettings.js';
import {combineScanResults} from './scanResults.js';
export class ScanCancelledError extends Error{constructor(){super('Scan superseded or cancelled');this.name='ScanCancelledError';}}
// No server calls. First init loads locally bundled worker assets. Keep completed workers
// warm; only create a worker for enabled languages. Never deliver stale results.
export function createSharedScanner({factories={km:createKhmerClient,en:createEnglishClient}}={}){
  const clients=new Map();let languages=normalizeLanguages(),generation=0,active=false,disposed=false;
  function ensureOpen(){if(disposed)throw Error('Shared scanner disposed');}
  function getClient(language){if(!clients.has(language))clients.set(language,factories[language]());return clients.get(language);}
  function stopClient(language){const client=clients.get(language);clients.delete(language);client?.dispose();}
  function cancel(){generation++;if(active){for(const language of clients.keys())stopClient(language);}active=false;}
  function setLanguages(next){ensureOpen();next=normalizeLanguages(next);if(LANGUAGES.some(l=>next[l]!==languages[l]))cancel();languages=next;for(const language of clients.keys())if(!languages[language])stopClient(language);}
  function start(next){setLanguages(next);if(active)cancel();active=true;return ++generation;}
  function assertCurrent(id){if(id!==generation||disposed)throw new ScanCancelledError();}
  async function run(next,task){const id=start(next);const entries={};try{
    // Sequential to avoid simultaneous cold initialization CPU spikes on phones.
    for(const language of LANGUAGES){assertCurrent(id);if(!languages[language])continue;
      try{entries[language]={result:await task(getClient(language),language)};}catch(e){assertCurrent(id);entries[language]={error:String(e?.message||e).slice(0,300)};stopClient(language);}
      assertCurrent(id);
    }
    return entries;
  }finally{if(id===generation)active=false;}}
  return Object.freeze({
    setLanguages,
    async init(input){return run(normalizeLanguages(input),(client)=>client.init());},
    async scan(text,input){ensureOpen();validateEpisodeText(text);const settings=prepareScanSettings(input);const entries=await run(settings.languages,(client,language)=>client.scan(text,settings.options[language]));return combineScanResults(text,settings,entries);},
    cancel,
    dispose(){if(disposed)return;cancel();disposed=true;for(const language of clients.keys())stopClient(language);},
  });
}
