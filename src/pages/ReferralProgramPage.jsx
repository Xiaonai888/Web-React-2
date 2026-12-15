import React,{useCallback,useEffect,useMemo,useRef,useState} from 'react'
import {createReferralApi,validCode,decimal} from './referralApi.js'
import {useReferralQuery} from './useReferralQuery.js'
import {Diamond,StateMessage,Pager,dateText,en,km} from './ReferralUi.jsx'
import {ReferralDialog,ReferralHelpDialog,ReferralToast,useReferralToast} from '../components/referral/ReferralFeedback.jsx'
import ReferralInviteCard from '../components/referral/ReferralInviteCard.jsx'
import ReferralRewardsCard from '../components/referral/ReferralRewardsCard.jsx'
import {readPendingRegistration,clearRegistrationInvite,REFERRAL_REGISTRATION_EVENT} from '../utils/referralRegistration.js'
import {referralErrorDetails} from '../utils/referralErrorDetails.js'
import {announceReferralWelcomeGift} from '../utils/referralWelcomeGiftEvent.js'
import './referralProgram.css'
import './referralExperience.css'

function ReferralLoadIssue({issue,label,t,onRetry}) {
  return <div role="alert" className="sr-card" style={{overflowWrap:'anywhere'}}>
    <strong>{label}</strong><p>{issue.message}</p><p className="sr-muted"><code>{issue.code}</code></p>
    {issue.retryable&&<button type="button" className="sr-button" onClick={onRetry}>{t.retry}</button>}
  </div>
}

