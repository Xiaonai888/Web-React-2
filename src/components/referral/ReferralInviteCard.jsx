import React,{useState} from 'react'
import {validCode} from '../../pages/referralApi.js'

export default function ReferralInviteCard({code,codeUnavailable,writesReady,locale,t,onRetry,notify}) {
  const [expanded,setExpanded]=useState(false)
  const kh=locale==='km'
  const valid=typeof code==='string'&&validCode(code)
  // Keep existing invitation route until Register integration is installed.
  // Do not publish a new signup URL before it can consume referral codes.
  const link=valid?`https://shadowerabook.site/me/referral?ref=${encodeURIComponent(code)}`:''
  async function copy(value,isCode) {
    try {await navigator.clipboard.writeText(value);notify(isCode?(kh?'បានចម្លងកូដ':'Code copied'):t.copied)}
    catch {notify(t.copyFail,'error')}
  }
  return <section className="sr-card sr-invite-card">
    <div className="sr-invite-heading"><div className="sr-invite-text"><h2>{t.invite}</h2><p className="sr-muted">{kh?'រកចំណូលពីការដោះសោភាគដែលមានសិទ្ធិ។':'Earn from eligible paid unlocks.'}</p><p className="sr-muted">{kh?'12 ខែ · មិនកំណត់ចំនួន':'12 months · Unlimited referrals'}</p></div><div className="sr-invite-rate"><strong>10%</strong><small>{kh?'កម្រៃ':'Commission'}</small></div></div>
    <button type="button" className="sr-button sr-primary" aria-expanded={expanded} onClick={()=>setExpanded(v=>!v)}>{expanded?(kh?'លាក់កូដណែនាំ':'Hide my referral'):(kh?'បង្ហាញកូដណែនាំ':'Show my referral')} <i className={`fa-solid fa-chevron-${expanded?'up':'down'}`} aria-hidden="true"/></button>
    {expanded&&<div className="sr-invite-details">
      {valid?<><label className="sr-label" htmlFor="sr-code">{t.code}</label><input id="sr-code" readOnly value={code}/><p className="sr-muted">{kh?'កូដផ្ទាល់ខ្លួន មិនអាចប្តូរបាន។':'Your permanent referral code.'}</p><div className="sr-actions"><button type="button" className="sr-button" onClick={()=>copy(code,true)}><i className="fa-regular fa-copy" aria-hidden="true"/> {kh?'ចម្លងកូដ':'Copy code'}</button><button type="button" className="sr-button" onClick={()=>copy(link,false)}><i className="fa-solid fa-link" aria-hidden="true"/> {t.copy}</button></div></>:<><p role="status" className="sr-muted">{!writesReady?t.disabled:codeUnavailable?(kh?'មិនអាចទាញកូដបាន។':'Your referral code is temporarily unavailable.'):(kh?'កំពុងរៀបចំកូដ…':'Preparing your referral code…')}</p>{writesReady&&codeUnavailable&&<button type="button" className="sr-button" onClick={onRetry}>{t.retry}</button>}</>}
    </div>}
  </section>
}
