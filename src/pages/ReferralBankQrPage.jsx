import React,{useCallback,useEffect,useRef,useState} from 'react'
import {useReferralQuery} from './useReferralQuery.js'
import {StateMessage,en,km} from './ReferralUi.jsx'
import {referralData,referralQrUploadUrl} from '../services/referralRuntimeRequest.js'
import './referralProgram.css'
const MIME=['image/png','image/jpeg','image/webp']
const validId=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i
const labels={en:{title:'Bank QR',bank:'Bank name',account:'Account holder name',file:'Bank QR image (PNG, JPG or WebP, up to 2 MB)',submit:'Upload for review',pending:'Awaiting owner review',uploading:'Upload not completed. Select the same file to resume, or discard the draft.',discard:'Discard request',none:'No open QR review. An approved profile is separate from this review.',done:'Request submitted. The QR is not verified until the owner reviews it.',failed:'Could not complete the action. Refresh the review before retrying.',confirm:'I confirm that this is my own bank account and the name is correct.'},km:{title:'QR ធនាគារ',bank:'ឈ្មោះធនាគារ',account:'ឈ្មោះម្ចាស់គណនី',file:'រូប QR (PNG, JPG ឬ WebP អតិបរមា 2 MB)',submit:'ផ្ញើឱ្យពិនិត្យ',pending:'កំពុងរង់ចាំ Owner ពិនិត្យ',uploading:'មិនទាន់ Upload ចប់។ ជ្រើសរូបដដែលដើម្បីបន្ត ឬបោះបង់សំណើ។',discard:'បោះបង់សំណើ',none:'គ្មានសំណើ QR កំពុងពិនិត្យ។ QR ដែលបានអនុម័តត្រូវបានរក្សាទុកដោយឡែក។',done:'បានផ្ញើសំណើ។ QR មិនទាន់បានផ្ទៀងផ្ទាត់រហូតដល់ Owner ពិនិត្យ។',failed:'មិនអាចបញ្ចប់បាន។ សូម Refresh មុនព្យាយាមម្ដងទៀត។',confirm:'ខ្ញុំបញ្ជាក់ថានេះជាគណនីធនាគាររបស់ខ្ញុំ និងឈ្មោះត្រឹមត្រូវ។'}}
export default function ReferralBankQrPage({userScope,userId,request,isCurrent,onBack,locale='en'}){
  const t={...(locale==='km'?km:en),...labels[locale==='km'?'km':'en']}
  const [revision,setRevision]=useState(0),[bank,setBank]=useState(''),[account,setAccount]=useState(''),[file,setFile]=useState(null),[consent,setConsent]=useState(false),[busy,setBusy]=useState(false),[notice,setNotice]=useState('')
  const controller=useRef(null),refresh=()=>setRevision(v=>v+1)
  useEffect(()=>()=>controller.current?.abort(),[])
  const call=useCallback(async(path,body,signal)=>referralData(await request({path:`/api/referral/payment/profile/${path}`,method:body===undefined?'GET':'POST',body,signal})),[request])
  const load=useCallback(signal=>call('review',undefined,signal),[call])
  const state=useReferralQuery(userScope,load,revision),review=state.data
  const validReview=r=>r&&validId.test(r.id)&&r.user_id===userId
  const assertCurrent=c=>{if(c.signal.aborted||!isCurrent())throw new Error('REFERRAL_SESSION_CHANGED')}
  async function perform(fn){if(controller.current)return;const c=new AbortController();controller.current=c;setBusy(true);setNotice('');try{await fn(c);assertCurrent(c);refresh()}catch{if(!c.signal.aborted){setNotice(t.failed);refresh()}}finally{if(!c.signal.aborted){setBusy(false);controller.current=null}}}
  async function upload(c){
    if(state.status!=='success'||review?.status==='pending'||!file||!MIME.includes(file.type)||file.size<100||file.size>2097152||!consent)throw new Error('REFERRAL_PAYMENT_PROFILE_INVALID')
    const bankName=(review?.status==='uploading'?review.bank_name:bank).trim(),accountName=(review?.status==='uploading'?review.account_name:account).trim()
    if(!bankName||bankName.length>120||accountName.length<2||accountName.length>150)throw new Error('REFERRAL_PAYMENT_PROFILE_INVALID')
    const init=await call('init',{bank_name:bankName,account_name:accountName,mime_type:file.type,file_size:file.size},c.signal)
    assertCurrent(c);if(!validReview(init)||init.status!=='uploading')throw new Error('REFERRAL_INVALID_DATABASE_RESPONSE')
    const url=referralQrUploadUrl(init.upload_url,userId,init.id,file.type)
    const result=await window.fetch(url,{method:'PUT',body:file,headers:{'Content-Type':file.type},credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',signal:c.signal})
    if(!result.ok)throw new Error('REFERRAL_PRIVATE_QR_UNAVAILABLE')
    assertCurrent(c);const saved=await call('finalize',{id:init.id},c.signal)
    if(!validReview(saved)||saved.id!==init.id||saved.status!=='pending')throw new Error('REFERRAL_INVALID_DATABASE_RESPONSE')
    assertCurrent(c);setNotice(t.done);setFile(null);setConsent(false)
  }
  return <main className="sr-page"><header className="sr-header"><button type="button" className="sr-icon-button" onClick={onBack} aria-label={t.back}><i className="fa-solid fa-chevron-left text-[17px]" aria-hidden="true"/></button><h1>{t.title}</h1></header><StateMessage state={state} t={t} onRetry={refresh}/>{notice&&<p role="status" className="sr-message">{notice}</p>}{state.status==='success'&&<section className="sr-card">{review?<><p>{review.status==='pending'?t.pending:t.uploading}</p><p>{review.bank_name} · {review.account_name}</p><button type="button" disabled={busy||!validReview(review)} className="sr-button" onClick={()=>perform(async c=>{const saved=await call('discard',{id:review.id},c.signal);if(!validReview(saved)||saved.status!=='discarded')throw new Error('REFERRAL_INVALID_DATABASE_RESPONSE');setConsent(false)})}>{t.discard}</button></>:<p>{t.none}</p>}{review?.status!=='pending'&&<form onSubmit={e=>{e.preventDefault();perform(upload)}}>{!review&&<><label className="sr-label">{t.bank}<input value={bank} required maxLength={120} onChange={e=>{setBank(e.target.value);setConsent(false)}}/></label><label className="sr-label">{t.account}<input value={account} required maxLength={150} onChange={e=>{setAccount(e.target.value);setConsent(false)}}/></label></>}<label className="sr-label">{t.file}<input type="file" accept="image/png,image/jpeg,image/webp" required onChange={e=>{setFile(e.target.files?.[0]||null);setConsent(false)}}/></label><label className="sr-consent"><input type="checkbox" checked={consent} onChange={e=>setConsent(e.target.checked)}/>{t.confirm}</label><button type="submit" className="sr-button sr-primary" disabled={busy||!consent||!file}>{busy?t.loading:t.submit}</button></form>}</section>}<button type="button" className="sr-button" disabled={busy} onClick={refresh}>{t.retry}</button></main>
}
