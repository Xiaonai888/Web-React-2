import { useEffect, useState, useRef } from 'react'
import { fetchCharacterTrash, mutateCharacterTrash } from '../../../services/authorCharacterTrash.service'
export default function useCharacterTrash(token) {
  const [page,setPage]=useState(1), [revision,refresh]=useState(0), [state,setState]=useState({loading:true}), [busy,setBusy]=useState(false), [error,setError]=useState('')
  const lock=useRef(false), active=useRef(null)
  useEffect(()=>{ const c=new AbortController(); setState({loading:true}); fetchCharacterTrash(page,{token,signal:c.signal}).then(data=>{if(!c.signal.aborted)setState({data})}).catch(e=>{if(!c.signal.aborted)setState({error:e.message})}); return ()=>c.abort() },[token,page,revision])
  useEffect(()=>()=>active.current?.abort(),[token])
  async function mutate(row,action) { if(lock.current)return; lock.current=true; setBusy(true);setError(''); const c=new AbortController();active.current=c; try {await mutateCharacterTrash(row,action,{token,signal:c.signal});if(!c.signal.aborted){setPage(1);refresh(x=>x+1)}}catch(e){if(!c.signal.aborted)setError(e.message)}finally{lock.current=false;setBusy(false)} }
  return {...state,page,setPage,busy,mutationError:error,mutate,reload:()=>refresh(x=>x+1)}
}
