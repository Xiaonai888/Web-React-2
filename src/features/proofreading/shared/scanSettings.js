import {prepareKhmerOptions} from '../khmer/khmerRules.js';
import {prepareEnglishOptions} from '../english/englishOptions.js';
// Result-policy version 2 invalidates old local result caches, not dictionary releases.
export const SCAN_SCHEMA=2;
export const MAX_EP_LENGTH=250000;
export const MAX_SCAN_ISSUES=1000;
export const LANGUAGES=Object.freeze(['km','en']);
export function normalizeLanguages(input={}){
  if(!input||typeof input!=='object'||Array.isArray(input))throw Error('Invalid language settings');
  return {km:input.km===true,en:input.en===true};
}
export function prepareScanSettings(input={}){
  if(!input||typeof input!=='object'||Array.isArray(input))throw Error('Invalid scan settings');
  const languages=normalizeLanguages(input.languages);
  const maxIssues=input.maxIssues??MAX_SCAN_ISSUES;
  if(!Number.isInteger(maxIssues)||maxIssues<1||maxIssues>MAX_SCAN_ISSUES)throw Error('Invalid shared issue limit');
  const flags={spelling:input.spelling!==false,grammar:input.grammar!==false,unknown:input.unknown!==false,maxIssues};
  const options={};
  // Only enabled languages need validated data. Shared settings override language-local flags.
  if(languages.km)options.km=prepareKhmerOptions({...input.km,...flags});
  if(languages.en)options.en=prepareEnglishOptions({...input.en,...flags});
  return {languages,options,maxIssues,...flags};
}
export function validateEpisodeText(text){
  if(typeof text!=='string'||text.length>MAX_EP_LENGTH)throw Error(`Expected plain episode text up to ${MAX_EP_LENGTH} UTF-16 units`);
  return text;
}
