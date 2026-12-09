import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizeLocalSettings} from '../local/localSettings.js';
import {resetLocalPreferences,filterPersonalWords,NOTICE_DURATION_MS,dictionaryLabels,changePreference} from './dictionarySettingsModel.js';
import {readFile} from 'node:fs/promises';
test('local reset does not reset language, grammar, style or scan mode',()=>{
 const before=normalizeLocalSettings({languages:{km:true,en:true},grammar:false,style:'highlight',mode:'manual',remember:false,cacheResults:false});
 assert.deepEqual(resetLocalPreferences(before),{...before,remember:true,cacheResults:true});
 assert.equal(before.remember,false);
});
test('local draft update preserves main settings',()=>{const before=normalizeLocalSettings({languages:{km:true},style:'straight'});assert.deepEqual(changePreference(before,'cacheResults',false),{...before,cacheResults:false});});
test('personal word search supports Khmer, case insensitive English and NFC without changing saved words',()=>{const words=['លីណា','Lina','Cafe\u0301'];assert.deepEqual(filterPersonalWords(words,'លី'),['លីណា']);assert.deepEqual(filterPersonalWords(words,' LINA '),['Lina']);assert.deepEqual(filterPersonalWords(words,'Café'),['Cafe\u0301']);assert.deepEqual(filterPersonalWords(words,''),words);});
test('popup duration is between two and three seconds; subpage labels localized',()=>{assert.ok(NOTICE_DURATION_MS>=2000&&NOTICE_DURATION_MS<=3000);for(const locale of ['km','en'])for(const key of ['moreSettings','searchWords','localHint','scanCache','clearHint'])assert.ok(dictionaryLabels(locale)[key]);});
test('settings page navigation has three dedicated views, no disclosure sections or permanent action notice',async()=>{const source=await readFile(new URL('./DictionarySettingsPage.jsx',import.meta.url),'utf8');assert.doesNotMatch(source,/<details\b/);for(const page of ['personal','local','storage'])assert.match(source,new RegExp(`page==='${page}'`));assert.match(source,/setTimeout\(/);assert.match(source,/clearTimeout\(/);assert.match(source,/className="spd-notice-layer"/);assert.match(source,/\{dirty&&<p role="status"/);});
