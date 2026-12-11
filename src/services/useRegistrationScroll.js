import { useLayoutEffect, useRef } from 'react'
import { readRegistrationView, rememberRegistrationView } from './characterRegistrationCache.mjs'

export default function useRegistrationScroll(token,key,enabled,ready){
  const restored=useRef('')
  useLayoutEffect(()=>{
    if(!enabled){restored.current='';return}
    if(!ready)return
    const id=key
    if(restored.current!==id){
      const top=Math.max(0,Number(readRegistrationView(token,key)?.scroll)||0)
      window.scrollTo(0,top)
      restored.current=id
    }
    const save=()=>rememberRegistrationView(token,key,{scroll:window.scrollY})
    window.addEventListener('scroll',save,{passive:true})
    return()=>window.removeEventListener('scroll',save)
  },[token,key,enabled,ready])
}
