import { useEffect, useId, useRef } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate } from 'react-router-dom'
import { getDisplayLanguageId, useDisplayTranslation } from '../../../utils/displayLanguage'

const DIAMOND = '/assets/Icons/Diamond.svg'
const words = {
  en: { names:['Character Slot','Family Slot','Member Slot'], title:n=>`Purchase ${n}`, description:(n,q)=>`Purchase ${q} ${n.toLowerCase()}${q===1?'':'s'} to continue creating.`, available:'Available diamonds', deduct:'Diamonds to deduct', amount:'Purchase amount', remaining:'Remaining balance', missing:'Diamonds needed', insufficient:'Not Enough Diamonds', get:'Get Diamonds', quantity:'Quantity', pending:'This purchase may already have been charged. Retry the same request to confirm it.' },
  km: { names:['កន្លែងតួអង្គ','កន្លែងគ្រួសារ','កន្លែងសមាជិក'], title:n=>`ទិញ${n}`, description:(n,q)=>`ទិញ${n}ចំនួន ${q} ដើម្បីបន្តបង្កើត។`, available:'ពេជ្រដែលមាន', deduct:'ពេជ្រដែលត្រូវកាត់', amount:'តម្លៃទិញ', remaining:'ពេជ្រនៅសល់', missing:'ពេជ្រដែលខ្វះ', insufficient:'ពេជ្រមិនគ្រប់គ្រាន់', get:'ទិញពេជ្រ', quantity:'ចំនួន', pending:'ការទិញនេះអាចត្រូវបានកាត់ពេជ្ររួចហើយ។ សូមសាកសំណើដដែលដើម្បីបញ្ជាក់។' },
  zh: { names:['角色名额','家族名额','成员名额'], title:n=>`购买${n}`, description:(n,q)=>`购买 ${q} 个${n}以继续创建。`, available:'可用钻石', deduct:'将扣除钻石', amount:'购买金额', remaining:'剩余钻石', missing:'还需钻石', insufficient:'钻石不足', get:'获取钻石', quantity:'数量', pending:'此购买可能已扣款。请重试同一请求以确认。' },
  ja: { names:['キャラクター枠','家族枠','メンバー枠'], title:n=>`${n}を購入`, description:(n,q)=>`${n}を${q}個購入して作成を続けます。`, available:'利用可能なダイヤ', deduct:'使用するダイヤ', amount:'購入金額', remaining:'残りのダイヤ', missing:'不足ダイヤ', insufficient:'ダイヤが不足しています', get:'ダイヤを購入', quantity:'数量', pending:'すでに引き落とされている可能性があります。同じリクエストを再試行してください。' },
  ko: { names:['캐릭터 슬롯','가족 슬롯','멤버 슬롯'], title:n=>`${n} 구매`, description:(n,q)=>`${n} ${q}개를 구매하여 계속 생성하세요.`, available:'보유 다이아', deduct:'차감할 다이아', amount:'구매 금액', remaining:'남은 다이아', missing:'부족한 다이아', insufficient:'다이아가 부족합니다', get:'다이아 구매', quantity:'수량', pending:'이미 차감되었을 수 있습니다. 동일한 요청으로 다시 확인하세요.' },
}
const fmt = n => Number.isSafeInteger(n) ? n.toLocaleString() : '—'
export function slotPurchaseAmounts({quantity,unitPrice,balance,pending=false}) {
  const valid=Number.isSafeInteger(quantity)&&quantity>=1&&quantity<=1000&&Number.isSafeInteger(unitPrice)&&unitPrice>0&&Number.isSafeInteger(quantity*unitPrice)
  const total=valid?quantity*unitPrice:null
  const known=Number.isSafeInteger(balance)&&balance>=0
  const insufficient=!pending&&valid&&known&&balance<total
  return {valid,total,insufficient,remaining:!pending&&valid&&known&&!insufficient?balance-total:null,missing:insufficient?total-balance:null}
}
function Amount({value,large=false,negative=false}){
  return <span className={`inline-flex shrink-0 items-center gap-1 tabular-nums ${large?'text-[30px] font-bold leading-none text-[#171717]':'text-xs font-medium'}`}><img src={DIAMOND} alt="" aria-hidden="true" className={large?'h-8 w-8 object-contain':'h-3.5 w-3.5 object-contain'}/><span>{negative&&Number.isSafeInteger(value)?'−':''}{fmt(value)}</span></span>
}
export default function SlotPurchasePopup({kind,quantity=1,unitPrice,balance=null,pending=false,busy=false,loading=false,disabled=false,error='',notice='',onQuantityChange,onConfirm,onClose,onRetry,confirmLabel,cancelLabel,loadingLabel,retryLabel}){
  useDisplayTranslation()
  const locale=String(getDisplayLanguageId()||'en').toLowerCase().split(/[-_]/)[0]
  const t=words[locale==='kh'?'km':locale]||words.en
  const name=t.names[kind==='character'?0:kind==='structure'?1:2]
  const navigate=useNavigate(),titleId=useId(),descriptionId=useId(),panel=useRef(null),cancel=useRef(null)
  const a=slotPurchaseAmounts({quantity,unitPrice,balance,pending})
  const canTopUp=a.insufficient&&!busy&&!loading&&!disabled&&!pending
  useEffect(()=>{
    const previous=document.activeElement
    const oldOverflow=document.body.style.overflow
    document.body.style.overflow='hidden'
    cancel.current?.focus()
    return()=>{document.body.style.overflow=oldOverflow;if(previous?.isConnected)previous.focus?.()}
  },[])
  function keyDown(e){
    if(e.key==='Escape'){e.preventDefault();e.stopPropagation();if(!busy)onClose();return}
    if(e.key!=='Tab')return
    const controls=[...panel.current.querySelectorAll('button:not([disabled]),input:not([disabled]),[href]')]
    if(!controls.length){e.preventDefault();return}
    const first=controls[0],last=controls[controls.length-1]
    if(!controls.includes(document.activeElement)||(e.shiftKey&&document.activeElement===first)||(!e.shiftKey&&document.activeElement===last)){e.preventDefault();(e.shiftKey?last:first).focus()}
  }
  return createPortal(<div className="fixed inset-0 z-[10030] flex items-center justify-center bg-black/60 px-5 py-5" onKeyDown={keyDown}>
    <section ref={panel} role="dialog" aria-modal="true" aria-labelledby={titleId} aria-describedby={descriptionId} className="w-full max-w-[360px] max-h-[90dvh] overflow-y-auto rounded-[24px] bg-white px-5 py-6 text-[#171717] shadow-[0_16px_48px_rgba(0,0,0,.2)]">
      <div className="flex flex-col items-center text-center">
        <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-[#FFF8DF]"><img src={DIAMOND} alt="" className="h-8 w-8 object-contain"/></div>
        <h2 id={titleId} className="text-lg font-bold">{a.insufficient?t.insufficient:t.title(name)}</h2>
        <p id={descriptionId} className="mt-3 text-xs leading-relaxed text-gray-500">{t.description(name,a.valid?quantity:1)}</p>
        <div className="my-5"><Amount value={a.total} large/></div>
      </div>
      {onQuantityChange&&<label className="mb-4 flex items-center justify-between gap-3 text-xs text-gray-500">{t.quantity}<input type="number" min="1" max="1000" step="1" inputMode="numeric" value={quantity} disabled={busy||pending} onChange={e=>onQuantityChange(e.target.value)} className="w-24 rounded-lg border border-gray-200 px-3 py-2 text-right text-sm font-semibold text-[#171717] disabled:opacity-60"/></label>}
      <div className="space-y-2.5 px-1 text-gray-500">
        <div className="flex items-center justify-between gap-3 text-xs"><span>{t.available}</span><Amount value={balance}/></div>
        <div className="flex items-center justify-between gap-3 text-xs"><span>{pending?t.amount:t.deduct}</span><Amount value={a.total} negative={!pending}/></div>
        {!pending&&<div className="flex items-center justify-between gap-3 border-t border-gray-100 pt-2.5 text-xs"><span>{a.insufficient?t.missing:t.remaining}</span><span className={a.insufficient?'text-red-600':''}><Amount value={a.insufficient?a.missing:a.remaining}/></span></div>}
      </div>
      {pending&&<p role="status" className="mt-3 text-center text-xs leading-relaxed text-amber-700">{t.pending}</p>}
      {notice&&<p role="status" className="mt-3 text-center text-xs text-gray-500">{notice}</p>}
      {error&&<p role="alert" className="mt-3 break-words text-center text-xs text-red-600">{error}</p>}
      {onRetry&&error&&!busy&&<button type="button" onClick={onRetry} className="mt-2 w-full text-center text-xs underline">{retryLabel}</button>}
      <div className="mt-5 space-y-2.5">
        <button type="button" disabled={busy||loading||disabled||!a.valid||(!pending&&balance===null)||(!canTopUp&&a.insufficient)} onClick={canTopUp?()=>{onClose();navigate('/wallet')}:onConfirm} className="min-h-11 w-full rounded-full bg-[#FFD43B] px-4 py-3 text-sm font-semibold text-[#171717] disabled:opacity-45">{busy||loading?loadingLabel:canTopUp?t.get:confirmLabel}</button>
        <button ref={cancel} type="button" disabled={busy} onClick={onClose} className="min-h-11 w-full rounded-full border border-gray-200 bg-white px-4 py-3 text-sm font-medium disabled:opacity-45">{cancelLabel}</button>
      </div>
    </section>
  </div>,document.body)
}
