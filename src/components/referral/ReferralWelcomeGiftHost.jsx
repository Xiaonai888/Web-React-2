import React,{useEffect,useRef,useState,useSyncExternalStore} from 'react'
import {API_BASE_URL,getAuthToken} from '../../config/api.js'
import {getReaderSessionIdentity,isSameReaderSession} from '../../utils/readerActiveAccount.js'
import {subscribeReaderAccountChanges} from '../../utils/readerAccountSessionManager.js'
import {getDisplayLanguageId,useDisplayTranslation} from '../../utils/displayLanguage.js'
import {REFERRAL_WELCOME_GIFT_EVENT,giftForScope,readerGiftScope} from '../../utils/referralWelcomeGiftEvent.js'
import {claimReferralWelcomeGift} from '../../services/referralWelcomeGiftClaim.js'
import ReferralWelcomeGiftPopup from './ReferralWelcomeGiftPopup.jsx'
// Mount once at App root. No request on mount, route change, or account change.
export default function ReferralWelcomeGiftHost(){
  const token=useSyncExternalStore(subscribeReaderAccountChanges,getAuthToken,()=>''),identity=getReaderSessionIdentity(token),scope=readerGiftScope(identity)
  useDisplayTranslation()
  return scope?<GiftSession key={scope} token={token} scope={scope} userId={identity.userId} locale={getDisplayLanguageId()}/>:null
}
function GiftSession({token,scope,userId,locale}){
  const [gift,setGift]=useState(null),[busy,setBusy]=useState(false),[error,setError]=useState(false)
  const request=useRef(null),seen=useRef(new Set())
  const current=()=>isSameReaderSession(token,getAuthToken())
  useEffect(()=>{
    const receive=e=>{
      if(!current())return
      const next=giftForScope(e.detail,scope)
      if(!next||seen.current.has(next.mailId))return
      seen.current.add(next.mailId);setError(false);setGift(next)
    }
    window.addEventListener(REFERRAL_WELCOME_GIFT_EVENT,receive)
    return ()=>{window.removeEventListener(REFERRAL_WELCOME_GIFT_EVENT,receive);request.current?.abort();request.current=null}
  },[scope,token])
  async function claim(){
    if(!gift||request.current||!current())return
    const controller=new AbortController();request.current=controller;setBusy(true);setError(false)
    try{
      const result=await claimReferralWelcomeGift({baseUrl:API_BASE_URL,token,userId,mailId:gift.mailId,isCurrent:current,signal:controller.signal})
      if(!controller.signal.aborted&&current()){
        setGift(null)
        window.dispatchEvent(new CustomEvent('shadow-wallet-updated',{detail:result.wallet}))
        window.dispatchEvent(new CustomEvent('shadow:wallet-updated',{detail:result.wallet}))
      }
    }catch{if(!controller.signal.aborted&&current())setError(true)}
    finally{if(request.current===controller){request.current=null;setBusy(false)}}
  }
  if(!gift||!current())return null
  return <ReferralWelcomeGiftPopup gift={gift} locale={locale} busy={busy} error={error} onClaim={claim} onLater={()=>{if(!request.current)setGift(null)}}/>
}
