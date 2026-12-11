import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'

const copy = {
  en: {structure:'Structure limit reached.',member:'This structure is full.',quota:'No available slots.',nearStructure:n=>`Only ${n} structure slots remain before the maximum.`,nearMember:n=>`Only ${n} member slots remain before the maximum.`},
  km: {structure:'ចំនួនគ្រួសារពេញហើយ។',member:'សមាជិកក្នុងគ្រួសារនេះពេញហើយ។',quota:'មិនមានកន្លែងទំនេរទៀតទេ។',nearStructure:n=>`នៅសល់ ${n} កន្លែងទៀត មុនដល់ចំនួនគ្រួសារអតិបរមា។`,nearMember:n=>`នៅសល់ ${n} សមាជិកទៀត មុនដល់ចំនួនអតិបរមា។`},
  zh: {structure:'结构数量已达上限。',member:'此结构的成员已满。',quota:'没有可用名额。',nearStructure:n=>`距离结构上限还剩 ${n} 个名额。`,nearMember:n=>`距离成员上限还剩 ${n} 个名额。`},
  ja: {structure:'構造数が上限に達しました。',member:'この構造のメンバー数が上限に達しました。',quota:'空き枠がありません。',nearStructure:n=>`構造数の上限まで残り ${n} 枠です。`,nearMember:n=>`メンバー数の上限まで残り ${n} 枠です。`},
  ko: {structure:'구조 수가 최대 한도에 도달했습니다.',member:'이 구조의 멤버가 가득 찼습니다.',quota:'사용 가능한 슬롯이 없습니다.',nearStructure:n=>`최대 구조 수까지 ${n}개 남았습니다.`,nearMember:n=>`최대 멤버 수까지 ${n}명 남았습니다.`},
}

export function capacityWarning(used,max){
  return Number.isSafeInteger(used)&&Number.isSafeInteger(max)&&max>0&&used>=Math.ceil(max*.95)&&used<max?max-used:null
}

export function useRelationshipCapacity({used,max,kind,language}){
  const lang=String(language||'en').toLowerCase().split(/[-_]/)[0]
  const t=copy[lang==='kh'?'km':lang]||copy.en
  const [message,setMessage]=useState('')
  const timer=useRef(null),previous=useRef(null)
  const show=useCallback((reason=kind)=>{
    clearTimeout(timer.current)
    setMessage(t[reason]||t[kind])
    timer.current=setTimeout(()=>setMessage(''),3000)
  },[kind,t])
  useEffect(()=>()=>clearTimeout(timer.current),[])
  useEffect(()=>{
    if(!Number.isSafeInteger(used))return
    if(previous.current!==null&&previous.current<max&&used>=max)show()
    previous.current=used
  },[used,max,show])
  const left=capacityWarning(used,max)
  const warning=left===null?'':t[kind==='structure'?'nearStructure':'nearMember'](left.toLocaleString())
  return {message,warning,show}
}

export function RelationshipCapacityToast({message}){
  if(!message||typeof document==='undefined')return null
  return createPortal(
    <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-4 bottom-[calc(84px+env(safe-area-inset-bottom,0px))] z-[11000] flex justify-center">
      <div className="max-w-sm rounded-xl bg-[#171717] px-4 py-3 text-center text-sm text-white shadow-lg">{message}</div>
    </div>,document.body)
}
