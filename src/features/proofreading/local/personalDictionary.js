import {accountScope,browserStorage} from './localSettings.js';
import {prepareKhmerOptions} from '../khmer/khmerRules.js';
import {prepareEnglishOptions} from '../english/englishOptions.js';
export const MAX_PERSONAL_WORDS=1000; // per language, across both lists
const LANG=['km','en'];
const normalizers={km:prepareKhmerOptions,en:prepareEnglishOptions};
function checkWord(language,word){if(!LANG.includes(language))throw Error('Unknown dictionary language');return normalizers[language]({allowedWords:[word]}).allowedWords[0];}
function canonical(language,word){return language==='en'?word.toLowerCase():word;}
function blank(){return {schema:1,km:{words:[],ignored:[]},en:{words:[],ignored:[]}};}
function sanitize(data){const result=blank();if(data?.schema!==1)return result;for(const l of LANG){const seen=new Set();for(const field of ['words','ignored']){for(const raw of Array.isArray(data[l]?.[field])?data[l][field].slice(0,MAX_PERSONAL_WORDS):[]){if(seen.size>=MAX_PERSONAL_WORDS)break;try{const w=checkWord(l,raw),k=canonical(l,w);if(!seen.has(k)){seen.add(k);result[l][field].push(w);}}catch{}}result[l][field].sort();}}return result;}
export function createPersonalDictionary(accountId,{storage=browserStorage()}={}){
  const key=`shadow.proofreading.personal.v1:${accountScope(accountId)}`;let data=blank();
  try{data=sanitize(JSON.parse(storage?.getItem(key)||'null'));}catch{}
  const get=()=>sanitize(data);
  function commit(next){data=sanitize(next);let persisted=false;try{if(storage){storage.setItem(key,JSON.stringify(data));persisted=true;}}catch{}return {value:get(),persisted};}
  function add(language,word,field='words'){
    if(!['words','ignored'].includes(field))throw Error('Invalid word list');const w=checkWord(language,word),k=canonical(language,w),next=get(),lists=next[language];
    for(const f of ['words','ignored'])lists[f]=lists[f].filter(x=>canonical(language,x)!==k);
    if(lists.words.length+lists.ignored.length>=MAX_PERSONAL_WORDS)throw Error('Personal dictionary limit reached');lists[field].push(w);return commit(next);
  }
  function remove(language,word){const k=canonical(language,checkWord(language,word)),next=get();for(const f of ['words','ignored'])next[language][f]=next[language][f].filter(x=>canonical(language,x)!==k);return commit(next);}
  return Object.freeze({get,add,ignore:(l,w)=>add(l,w,'ignored'),remove,clear:()=>commit(blank())});
}
// Both allowed and ignored words suppress spelling warnings; grammar remains a separate check.
// Validate the combined options with the same validators used by the workers later.
export function mergePersonalOptions(input={},personal){const data=sanitize(personal),out={...input};for(const l of LANG){const base=input[l]??{},existing=base.allowedWords??[];if(!Array.isArray(existing))throw Error('Invalid allowed words');out[l]={...base,allowedWords:[...new Set([...existing,...data[l].words,...data[l].ignored])]};}return out;}
