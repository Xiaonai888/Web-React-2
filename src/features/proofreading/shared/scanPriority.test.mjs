import test from 'node:test';
import assert from 'node:assert/strict';
import {combineScanResults,validTextBoundary} from './scanResults.js';
import {SCAN_SCHEMA} from './scanSettings.js';
import {GUESS_LIMITS,limitSpeculativeIssues} from './scanPriority.js';
const entry=(language,issues)=>({result:{language,version:'fixture',issues}});
const settings={languages:{km:true,en:true},maxIssues:1000,unknown:true};
const issue=(text,original,language,options={})=>{const start=text.indexOf(original);return {language,start,end:start+original.length,original,kind:'spelling',confidence:'review',suggestions:['correct'],ruleId:'harper-spelling',...options};};
test('exact admin spelling at end survives a technical cap across languages',()=>{
  const text='maybe ពត៌មាន';
  const en=issue(text,'maybe','en',{kind:'possible',ruleId:'harper-possible'});
  const km=issue(text,'ពត៌មាន','km',{ruleId:'admin-correction',suggestions:['ព័ត៌មាន']});
  const r=combineScanResults(text,{...settings,maxIssues:1},{en:entry('en',[en]),km:entry('km',[km])});
  assert.equal(r.issues[0].original,'ពត៌មាន');assert.equal(r.issues[0].confidence,'review');assert.equal(r.truncated,true);assert.equal(r.schema,SCAN_SCHEMA);
});
test('manual rule wins overlapping guesses even when review-only',()=>{
 const text='recieve';const admin=issue(text,text,'en',{ruleId:'admin-english-spelling',suggestions:['receive']});const other={...admin,ruleId:'harper-spelling',confidence:'safe'};
 const r=combineScanResults(text,{...settings,languages:{en:true}},{en:entry('en',[other,admin])});assert.equal(r.issues[0].ruleId,'admin-english-spelling');assert.equal(r.issues[0].confidence,'review');
});
test('uncertain words limited to five unique groups and two positions; all admin occurrences preserved',()=>{
 const guesses=Array.from({length:7},(_,i)=>({language:'km',original:String(i),kind:'possible',ruleId:'dictionary-similarity',suggestions:['x']}));
 const admin={language:'km',original:'wrong',kind:'spelling',ruleId:'admin-correction',suggestions:['right']};
 const rows=[...guesses.flatMap(g=>[g,g,g]),...Array(25).fill(admin)];const retained=limitSpeculativeIssues(rows);
 assert.equal(retained.filter(x=>x.kind==='possible').length,GUESS_LIMITS.groupsPerLanguage*GUESS_LIMITS.positionsPerGroup);assert.equal(retained.filter(x=>x.ruleId==='admin-correction').length,25);
});
test('unknown disabled suppresses guesses, not exact corrections or single-suggestion English spelling',()=>{
 const exact={language:'en',original:'recieve',ruleId:'admin-english-spelling',kind:'spelling',suggestions:['receive']};
 const single={...exact,ruleId:'harper-spelling',original:'teh',suggestions:['the']};
 const ambiguous={...single,original:'nmae',suggestions:['name','made']};
 assert.deepEqual(limitSpeculativeIssues([exact,single,ambiguous],{unknown:false}),[exact,single]);
});
test('uncertain display cap is intentional and stable on cached normalized output',()=>{
 const text='one two three four five six seven';const raw=text.split(' ').map(w=>issue(text,w,'en',{kind:'possible',ruleId:'harper-possible'}));
 const opts={...settings,languages:{en:true}};const first=combineScanResults(text,opts,{en:entry('en',raw)});
 assert.equal(first.issues.length,5);assert.equal(first.status,'ok');assert.deepEqual(combineScanResults(text,opts,{en:entry('en',first.issues)}).issues,first.issues);
});
test('keeps original offsets; invalid split and empty speculation fail closed',()=>{
 assert.equal(validTextBoundary('😀',1),false);assert.equal(validTextBoundary('កា',1),false);
 assert.deepEqual(limitSpeculativeIssues([{language:'en',kind:'possible',original:'x',suggestions:[],ruleId:'harper-possible'}]),[]);
});
