// Local preferences only. Never store authentication tokens or manuscript text here.
export const LOCAL_SCHEMA = 1;
export const STYLES = Object.freeze(['wave','straight','highlight','none']);
export const MODES = Object.freeze(['episode','live','manual']);
export function accountScope(accountId) {
  if(typeof accountId !== 'string' || !accountId.trim() || accountId.length > 200 || /[\u0000-\u001f\u007f]/u.test(accountId)) throw Error('A stable account scope is required');
  return encodeURIComponent(accountId);
}
export function normalizeLocalSettings(value = {}) {
  if(!value || typeof value !== 'object' || Array.isArray(value)) value = {};
  return {schema:LOCAL_SCHEMA,languages:{km:value.languages?.km===true,en:value.languages?.en===true},spelling:value.spelling!==false,grammar:value.grammar!==false,unknown:value.unknown!==false,style:STYLES.includes(value.style)?value.style:'wave',mode:MODES.includes(value.mode)?value.mode:'episode',remember:value.remember!==false,cacheResults:value.cacheResults!==false};
}
export function browserStorage() {try{return globalThis.localStorage??null;}catch{return null;}}
// Memory fallback is per instance, not shared across accounts. Remember=false deletes saved settings.
export function createLocalSettings(accountId,{storage=browserStorage()}={}) {
  const key=`shadow.proofreading.settings.v1:${accountScope(accountId)}`;
  let value=normalizeLocalSettings();
  try{const raw=storage?.getItem(key);if(raw){const saved=JSON.parse(raw);if(saved?.schema===LOCAL_SCHEMA&&saved.remember!==false)value=normalizeLocalSettings(saved);}}catch{}
  function save(next){value=normalizeLocalSettings(next);let persisted=false;try{if(storage){if(value.remember)storage.setItem(key,JSON.stringify(value));else storage.removeItem(key);persisted=true;}}catch{}return {value:normalizeLocalSettings(value),persisted};}
  return Object.freeze({get:()=>normalizeLocalSettings(value),save,reset:()=>save({})});
}