// Existing authenticated request, wallet, history and server binding remain intact.
export default function ReferralProgramPage(props) {
  if(!props.userScope || typeof props.request!=='function') return <p role="status">{props.locale==='km'?km.disabled:en.disabled}</p>
  return <ReferralPageInner key={String(props.userScope)} {...props}/>
}
function ReferralPageInner({userScope,userId,request,onBack,onTransfer,onWithdraw,isCurrent,locale='en',labels,rewardPolicy,initialReferralCode='',writesReady=false}) {
  const t={...(locale==='km'?km:en),...labels},kh=locale==='km'
  const api=useMemo(()=>createReferralApi(request),[request])
  const [tab,setTab]=useState('overview'),[page,setPage]=useState(1),[revision,setRevision]=useState(0)
  const [pending,setPending]=useState(()=>readPendingRegistration(userId))
  const [help,setHelp]=useState(false),[code,setCode]=useState(String(initialReferralCode||pending?.inviteCode||'').toUpperCase().slice(0,32)),[consent,setConsent]=useState(false)
  const [confirmCode,setConfirmCode]=useState(null),[busy,setBusy]=useState(false)
  const {notice,notify}=useReferralToast()
  const mutation=useRef(null)
  useEffect(()=>()=>{mutation.current?.abort();mutation.current=null},[])
  const refresh=()=>setRevision(v=>v+1)
  useEffect(()=>{
    const onRegistration=e=>{if(e.detail?.readerId!==userId)return;setPending(readPendingRegistration(userId));if(e.detail.linked)refresh()}
    window.addEventListener(REFERRAL_REGISTRATION_EVENT,onRegistration)
    return ()=>window.removeEventListener(REFERRAL_REGISTRATION_EVENT,onRegistration)
  },[userId])
  const loadOverview=useCallback(async signal=>{
    const data=await api.overview(signal)
    if(!data||typeof data!=='object'||Array.isArray(data)||typeof data.ever_bound!=='boolean') throw new Error('REFERRAL_INVALID_DATABASE_RESPONSE')
    // Existing idempotent /code RPC issues a stable 32-character code.
    // Never generate locally, rotate an existing code, or hide wallet data
    // when the code endpoint is temporarily unavailable.
    if(data.referral_code==null||data.referral_code==='') {
      if(signal.aborted)return {...data}
      if(!writesReady)return {...data,codeError:'REFERRAL_NOT_READY'}
      try {
        const result=await api.ensureCode(signal)
        if(typeof result?.code!=='string'||!validCode(result.code))throw new Error('REFERRAL_INVALID_DATABASE_RESPONSE')
        return {...data,referral_code:result.code,codeError:null}
      } catch(error) {return {...data,codeError:referralErrorDetails(error).code}}
    }
    return {...data,codeError:typeof data.referral_code==='string'&&validCode(data.referral_code)?null:'REFERRAL_INVALID_DATABASE_RESPONSE'}
  },[api,writesReady])
  const overview=useReferralQuery(userScope,loadOverview,revision)
  const loadTab=useCallback(signal=>api[tab](page,signal),[api,tab,page])
  const list=useReferralQuery(userScope,tab==='overview'||overview.status!=='success'?null:loadTab,revision)
  const o=overview.data
  const overviewIssue=overview.status==='error'?referralErrorDetails(overview.error,locale):null
  const listIssue=list.status==='error'?referralErrorDetails(list.error,locale):null
  async function join(confirmedCode){
    if(!writesReady||mutation.current||!consent||!validCode(confirmedCode)||confirmedCode!==code||o?.ever_bound!==false)return
    const c=new AbortController();mutation.current=c;setBusy(true);setConfirmCode(null)
    try{
      const result = await api.bind(confirmedCode,c.signal)

if (!c.signal.aborted && isCurrent?.()) {
  clearRegistrationInvite(userId)
  setPending(readPendingRegistration(userId))
  setCode('')
  setConsent(false)
  notify(kh?'បានភ្ជាប់ Referral ដោយជោគជ័យ។':'Referral joined successfully.')
  announceReferralWelcomeGift(result, userScope)
  refresh()
}
    }catch(err){
      if(!c.signal.aborted){
        const messages={REFERRAL_CODE_INVALID:t.invalidCode,REFERRAL_SELF_BIND:kh?'មិនអាចណែនាំខ្លួនឯងបានទេ។':'You cannot use your own referral code.',REFERRAL_ACCOUNT_NOT_ELIGIBLE:kh?'សូមផ្ទៀងផ្ទាត់ Email ជាមុន។':'Verify your email first.',REFERRAL_ALREADY_BOUND:kh?'គណនីនេះបានភ្ជាប់រួចហើយ។':'This account is already linked.'}
        const issue=referralErrorDetails(err,locale)
        notify(`${messages[issue.code]||issue.message} (${issue.code})`,'error');refresh()
      }
    }finally{if(mutation.current===c){mutation.current=null;if(!c.signal.aborted)setBusy(false)}}
  }
  function changeTab(next){setPage(1);setTab(next)}
  const slots=Math.max(0,Math.min(10,Number(o?.reward_slots)||0))
  const tabs=['overview','readers','history','rewards']
  const rows=list.data?.items||[]
  return <main className="sr-page">
    <header className="sr-header"><button type="button" className="sr-icon-button" onClick={onBack} disabled={!onBack} aria-label={t.back}><i className="fa-solid fa-chevron-left text-[17px]" aria-hidden="true"/></button><h1>{t.title}</h1><button type="button" className="sr-icon-button" aria-expanded={help} aria-haspopup="dialog" onClick={()=>setHelp(true)} aria-label={t.help}>?</button></header>
    {help&&<ReferralHelpDialog locale={locale} t={t} onClose={()=>setHelp(false)}/>}
    {confirmCode&&<ReferralDialog title={kh?'បញ្ជាក់ការភ្ជាប់ Referral':'Confirm referral'} closeLabel={t.close} onClose={()=>setConfirmCode(null)} actions={<><button type="button" className="sr-button" onClick={()=>setConfirmCode(null)}>{t.cancel}</button><button type="button" className="sr-button sr-primary" disabled={busy||!writesReady} onClick={()=>join(confirmCode)}>{t.confirm}</button></>}><p>{t.consent}</p><p className="sr-muted">{confirmCode}</p></ReferralDialog>}
    <ReferralToast notice={notice}/>
    {overviewIssue?<ReferralLoadIssue issue={overviewIssue} label={kh?'ទិន្នន័យ Referral':'Referral overview'} t={t} onRetry={refresh}/>:<StateMessage state={overview} t={t} onRetry={refresh}/>}
    {o&&<>
      <section className="sr-card sr-wallet">
        <p className="sr-muted">{t.balance}</p><div className="sr-balance"><Diamond value={o.available_diamonds} t={t}/></div>
        <div className="sr-metrics"><div><span>{t.earnings}</span><Diamond value={o.net_earned_diamonds} t={t}/></div><div><span>{t.reserved}</span><Diamond value={o.reserved_diamonds} t={t}/></div></div>
        <div className="sr-actions"><button type="button" className="sr-button" onClick={onTransfer} disabled={!onTransfer}>{t.transfer}</button><button type="button" className="sr-button sr-primary" onClick={onWithdraw} disabled={!onWithdraw}>{t.withdraw}</button></div><p className="sr-muted">{t.withdrawalNote}</p>
      </section>
      <section className="sr-card sr-counts" aria-label={t.total}>{[['total','total_referrals'],['active','active_referrals'],['expired','expired_referrals']].map(([label,key])=><div key={key}><strong>{decimal(o[key])}</strong><span>{t[label]}</span></div>)}</section>
      <nav className="sr-tabs" aria-label={t.title}>{tabs.map(k=><button type="button" key={k} aria-current={tab===k?'page':undefined} onClick={()=>changeTab(k)}>{t[k]}</button>)}</nav>
      {tab==='overview'?<>
        {pending?.inviteCode&&o.ever_bound===false&&<p className="sr-muted" role="status">{pending.inviteStatus==='rejected'?(kh?'កូដដែលបានបញ្ចូលពេលចុះឈ្មោះមិនអាចភ្ជាប់បាន។ សូមកែវាខាងក្រោម។':'Your signup referral could not be linked. Update the code below.'):(kh?'កូដពេលចុះឈ្មោះត្រូវបានរក្សាទុក។ ភ្ជាប់ក្រោយការផ្ទៀងផ្ទាត់ Email។':'Your signup referral is saved. It links after email verification; you may also retry below.')}</p>}
        <ReferralInviteCard code={o.referral_code} codeError={o.codeError} writesReady={writesReady} locale={locale} t={t} onRetry={refresh} notify={notify}/>
        <ReferralRewardsCard slots={slots} milestoneGranted={o.milestone_granted===true} rewardPolicy={o.reward_policy??rewardPolicy} locale={locale} t={t}/>
        {o.ever_bound===false&&<section className="sr-card"><h2>{t.join}</h2><form onSubmit={e=>{e.preventDefault();if(writesReady&&validCode(code)&&consent&&!busy)setConfirmCode(code)}}><input aria-label={t.join} value={code} maxLength={32} autoComplete="off" onChange={e=>{setCode(e.target.value.toUpperCase());setConsent(false)}}/><label className="sr-consent"><input type="checkbox" checked={consent} onChange={e=>setConsent(e.target.checked)}/><span>{t.consent}</span></label><button type="submit" className="sr-button sr-primary" disabled={!writesReady||busy||!consent||!validCode(code)}>{t.connect}</button></form></section>}
      </>:<section className="sr-card"><h2>{t[tab]}</h2>{listIssue?<ReferralLoadIssue issue={listIssue} label={t[tab]} t={t} onRetry={refresh}/>:<StateMessage state={list} t={t} onRetry={refresh}/>}{list.status==='success'&&<>{rows.length===0&&<p className="sr-muted">{t.empty}</p>}{rows.map(row=>tab==='readers'?<article className="sr-record" key={row.reader_id}><div><strong>{t.reader} · {String(row.reader_id).slice(0,8)}</strong><small>{t.joined}: {dateText(row.linked_at,locale)}</small><small>{t.expires}: {dateText(row.expires_at,locale)}</small><small>{row.qualified?t.qualified:t.pending}</small></div><div><Diamond value={row.net_commission_diamonds} t={t}/><small>{row.status==='active'?t.active:row.status==='expired'?t.expired:row.status}</small></div></article>:tab==='history'?<article className="sr-record" key={row.id}><div><strong>{t[row.event_kind]||row.event_kind.replaceAll('_',' ')}</strong><small>{dateText(row.created_at,locale)}</small></div><div><Diamond value={row.balance_delta} t={t}/>{Number(row.reserved_delta)!==0&&<small>{t.reserved}: {decimal(row.reserved_delta)}</small>}</div></article>:<article className="sr-record" key={row.id}><div><strong>{row.reward_kind==='milestone'?'10 / 10':`${t.reader} ${row.reward_slot}`}</strong><small>{dateText(row.created_at,locale)}</small></div><div><strong>{decimal(row.coins)} {t.coins}</strong><small>{decimal(row.vouchers)} {t.vouchers}</small></div></article>)}</>}
      <Pager data={list.data} page={page} onPage={setPage} t={t} busy={list.status==='loading'}/></section>}
    </>}
  </main>
}
