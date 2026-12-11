import { useEffect, useRef, useState } from 'react'
import { X } from 'lucide-react'
import { getAuthToken } from '../../../../config/api'
import { getReaderSessionIdentity, isActiveReaderSession } from '../../../../utils/readerActiveAccount'
import { fetchSlotPurchaseInfo, purchaseRelationshipSlot } from '../../../../services/characterRelationships.service'
import { crId, crRequestId } from '../../../../utils/characterRelationshipRules'

function pendingKey(token,kind,id) {
  const identity=getReaderSessionIdentity(token)
  return identity ? `shadow_cr_purchase_v1:${encodeURIComponent(identity.userId)}:${kind}:${id || 'root'}` : null
}
export function readPendingRelationshipPurchase(kind, id=null, token=getAuthToken()) {
  try {const key=pendingKey(token,kind,id);const value=key&&localStorage.getItem(key);return crId(value)?value:null} catch {return null}
}
// Never auto-debit. Persist the request ID before sending; uncertain responses reuse it.
export default function RelationshipSlotPurchase({kind,structureId=null,text,onClose,onPurchased,onFreeSlotAvailable=onClose,onLimit=onClose}) {
  const token=useRef(getAuthToken()).current
  const [pending,setPending]=useState(()=>readPendingRelationshipPurchase(kind,structureId,token))
  const [info,setInfo]=useState(null),[error,setError]=useState(''),[busy,setBusy]=useState(false),[reload,setReload]=useState(0)
  const running=useRef(false), alive=useRef(false)
  const price=kind==='structure'?10:1
  useEffect(()=>{
    alive.current=true; const controller=new AbortController();setInfo(null);setError('')
    fetchSlotPurchaseInfo({token,signal:controller.signal}).then(data=>{if(!controller.signal.aborted)setInfo(data)}).catch(e=>{if(!controller.signal.aborted)setError(e.message||text('failed'))})
    return()=>{alive.current=false;controller.abort()}
  },[token,reload])
  async function confirm() {
    if(running.current||!info?.purchase_enabled||(!pending&&info.diamond_balance<price)||!isActiveReaderSession(token))return
    running.current=true;setBusy(true);setError('')
    let id
    try {
      const key=pendingKey(token,kind,structureId)
      if(!key)throw new Error(text('noStorage'))
      try {
        id=readPendingRelationshipPurchase(kind,structureId,token)||pending||crRequestId()
        localStorage.setItem(key,id)
        if(localStorage.getItem(key)!==id)throw new Error('Storage unavailable')
      } catch {throw new Error(text('noStorage'))}
      setPending(id)
      await purchaseRelationshipSlot({kind,structure_id:structureId,expected_price:price,request_id:id},{token})
      if(!isActiveReaderSession(token))return
      try {if(localStorage.getItem(key)===id)localStorage.removeItem(key)} catch {}
      if(alive.current){setPending(null);onPurchased()}
    } catch(e) {
      // SQL checks an existing receipt FIRST. This specific rejection confirms
      // the request has no receipt: either a free slot exists or the hard cap was reached.
      if(['CR_FREE_SLOT_AVAILABLE','CR_SLOT_LIMIT'].includes(e.code) && id && isActiveReaderSession(token)){
        try {const key=pendingKey(token,kind,structureId);if(localStorage.getItem(key)===id)localStorage.removeItem(key)} catch {}
        if(alive.current){setPending(null);if(e.code==='CR_SLOT_LIMIT')onLimit();else onFreeSlotAvailable()}
      } else if(alive.current&&isActiveReaderSession(token))setError(e.message||text('failed'))
    } finally {running.current=false;if(alive.current)setBusy(false)}
  }
  return <div role="dialog" aria-modal="true" aria-label={text('buy')} className="fixed inset-0 z-[200] flex items-center justify-center bg-black/40 p-4">
    <div className="w-full max-w-sm space-y-4 rounded-2xl bg-white p-4 text-[#171923] shadow-lg">
      <header className="flex items-center justify-between gap-2"><h2 className="font-semibold">{text('buy')}</h2><button type="button" autoFocus disabled={busy} onClick={onClose} aria-label={text('cancel')} className="p-2"><X size={20}/></button></header>
      <p className="text-sm">{text(kind==='structure'?'structureSlot':'memberSlot')}</p>
      <div className="flex justify-between text-sm"><span>{text('cost')}</span><strong className="flex items-center gap-1"><img src="/assets/Icons/Diamond.svg" alt="" className="h-5 w-5"/>{price}</strong></div>
      {info&&<div className="flex justify-between text-sm"><span>{text('balance')}</span><span>{info.diamond_balance.toLocaleString()}</span></div>}
      {pending&&<p role="status" className="text-xs text-amber-700">{text('pending')}</p>}
      {!info&&!error&&<p role="status" className="text-sm">{text('loading')}</p>}
      {info&&!info.purchase_enabled&&<p className="text-sm text-gray-500">{text('disabled')}</p>}
      {info&&!pending&&info.diamond_balance<price&&<p className="text-sm text-red-600">{text('lowBalance')}</p>}
      {error&&<p role="alert" className="break-words text-sm text-red-600">{error}</p>}
      {!info&&error&&<button type="button" onClick={()=>setReload(x=>x+1)} className="text-sm underline">{text('retry')}</button>}
      <button type="button" disabled={busy||!info?.purchase_enabled||(!pending&&info.diamond_balance<price)} onClick={confirm} className="w-full rounded-xl bg-[#171923] p-3 font-semibold text-white disabled:opacity-50">{busy?text('loading'):text(pending?'retryPurchase':'confirm')}</button>
    </div>
  </div>
}
