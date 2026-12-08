import test from 'node:test';
import assert from 'node:assert/strict';
import {createKhmerEngine} from './khmerEngine.js';
import {parseChuonNath,parseFrequency,parseVariants} from './compileDictionary.mjs';
import {gitBlobId} from './installSources.mjs';
import {SOURCES} from './sourceManifest.mjs';
class FakeBreaker {
  constructor(){}
  getSegments(t){return t==='បានបាន'?['បាន','បាន']:[t];}
  isKnownWord(){return false;}
}
class FakeSymSpell {createDictionaryEntry(){} lookup(w){return w==='ទូរសព្ទ័'?[{term:'ទូរស័ព្ទ'}]:[];}}
const data={schema:1,version:'test-only',chuon:['បាន','ទូរស័ព្ទ'],spelling:[['ទៅ',10]],frequency:{},variants:[['សំដី','សម្ដី']]};
const engine=createKhmerEngine({data,KhmerBreaker:FakeBreaker,SymSpell:FakeSymSpell,Verbosity:{CLOSEST:1}});
test('source manifest contains unique destinations and pinned SHA-1 IDs',()=>{assert.equal(new Set(SOURCES.map(x=>x.destination)).size,SOURCES.length);assert.ok(SOURCES.every(x=>/^[a-f0-9]{40}$/u.test(x.sha)));assert.equal(gitBlobId(Buffer.from('test\n')),'9daeafb9864cf43055ae93beb0afd6c7d144bfa4');});
test('parses one-column Chuon Nath CSV',()=>assert.deepEqual(parseChuonNath('\uFEFFក\r\n"ក៏"\n"ក"\nEnglish\n'),['ក','ក៏']));
test('parses spelling frequency data',()=>assert.deepEqual(parseFrequency('បាន\t100\nបាន\t4\nទៅ\t8\nabc\t6\n'),[['បាន',100],['ទៅ',8]]));
test('preserves alternate spellings without forcing replacement',()=>{assert.deepEqual(parseVariants('#Header\nសំដី=សម្ដី'),[['សំដី','សម្ដី']]);assert.equal(engine.scan('សំដី សម្ដី').issues.length,0);});
test('mixed text offsets and review suggestions',()=>{const text='🙂 English ទូរសព្ទ័';const [x]=engine.scan(text).issues;assert.equal(text.slice(x.start,x.end),'ទូរសព្ទ័');assert.deepEqual(x.suggestions,['ទូរស័ព្ទ']);assert.equal(x.confidence,'review');});
test('repeat is a review issue, not an automatic correction',()=>{const [x]=engine.scan('បានបាន').issues;assert.equal(x.kind,'grammar');assert.equal(x.original,'បានបាន');assert.equal(x.confidence,'review');});
test('allowed and unknown filters',()=>{assert.equal(engine.scan('ទូរសព្ទ័',{allowedWords:['ទូរសព្ទ័']}).issues.length,0);assert.equal(engine.scan('ទូរសព្ទ័',{unknown:false}).issues.length,0);assert.equal(engine.scan('បានបាន',{grammar:false}).issues.length,0);});
test('admin-approved correction mapped to original range',()=>{const [x]=engine.scan('ទូរសព្ទ័',{corrections:[{wrong:'ទូរសព្ទ័',correct:'ទូរស័ព្ទ',safe:true}]}).issues;assert.equal(x.confidence,'safe');assert.equal(x.kind,'spelling');});
test('offset mismatch fails closed',()=>{class Bad extends FakeBreaker{getSegments(){return ['ក'];}}const e=createKhmerEngine({data,KhmerBreaker:Bad,SymSpell:FakeSymSpell,Verbosity:{CLOSEST:1}});assert.equal(e.scan('បានបាន').segmentationSkipped,1);assert.equal(e.scan('បានបាន').issues.length,0);});
test('limits issues',()=>{const r=engine.scan('ទូរសព្ទ័ ទូរសព្ទ័',{maxIssues:1});assert.equal(r.issues.length,1);assert.equal(r.truncated,true);});
