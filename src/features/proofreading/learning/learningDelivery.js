import {normalizeDeliveryState,reserveDelivery,acknowledgeDelivery,revokeDelivery} from './learningDeliveryState.js';
// Call on an explicit eligible editor/session event, never on every keystroke.
// The caller will wire queue removal and authenticated transport in a later batch.
export function createLearningDelivery({journal,getEnabled,readCandidates,removeAccepted,sendBatch,now=Date.now,randomUUID}={}){
  if(!journal?.mutate||[getEnabled,readCandidates,removeAccepted,sendBatch].some(fn=>typeof fn!=='function'))throw Error('Learning delivery dependencies required');
  let pending=null, controller=null, closed=false, epoch=0;
  const enabled=()=>!closed&&getEnabled()===true;
  async function execute(){
    if(!enabled())return {status:'disabled'};
    const ticket=epoch;
    try{
      // Reconcile any acknowledged words left in the old queue after a crash.
      const {state}=await journal.mutate(raw=>({state:normalizeDeliveryState(raw,now())}));
      if(!enabled()||ticket!==epoch)return {status:'disabled'};
      if(state.sent.length)await removeAccepted(state.sent.map(({language,word})=>({language,word})));
      const candidates=await readCandidates();
      if(!enabled()||ticket!==epoch)return {status:'disabled'};
      const reservation=await journal.mutate(raw=>reserveDelivery(raw,candidates,{enabled:enabled()&&ticket===epoch,now:now(),randomUUID}));
      if(!reservation.batch)return {status:'idle'};
      if(!enabled()||ticket!==epoch)return {status:'disabled'};
      controller=new AbortController();
      const receipt=await sendBatch(reservation.batch,{signal:controller.signal});
      if(!enabled()||ticket!==epoch)return {status:'disabled'};
      const accepted=await journal.mutate(raw=>enabled()&&ticket===epoch?acknowledgeDelivery(raw,receipt,now()):{state:normalizeDeliveryState(raw,now()),accepted:[]});
      if(!accepted.accepted.length)return {status:'unconfirmed'};
      if(enabled()&&ticket===epoch)await removeAccepted(accepted.accepted);
      return {status:'accepted',count:accepted.accepted.length};
    }catch{return {status:'unavailable'};}finally{controller=null;}
  }
  return Object.freeze({
    run(){if(!pending)pending=execute().finally(()=>{pending=null;});return pending;},
    async revoke(){epoch++;controller?.abort();await pending;try{await journal.mutate(raw=>({state:revokeDelivery(raw,now())}));return true;}catch{return false;}},
    async close(){closed=true;epoch++;controller?.abort();await pending;await journal.close?.();}
  });
}
