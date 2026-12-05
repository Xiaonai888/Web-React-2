import {useEffect,useRef,useState} from 'react'
// The shared host supplies a durable, user-scoped pending-intent journal.
// Contract: read(scope,kind), save(scope,kind,{key,diamonds}), remove(scope,kind,key).
// save MUST be atomic create-if-absent (return false if a pending intent exists).
// No automatic resubmission. Same key+amount on explicitly requested retry.
export function useReferralOperation({scope,kind,journal,submit,onComplete}) {
  const [state,setState]=useState({phase:'loading',intent:null})
  const lock=useRef(false), mounted=useRef(false), controller=useRef(null), current=useRef(null)
  const ready=!!journal&&['read','save','remove'].every(k=>typeof journal[k]==='function')
  useEffect(()=>{
    mounted.current=true;let active=true
    if(!ready){setState({phase:'unavailable',intent:null});return ()=>{mounted.current=false}}
    Promise.resolve().then(()=>journal.read(scope,kind)).then(intent=>{
      if(!active)return
      if(intent&&(!/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(intent.key)||typeof intent.diamonds!=='string'))throw new Error('INVALID_INTENT')
      current.current=intent||null;setState({phase:intent?'uncertain':'idle',intent:intent||null})
    }).catch(()=>{if(active)setState({phase:'unavailable',intent:null})})
    return ()=>{active=false;mounted.current=false;controller.current?.abort()}
  },[scope,kind,journal,ready])
  async function run(diamonds) {
    if(!ready||lock.current||!['idle','uncertain','success','rejected'].includes(state.phase))return
    lock.current=true
    const c=new AbortController();controller.current=c
    let intent=current.current
    try {
      if(intent&&diamonds!==intent.diamonds) return
      if(!intent){
        if(typeof globalThis.crypto?.randomUUID!=='function') throw new Error('NO_SECURE_UUID')
        intent={key:globalThis.crypto.randomUUID(),diamonds}
        if(await journal.save(scope,kind,intent)!==true){
          const stored=await journal.read(scope,kind);current.current=stored||null
          if(mounted.current&&!c.signal.aborted)setState({phase:stored?'uncertain':'unavailable',intent:stored||null});return
        }
        current.current=intent
      }
      if(!mounted.current||c.signal.aborted)return
      setState({phase:'sending',intent})
      await submit(intent.diamonds,intent.key,c.signal)
      await journal.remove(scope,kind,intent.key)
      current.current=null
      if(mounted.current&&!c.signal.aborted){setState({phase:'success',intent:null});onComplete?.()}
    } catch(error) {
      // Even on transport timeout or unexpected error, keep intent for safe retry.
      // Explicit server failures also retain it until the shared host reconciles it.
      if(mounted.current&&!c.signal.aborted){setState({phase:current.current?'uncertain':'unavailable',intent:current.current,code:error?.code});onComplete?.()}
    } finally {lock.current=false;controller.current=null}
  }
  return {...state,run,ready,busy:state.phase==='sending'||state.phase==='loading'}
}
