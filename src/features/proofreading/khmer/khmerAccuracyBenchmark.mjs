// Offline, originally authored seed corpus. This is a diagnostic benchmark,
// not a human-certified Khmer linguistic corpus or a source of automatic rules.
// Gold annotations are exact original UTF-16 spans. Keep clean counterparts
// and spelling-only profiles separate from Admin-assisted measurements.
import {performance} from 'node:perf_hooks';
import {PREDICTION_LIMITS,KHMER_SCAN_POLICY_VERSION} from './khmerPrediction.js';
export const ACCURACY_CORPUS_VERSION='khmer-accuracy-seed-v1';
const SPELLING_ONLY=Object.freeze({spelling:true,grammar:false,unknown:true});
function sample(id,parts,{profile='prediction',options={}}={}){
  let text='';const gold=[];
  for(const part of parts){
    if(typeof part==='string'){text+=part;continue;}
    const [original,...targets]=part;
    const start=text.length;text+=original;
    gold.push(Object.freeze({start,end:text.length,original,targets:Object.freeze(targets)}));
  }
  return Object.freeze({id,profile,text,gold:Object.freeze(gold),options:Object.freeze({...SPELLING_ONLY,...options})});
}
function pair(id,before,wrong,correct,after){return [
  sample(`${id}-clean`,[before,correct,after]),
  sample(`${id}-typo`,[before,[wrong,correct],after]),
];}
const approved={wrong:'ទូរសព្ទ័',correct:'ទូរស័ព្ទ',safe:true};
export const KHMER_ACCURACY_CASES=Object.freeze([
  ...pair('news-space','គាត់អាន ','ពត៌មាន','ព័ត៌មាន',' រាល់ព្រឹក។'),
  ...pair('news-joined','នាងបានអាន','ពត៌មាន','ព័ត៌មាន','ថ្មី។'),
  ...pair('emotion-space','គាត់មាន ','អារម្មណ៏','អារម្មណ៍',' ល្អ។'),
  ...pair('emotion-joined','នាងមាន','អារម្មណ៏','អារម្មណ៍','សប្បាយរីករាយ។'),
  ...pair('phone-space','🙂 គាត់ទិញ ','ទូរសព្ទ័','ទូរស័ព្ទ',' មួយ។'),
  ...pair('phone-joined','គាត់បានទិញ','ទូរសព្ទ័','ទូរស័ព្ទ','ថ្មីមួយ។'),
  ...pair('library','នាងទៅ ','បណ្ណាលយ័','បណ្ណាល័យ',' ដើម្បីអានសៀវភៅ។'),
  ...pair('missing-consonant','មាន ','មនុស','មនុស្ស',' ជាច្រើននៅទីនោះ។'),
  ...pair('missing-vowel','គាត់មាន ','បញ្ហ','បញ្ហា',' មួយ។'),
  ...pair('spirit','រឿងនេះនិយាយអំពី ','វិញ្ញាណ៏','វិញ្ញាណ',' មួយ។'),
  sample('repeated-typo',['គាត់អាន ',['ពត៌មាន','ព័ត៌មាន'],'។ នាងក៏អាន ',['ពត៌មាន','ព័ត៌មាន'],'។']),
  sample('dialogue',['«លីណា អ្នកមកហើយឬ?» នាងញញឹម។']),
  sample('fantasy-names',['អាណាលីស និងលីណា បានចូលទៅក្នុងព្រៃ។']),
  sample('ordinary-prose',['នៅពេលព្រឹក គាត់បានអានសៀវភៅ។ បន្ទាប់មកគាត់បានទៅផ្ទះវិញ។']),
  // Accepted by the bundled spelling/variant policy; not a claim that every
  // spelling is preferred by every authority or in every context.
  sample('accepted-variants',['សំដី សម្ដី សម្រាប់ សំរាប់ ស្រឡាញ់ ស្រលាញ់']),
  sample('repetition-literary',['នាងនិយាយថា «បាន បាន» ហើយដើរចេញ។']),
  sample('mixed-language',['Chapter 1 🙂 លីណា បានអានសៀវភៅ។']),
  sample('no-khmer',['English only 123 🙂']),
  sample('zero-width',['គាត់\u200Bអាន\u200B',['ពត៌មាន','ព័ត៌មាន'],'\u200Bថ្មី។']),
  sample('admin-exact',[['ទូរសព្ទ័','ទូរស័ព្ទ']],{profile:'admin',options:{unknown:false,corrections:[approved]}}),
  sample('admin-joined',[['ទូរសព្ទ័','ទូរស័ព្ទ'],'ថ្មី។'],{profile:'admin',options:{unknown:false,corrections:[approved]}}),
  sample('admin-override',['🙂 ',['ទូរសព្ទ័','ទូរស័ព្ទ'],'។'],{profile:'admin',options:{unknown:false,allowedWords:['ទូរសព្ទ័'],corrections:[approved]}}),
  sample('admin-correct',['ទូរស័ព្ទថ្មី។'],{profile:'admin',options:{unknown:false,corrections:[approved]}}),
  sample('personal-exception',['លីណា អានសៀវភៅ។'],{profile:'exceptions',options:{allowedWords:['លីណា']}}),
  sample('predictions-disabled',['ពត៌មាន អារម្មណ៏ ទូរសព្ទ័'],{profile:'exceptions',options:{unknown:false}}),
]);
const ratio=(a,b)=>b?Number((a/b).toFixed(4)):null;
const blank=()=>({tp:0,fp:0,fn:0,top1:0,top3:0,boundaryErrors:0});
function metrics(c){return {...c,precision:ratio(c.tp,c.tp+c.fp),recall:ratio(c.tp,c.tp+c.fn),f1:ratio(2*c.tp,2*c.tp+c.fp+c.fn),top1Accuracy:ratio(c.top1,c.tp),top3Accuracy:ratio(c.top3,c.tp),endToEndTop1:ratio(c.top1,c.tp+c.fn)};}
const span=x=>`${x.start}:${x.end}`;
function validateGold(c){
  if(!c||typeof c.id!=='string'||typeof c.profile!=='string'||typeof c.text!=='string'||!Array.isArray(c.gold))throw Error('Invalid accuracy case');
  let end=0;for(const g of c.gold){
    if(!Number.isInteger(g.start)||!Number.isInteger(g.end)||g.start<end||g.end<=g.start||g.end>c.text.length||c.text.slice(g.start,g.end)!==g.original||!Array.isArray(g.targets)||!g.targets.length||g.targets.some(t=>typeof t!=='string'||!t||t===g.original))throw Error(`Invalid gold span: ${c.id}`);
    end=g.end;
  }
}
function score(c,result){
  const counts=blank(),expected=new Map(c.gold.map(g=>[span(g),g])),matched=new Set(),falsePositives=[],missed=[],wrongTargets=[];
  const predictions=new Set();let previousEnd=0;
  for(const x of result.issues){
    if(!Number.isInteger(x.start)||!Number.isInteger(x.end)||x.start<previousEnd||x.end<=x.start||x.end>c.text.length||c.text.slice(x.start,x.end)!==x.original||!Array.isArray(x.suggestions)||x.suggestions.some(s=>typeof s!=='string'||!s))throw Error('Invalid benchmark result span/suggestions');
    previousEnd=x.end;
    if(x.kind==='possible'){
      if(x.confidence!=='review'||x.suggestions.length<1||x.suggestions.length>PREDICTION_LIMITS.suggestions||new Set(x.suggestions).size!==x.suggestions.length)throw Error('Invalid prediction confidence or suggestions');
      predictions.add(x.original.normalize('NFC'));
    }
    if(x.confidence==='safe'&&!(c.options?.corrections||[]).some(r=>r.safe===true&&r.wrong.normalize('NFC')===x.original.normalize('NFC')&&x.suggestions.length===1&&x.suggestions[0]===r.correct))throw Error('Safe result lacks an explicit approved correction');
    const k=span(x),g=expected.get(k);
    if(g&&!matched.has(k)){
      matched.add(k);counts.tp++;
      if(g.targets.includes(x.suggestions[0]))counts.top1++;
      if(x.suggestions.slice(0,3).some(t=>g.targets.includes(t)))counts.top3++;
      else wrongTargets.push({original:g.original,expected:g.targets,actual:x.suggestions});
    }else{
      counts.fp++;
      const overlaps=c.gold.some(g=>x.start<g.end&&x.end>g.start);
      if(overlaps)counts.boundaryErrors++;
      falsePositives.push({original:x.original,start:x.start,end:x.end,suggestions:x.suggestions,overlapsGold:overlaps});
    }
  }
  if(predictions.size>PREDICTION_LIMITS.groups)throw Error('Prediction group limit exceeded');
  for(const g of c.gold)if(!matched.has(span(g))){counts.fn++;missed.push(g);}
  return {counts,falsePositives,missed,wrongTargets};
}
// Metrics describe complete cases only. Partial/failed cases are reported
// separately and make the profile incomplete; do not compare incomplete
// profiles as if they covered the full corpus. No accuracy threshold yet.
export function runKhmerAccuracy(scanner,{cases=KHMER_ACCURACY_CASES,validate}={}){
  if(!Array.isArray(cases)||new Set(cases.map(c=>c.id)).size!==cases.length)throw Error('Duplicate or invalid accuracy cases');
  const rows=[],profiles=new Map();
  for(const c of cases){
    validateGold(c);
    if(!profiles.has(c.profile))profiles.set(c.profile,{counts:blank(),scored:0,incomplete:0,failed:0,expectedErrors:0});
    const profile=profiles.get(c.profile);profile.expectedErrors+=c.gold.length;
    const started=performance.now();
    try{
      const r=scanner.scan(c.text,c.options);if(validate)validate(c.text,r);
      if(r?.language!=='km'||!Array.isArray(r.issues)||typeof r.truncated!=='boolean'||!Number.isInteger(r.segmentationSkipped)||r.segmentationSkipped<0)throw Error('Invalid benchmark result envelope');
      const scored=score(c,r),partial=r.truncated||r.segmentationSkipped>0;
      if(partial)profile.incomplete++;
      else{profile.scored++;for(const k of Object.keys(profile.counts))profile.counts[k]+=scored.counts[k];}
      rows.push({id:c.id,profile:c.profile,status:partial?'incomplete':'scored',ms:Math.round(performance.now()-started),segmentationSkipped:r.segmentationSkipped,truncated:r.truncated,...scored});
    }catch(e){profile.failed++;rows.push({id:c.id,profile:c.profile,status:'failed',error:String(e.message||e),ms:Math.round(performance.now()-started)});}
  }
  const summary=Object.fromEntries([...profiles].map(([id,p])=>[id,{scored:p.scored,incomplete:p.incomplete,failed:p.failed,complete:p.incomplete===0&&p.failed===0,expectedErrors:p.expectedErrors,metrics:metrics(p.counts)}]));
  return {corpusVersion:ACCURACY_CORPUS_VERSION,policyVersion:KHMER_SCAN_POLICY_VERSION,engineVersion:scanner.version,caseCount:cases.length,complete:rows.every(r=>r.status==='scored'),hardFailures:rows.filter(r=>r.status==='failed').length,profiles:summary,cases:rows};
}
