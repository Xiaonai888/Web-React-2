import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {verifyChuonNathCoverage} from '../khmer/vendor/chuon-nath/chuonNathCoverage.mjs';
import {isWord,parseSpelling,parseVariants,parseFrequency,makeKhmerAsset,readVerifiedInputs} from './compileKhmerAssets.mjs';
import {inspectDictionaryDependencies} from './dictionaryDependencies.mjs';

test('real Chuon Nath coverage: source hash, all 17,328 rows, 258 repetition entries',async()=>{
  const r=await verifyChuonNathCoverage();assert.equal(r.sourceRows,17328);assert.equal(r.standaloneUnique,16632);assert.equal(r.repetitionSignWords,258);assert(r.data.standalone.every(isWord));
});
test('word filter retains repetition sign but not standalone punctuation or bound forms',()=>{
  assert(isWord('កាក់ៗ'));for(const w of ['ៗ','១២','កម្ម--','។','English','ក ខ'])assert(!isWord(w));
});
test('frequency parsing retains valid repetition entries and merges duplicate counts',()=>{
  assert.deepEqual(parseSpelling('កាក់ៗ\t12\nកាក់ៗ\t5\nៗ\t3\nទៅ\t9\nabc\t8'),[['កាក់ៗ',12],['ទៅ',9]]);
  assert.deepEqual(parseFrequency('{"កាក់ៗ":12,"ទៅ":9,"ៗ":3,"abc":8}'),{'កាក់ៗ':12,'ទៅ':9});
});
test('variants preserve valid alternatives, never treat invalid forms as accepted',()=>{
  assert.deepEqual(parseVariants('#header\nសំដី=សម្ដី\nកាក់ៗ=កាក់\nកម្ម--=កម្ម\nសំដី=សម្ដី'),[['សំដី','សម្ដី'],['កាក់ៗ','កាក់']]);
});
test('incomplete Aksara data cannot produce production asset',async()=>{
  const coverage=await verifyChuonNathCoverage();assert.throws(()=>makeKhmerAsset({coverage,spellingText:'ទៅ\t8',frequencyText:'{}',taggerText:'{}',variantsText:''}),/Incomplete Aksara/);
});
test('missing sources fail closed without downloading or writing',async()=>{
  const dir=await mkdtemp(join(tmpdir(),'dictionary-source-'));try{await assert.rejects(readVerifiedInputs(dir),/Missing source/);}finally{await rm(dir,{recursive:true,force:true});}
});
test('dependency gate requires exact Harper version and matching lock',async()=>{
  const dir=await mkdtemp(join(tmpdir(),'dictionary-deps-'));try{
    const pkg={dependencies:{'harper.js':'2.4.0'},devDependencies:{vite:'6.4.6'}};
    await writeFile(join(dir,'package.json'),JSON.stringify(pkg));assert.equal((await inspectDictionaryDependencies(dir)).ok,false);
    await writeFile(join(dir,'package-lock.json'),JSON.stringify({packages:{'':{dependencies:pkg.dependencies},'node_modules/harper.js':{version:'2.4.0'}}}));assert.equal((await inspectDictionaryDependencies(dir)).ok,true);
    pkg.dependencies['harper.js']='^2.4.0';await writeFile(join(dir,'package.json'),JSON.stringify(pkg));assert.equal((await inspectDictionaryDependencies(dir)).ok,false);
  }finally{await rm(dir,{recursive:true,force:true});}
});
