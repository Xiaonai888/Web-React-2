import {createLearningConsent} from './learningConsent.js';
import {createLocalLearningQueue} from './localLearningQueue.js';
import {collectLearningCandidates} from './learningCandidates.js';
const languages=['km','en'];
const array=v=>Array.isArray(v)?v:[];
// Use the effective options already merged by the scanner (published + personal).
// Never pass manuscript text, offsets, suggestions, or episode/account IDs as candidates.
export function learningFilters(options={}){
  const allowedWords={},corrections={};
  for(const l of languages){allowedWords[l]=array(options[l]?.allowedWords);corrections[l]=array(options[l]?.corrections);}
  return {allowedWords,corrections};
}
export function createLearningCollection(accountId,{consent=createLearningConsent(accountId),queue=createLocalLearningQueue(accountId)}={}){
  let chain=Promise.resolve(),closed=false;
  const serial=work=>{const p=chain.then(work);chain=p.catch(()=>{});return p;};
  const empty=()=>({persisted:false,count:0,batch:[]});
  function collect(result,effectiveOptions={}){
    if(closed||!consent.get())return Promise.resolve(empty());
    const filters=learningFilters(effectiveOptions);
    const candidates=collectLearningCandidates(result,{...filters,consent:true});
    if(!candidates.length)return Promise.resolve(empty());
    // Capture only the eligible fields, not a retained scan result containing text offsets.
    const issues=candidates.map(({language,word})=>({language,original:word,kind:language==='km'?'possible':'spelling',ruleId:language==='km'?'dictionary-similarity':'harper-spelling',confidence:'review'}));
    const sanitized={status:'ok',engines:{km:{status:'ok'},en:{status:'ok'}},issues};
    return serial(async()=>{if(closed||!consent.get())return empty();return queue.collect(sanitized,{consent:true});}).catch(empty);
  }
  function setEnabled(enabled){
    if(closed)throw Error('Learning collection closed');
    const result=consent.set(enabled);
    // Opting out blocks new collection immediately; erase pending local words.
    return serial(async()=>{if(!enabled){const cleared=await queue.clear();return {...result,cleared:cleared.persisted===true};}return result;});
  }
  return Object.freeze({getEnabled:()=>!closed&&consent.get(),setEnabled,collect,
    peek:()=>serial(()=>closed||!consent.get()?empty():queue.peek({consent:true})).catch(empty),
    clear:()=>serial(()=>queue.clear()),
    async close(){closed=true;await chain;await queue.close();}
  });
}
