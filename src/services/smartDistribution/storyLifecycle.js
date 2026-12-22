import {CONFIG,DAY} from './config.js';
// Outcome must be supplied by daily analysis against comparable audience cohorts.
export function advanceStory(state={},sample={},now=Date.now()){
 const current={status:'testing',failures:0,...state};
 if(current.status==='cooling')return now>=current.nextTestAt?{...current,status:'retesting'}:current;
 if(!sample.id||sample.id===current.lastSampleId||!(sample.uniqueImpressions>=CONFIG.minAudienceSample)||!['good','poor'].includes(sample.outcome))return current;
 const next={...current,lastSampleId:sample.id};
 if(sample.outcome==='good')return {...next,status:['growing','stable'].includes(current.status)?'stable':'growing',failures:0,nextTestAt:null};
 const failures=current.failures+1;
 if(failures===1)return {...next,status:'retesting',failures,previousAudience:sample.audience??null};
 return {...next,status:'cooling',failures,previousAudience:sample.audience??null,nextTestAt:now+CONFIG.coolingDays[Math.min(failures-2,2)]*DAY};
}
