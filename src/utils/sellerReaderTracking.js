import {createSellerApi} from '../services/sellerApi.js'
import {sellerReaderContext} from './sellerReaderNavigation.js'

// One instance per authenticated reader/session + story navigation context.
// Use the existing session-bound sellerRuntimeRequest adapter, not raw fetch.
// The marker is a workload hint, never a proof of reading or attribution.
// Keep the existing fast/qualified view algorithm and all access guards intact.
export function createSellerReaderTracking({ready=false,request,state,storyId,authenticated=false,online=true,timeoutMs=1200}={}) {
  const context=sellerReaderContext(state,storyId)
  const enabled=ready===true&&authenticated===true&&online===true&&context!==null&&typeof request==='function'
  const api=enabled?createSellerApi(request):null
  const delay=Number.isInteger(timeoutMs)&&timeoutMs>=1&&timeoutMs<=2000?timeoutMs:1200
  let pending=null,controller=null,closed=false,finish=null

  function claimOnce(){
    if(!enabled||closed)return Promise.resolve(false)
    if(pending)return pending
    controller=new AbortController()
    const c=controller
    // One attempt, bounded wait. A failed claim must never prevent reading.
    // A timed-out server call may have committed; never immediately retry it.
    pending=new Promise(resolve=>{
      let settled=false
      let timer
      const done=value=>{
        if(settled)return
        settled=true;clearTimeout(timer);finish=null
        resolve(value===true)
      }
      finish=()=>{c.abort();done(false)}
      timer=setTimeout(finish,delay)
      Promise.resolve().then(()=>{
        if(closed||c.signal.aborted)return null
        return api.claim(context.sellerReturn.storyId,c.signal)
      }).then(result=>done(!closed&&!c.signal.aborted&&result?.tracked===true),()=>done(false))
    })
    return pending
  }

  async function viewBody(mode){
    if(!enabled||closed||!['fast','qualified'].includes(mode))return {mode}
    const attempt=claimOnce()
    // Start the claim alongside the normal fast-view request. Do not alter
    // its mode or wait for a claim before the fast-view request.
    if(mode==='fast')return {mode}
    await attempt
    // Resume may already have an attribution even if guest claim was false.
    // The backend validates the reader session, actual counted qualified view,
    // timestamps, store eligibility, and existing attribution independently.
    return closed?{mode}:{mode,sellerTracking:true}
  }

  function dispose(){
    closed=true
    finish?.()
    controller?.abort()
  }
  return Object.freeze({claimOnce,viewBody,dispose})
}
