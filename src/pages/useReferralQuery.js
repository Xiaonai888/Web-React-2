import {useEffect,useState} from 'react'
// Local request lifecycle only. Shared authenticated client owns transport,
// deduplication and cache. Never persist personal data or financial responses.
export function useReferralQuery(scope, load, revision = 0) {
  const [state,setState] = useState(null)
  useEffect(()=>{
    if (!scope || !load) return undefined
    const controller = new AbortController()
    let current = true
    setState({scope,load,revision,status:'loading'})
    Promise.resolve().then(()=>load(controller.signal)).then(data=>{
      if(current) setState({scope,load,revision,status:'success',data})
    }).catch(error=>{
      if(current && !controller.signal.aborted) setState({scope,load,revision,status:'error',error})
    })
    return ()=>{current=false;controller.abort()}
  },[scope,load,revision])
  return state?.scope===scope && state?.load===load && state?.revision===revision ? state : {status:scope&&load?'loading':'idle'}
}
