import React,{useState} from 'react'
import {validCode} from '../../pages/referralApi.js'
import {referralErrorDetails} from '../../utils/referralErrorDetails.js'

export default function ReferralInviteCard({code,codeError,writesReady,locale,t,onRetry,notify}) {
  const [expanded,setExpanded]=useState(false)
  const kh=locale==='km'
  const valid=typeof code==='string'&&validCode(code)
  const issue=!valid&&(codeError||!writesReady)?referralErrorDetails(codeError||'REFERRAL_NOT_READY',locale):null
  const link=valid?`https://shadowerabook.site/register?ref=${encodeURIComponent(code)}`:''
  async function copy(value,isCode) {
    try {await navigator.clipboard.writeText(value);notify(isCode?(kh?'បានចម្លងកូដ':'Code copied'):t.copied)}
    catch {notify(t.copyFail,'error')}
  }
  return <section className="sr-card sr-invite-card">
    <div className="sr-invite-heading"><div className="sr-invite-text"><h2>{t.invite}</h2><p className="sr-muted">{kh?'រកចំណូលពីការដោះសោភាគដែលមានសិទ្ធិ។':'Earn from eligible paid unlocks.'}</p><p className="sr-muted">{kh?'12 ខែ · មិនកំណត់ចំនួន':'12 months · Unlimited referrals'}</p></div><div className="sr-invite-rate"><strong>10%</strong><small>{kh?'កម្រៃ':'Commission'}</small></div></div>
    <button type="button" className="sr-button sr-primary" aria-expanded={expanded} onClick={()=>setExpanded(v=>!v)}>{expanded?(kh?'លាក់កូដណែនាំ':'Hide my referral'):(kh?'បង្ហាញកូដណែនាំ':'Show my referral')} <i className={`fa-solid fa-chevron-${expanded?'up':'down'}`} aria-hidden="true"/></button>
    {issue&&<div role="alert" className="sr-invite-details" style={{overflowWrap:'anywhere'}}>
      <strong>{kh?'ការបង្កើត Referral Code':'Referral code creation'}</strong>
      <p className="sr-muted">{issue.message}</p>
      <p className="sr-muted"><code>{issue.code}</code></p>
      {writesReady&&issue.retryable&&<button type="button" className="sr-button" onClick={onRetry}>{t.retry}</button>}
    </div>}
    {expanded&&<div className="sr-invite-details">
      {valid?<><label className="sr-label" htmlFor="sr-code">{t.code}</label><input id="sr-code" readOnly value={code}/><p className="sr-muted">{kh?'កូដផ្ទាល់ខ្លួន មិនអាចប្តូរបាន។':'Your permanent referral code.'}</p>
      <div className="sr-actions">
  <button
    type="button"
    className="sr-button"
    style={{
      fontWeight: 400,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      gap: '6px'
    }}
    onClick={() => copy(code, true)}
  >
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="8" y="8" width="12" height="12" rx="2"/>
      <path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>
    </svg>

    {kh ? 'ចម្លងកូដ' : 'Copy code'}
  </button>

  <button
    type="button"
    className="sr-button"
    style={{
      fontWeight: 400,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      gap: '6px'
    }}
    onClick={() => copy(link, false)}
  >
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/>
      <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>
    </svg>

    {t.copy}
  </button>
</div>
      </>:!issue&&<p role="status" className="sr-muted">{kh?'កំពុងរៀបចំកូដ…':'Preparing your referral code…'}</p>}
    </div>}
  </section>
}
