import test from 'node:test';import assert from 'node:assert/strict';
import {createEnglishEngine,loadBundledEnglishEngine} from './englishEngine.js';
import {englishRuns,prepareEnglishOptions} from './englishOptions.js';
import {createEnglishWorkerHandler} from './english.worker.js';
import {createEnglishClient} from './englishClient.js';
function fixture(rules=[['recieve','receive','Spelling'],['She go','She goes','Grammar']]){let words=[],frees=0;const linter={async clearWords(){words=[];},async importWords(w){words=w;},async lint(text){const l=[];for(const [wrong,correct,kind,message=kind] of rules){const i=text.indexOf(wrong);if(i<0||words.includes(wrong))continue;l.push({span:()=>({start:[...text.slice(0,i)].length,end:[...text.slice(0,i+wrong.length)].length,free(){frees++;}}),get_problem_text:()=>wrong,lint_kind:()=>kind,message:()=>message,suggestions:()=>[{correct,free(){frees++;}}],free(){frees++;},i,wrong});}return l;},async applySuggestion(text,l,s){return text.slice(0,l.i)+s.correct+text.slice(l.i+l.wrong.length);},async dispose(){}};return {engine:createEnglishEngine({linter}),linter,frees:()=>frees};}
test('mixed Khmer and English preserves exact UTF16 positions',async()=>{const {engine}=fixture(),text='🙂 ខ្មែរ recieve a letter. She go home.';const r=await engine.scan(text);assert.deepEqual(r.issues.map(x=>[text.slice(x.start,x.end),x.suggestions[0],x.kind]),[['recieve','receive','spelling'],['She go','She goes','grammar']]);});
test('ignore URLs, emails and non Latin content',()=>{assert.deepEqual([...englishRuns('ខ្មែរ https://example.com/recieve user@abc.com')],[]);});
test('independent grammar and spelling switches',async()=>{const {engine}=fixture();assert.deepEqual((await engine.scan('recieve. She go.',{spelling:false})).issues.map(x=>x.kind),['grammar']);});
test('custom dictionary is cleared when switching users',async()=>{const {engine}=fixture();assert.equal((await engine.scan('recieve',{allowedWords:['recieve']})).issues.length,0);assert.equal((await engine.scan('recieve')).issues.length,1);});
test('admin exact rules outrank automatic suggestions',async()=>{const {engine}=fixture();const r=await engine.scan('recieve',{corrections:[{wrong:'recieve',correct:'receive',safe:true}]});assert.equal(r.issues.length,1);assert.equal(r.issues[0].confidence,'safe');});
test('reject invalid rules and oversized text',async()=>{const {engine}=fixture();assert.throws(()=>prepareEnglishOptions({allowedWords:['<script>']}));await assert.rejects(engine.scan('a'.repeat(250001)));});
test('frees lint span and suggestion',async()=>{const f=fixture();await f.engine.scan('recieve');assert.equal(f.frees(),3);});
test('worker loads once, responds with same IDs',async()=>{let loads=0;const out=[],handler=createEnglishWorkerHandler({load:async()=>{loads++;return fixture().engine;},post:m=>out.push(m)});await handler({id:1,type:'init'});await handler({id:2,type:'scan',text:'recieve'});assert.equal(loads,1);assert.equal(out[1].result.issues.length,1);assert.equal(out[1].id,2);});
test('client cancellation rejects pending work and terminates',async()=>{let terminated=0;const client=createEnglishClient({workerFactory:()=>({postMessage(){},terminate(){terminated++;}})});const pending=client.scan('test');client.cancel();await assert.rejects(pending,/cancelled/);assert.equal(terminated,1);});
// Faithfully reproduce the actual category and message in Harper 2.4.0's AnA rule.
const articleFixture=()=>fixture([['a','an','Miscellaneous','Incorrect indefinite article.'],['rather','quite','Miscellaneous','Other suggestion.'],['recieve','receive','Spelling']]);
test('Harper AnA miscellaneous lint is grammar and unrelated miscellaneous stays possible',async()=>{
  const {engine}=articleFixture();const r=await engine.scan('🙂 This is a example. rather recieve.');
  assert.deepEqual(r.issues.map(x=>[x.kind,x.original,x.suggestions[0]]),[['grammar','a','an'],['possible','rather','quite'],['spelling','recieve','receive']]);
  assert.ok(r.issues.every(x=>x.confidence==='review'));
});
test('grammar-only includes AnA, excludes spelling and miscellaneous',async()=>{
  const {engine}=articleFixture();const r=await engine.scan('This is a example. rather recieve.',{spelling:false,grammar:true,unknown:false});
  assert.deepEqual(r.issues.map(x=>x.original),['a']);
});
test('disabling grammar suppresses AnA even when possible issues are enabled',async()=>{
  const {engine}=articleFixture();const r=await engine.scan('This is a example. rather recieve.',{spelling:true,grammar:false,unknown:true});
  assert.deepEqual(r.issues.map(x=>x.original),['rather','recieve']);
});
test('native Harper integration (opt-in)',{skip:process.env.SHADOW_TEST_HARPER!=='1'},async()=>{const engine=await loadBundledEnglishEngine();try{const text='ខ្មែរ 🙂 I recieve a letter. This is a example.';const r=await engine.scan(text);assert.ok(r.issues.some(x=>x.original.toLowerCase()==='recieve'&&x.suggestions.includes('receive')));assert.ok(r.issues.every(x=>text.slice(x.start,x.end)===x.original));assert.ok(r.issues.some(x=>x.kind==='grammar'&&x.message==='Incorrect indefinite article.'&&x.suggestions.includes('an')),JSON.stringify(r.issues));}finally{await engine.dispose();}});

test('admin spelling rules recognize common capitalization variants', async () => {
  const {engine} = fixture([]);

  const text = 'recieve Recieve RECIEVE';

  const result = await engine.scan(text, {
    corrections: [
      {
        wrong: 'recieve',
        correct: 'receive',
        safe: true
      }
    ]
  });

  assert.deepEqual(
    result.issues.map(issue => [
      issue.original,
      issue.suggestions[0]
    ]),
    [
      ['recieve', 'receive'],
      ['Recieve', 'Receive'],
      ['RECIEVE', 'RECEIVE']
    ]
  );

  assert.deepEqual(
    result.issues.map(issue => issue.confidence),
    ['safe', 'review', 'review']
  );

  await engine.dispose();
});

test('admin capitalization rules preserve word boundaries and URLs', async () => {
  const {engine} = fixture([]);

  const result = await engine.scan(
    'RecieveX https://example.com/Recieve',
    {
      corrections: [
        {
          wrong: 'recieve',
          correct: 'receive',
          safe: true
        }
      ]
    }
  );

  assert.equal(result.issues.length, 0);

  await engine.dispose();
});
