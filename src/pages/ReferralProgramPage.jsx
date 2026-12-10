import React,{useCallback,useEffect,useMemo,useRef,useState} from 'react'
import {createReferralApi,validCode,decimal} from './referralApi.js'
import {useReferralQuery} from './useReferralQuery.js'
import {Diamond,StateMessage,Pager,dateText,en,km} from './ReferralUi.jsx'
import './referralProgram.css'

// Integration props: verified user/session scope, shared authenticated request
// adapter, canonical navigation, translator overrides, and optional trusted
// reward policy. Remount on auth scope change. Do not infer USD exchange rate.
export default function ReferralProgramPage(props) {
  if(!props.userScope || typeof props.request!=='function') return <p role="status">{props.locale==='km'?km.disabled:en.disabled}</p>
  return <ReferralPageInner key={String(props.userScope)} {...props}/>
}
function ReferralPageInner({userScope,request,onBack,onTransfer,onWithdraw,locale='en',labels,rewardPolicy,initialReferralCode='',writesReady=false}) {
  const t={...(locale==='km'?km:en),...labels}
  const api=useMemo(()=>createReferralApi(request),[request])
  const [tab,setTab]=useState('overview'),[page,setPage]=useState(1),[revision,setRevision]=useState(0)
  const [help,setHelp]=useState(false),[code,setCode]=useState(String(initialReferralCode).toUpperCase().slice(0,32)),[consent,setConsent]=useState(false)
  const [busy,setBusy]=useState(false),[notice,setNotice]=useState('')
  const mutation=useRef(null)
  useEffect(()=>()=>mutation.current?.abort(),[])
  const refresh=()=>setRevision(v=>v+1)
  const loadOverview=useCallback(async signal=>{
    const data=await api.overview(signal)
    if(!data||typeof data!=='object'||Array.isArray(data)||typeof data.ever_bound!=='boolean') throw new Error('REFERRAL_INVALID_DATABASE_RESPONSE')
    return data
  },[api])
  const overview=useReferralQuery(userScope,loadOverview,revision)
  const loadTab=useCallback(signal=>api[tab](page,signal),[api,tab,page])
  const list=useReferralQuery(userScope,tab==='overview'||overview.status!=='success'?null:loadTab,revision)
  const o=overview.data
  const link =
  o?.referral_code && validCode(o.referral_code)
    ? `${window.location.origin}/me/referral?ref=${encodeURIComponent(o.referral_code)}`
    : ''
  async function mutate(fn,clearBinding=false){
    if(!writesReady || mutation.current)return
    const c=new AbortController();mutation.current=c;setBusy(true);setNotice('')
    try{await fn(c.signal);if(!c.signal.aborted){if(clearBinding){setCode('');setConsent(false)}refresh()}}
    catch{if(!c.signal.aborted){setNotice(t.failed);refresh()}}
    finally{if(!c.signal.aborted){setBusy(false);mutation.current=null}}
  }
  async function copy(){try{await navigator.clipboard.writeText(link);setNotice(t.copied)}catch{setNotice(t.copyFail)}}
  function changeTab(next){setPage(1);setTab(next)}
  const slots=Math.max(0,Math.min(10,Number(o?.reward_slots)||0))
  const tabs=['overview','readers','history','rewards']
  const rows=list.data?.items||[]
  return <main className="sr-page">
    <header className="sr-header"><button type="button" className="sr-icon-button" onClick={onBack} disabled={!onBack} aria-label={t.back}><i className="fa-solid fa-chevron-left text-[17px]" aria-hidden="true"/></button><h1>{t.title}</h1><button type="button" className="sr-icon-button" aria-expanded={help} onClick={()=>setHelp(v=>!v)} aria-label={t.help}>?</button></header>
    {help&&<section className="sr-card"><h2>{t.help}</h2><p>{t.helpText}</p></section>}
    {notice&&<p className="sr-message" role="status">{notice}</p>}
    <StateMessage state={overview} t={t} onRetry={refresh}/>
    {o&&<>
      <section className="sr-card sr-wallet">
        <p className="sr-muted">{t.balance}</p><div className="sr-balance"><Diamond value={o.available_diamonds} t={t}/></div>
        <div className="sr-metrics"><div><span>{t.earnings}</span><Diamond value={o.net_earned_diamonds} t={t}/></div><div><span>{t.reserved}</span><Diamond value={o.reserved_diamonds} t={t}/></div></div>
        <div className="sr-actions"><button type="button" className="sr-button" onClick={onTransfer} disabled={!onTransfer}>{t.transfer}</button><button type="button" className="sr-button sr-primary" onClick={onWithdraw} disabled={!onWithdraw}>{t.withdraw}</button></div><p className="sr-muted">{t.withdrawalNote}</p>
      </section>
      <section className="sr-card sr-counts" aria-label={t.total}>{[['total','total_referrals'],['active','active_referrals'],['expired','expired_referrals']].map(([label,key])=><div key={key}><strong>{decimal(o[key])}</strong><span>{t[label]}</span></div>)}</section>
      <nav className="sr-tabs" aria-label={t.title}>{tabs.map(k=><button type="button" key={k} aria-current={tab===k?'page':undefined} onClick={()=>changeTab(k)}>{t[k]}</button>)}</nav>
      {tab==='overview'?<>
        <section className="sr-card"><div className="sr-split"><div><h2>{t.invite}</h2><p className="sr-muted">{t.inviteDesc}</p></div><strong className="sr-rate">10%</strong></div>
          {link?<><label className="sr-label" htmlFor="sr-code">{t.code}</label><input id="sr-code" readOnly value={o.referral_code}/><label className="sr-label" htmlFor="sr-link">{t.linkLabel}</label><input id="sr-link" readOnly value={link}/><button type="button" className="sr-button sr-primary" onClick={copy}>{t.copy}</button></>:<button type="button" disabled={busy||!writesReady} className="sr-button sr-primary" onClick={()=>mutate(api.ensureCode)}>{t.createCode}</button>}
        </section>
        {!o.milestone_granted&&<section className="sr-card"><div className="sr-split"><h2>{t.rewardTitle}</h2><strong>{slots}/10</strong></div><p className="sr-muted">{t.rewardDesc}</p><progress value={slots} max="10" aria-label={t.rewardTitle}/><div className="sr-slots">{Array.from({length:10},(_,i)=><span key={i} className={i<slots?'sr-done':''}>{i<slots?'✓':i+1}</span>)}</div>
          {rewardPolicy?<><div className="sr-metrics"><div><span>{t.reader}</span><strong>{decimal(rewardPolicy.coinsPerReader)} {t.coins}</strong><span>{decimal(rewardPolicy.vouchersPerReader)} {t.vouchers}</span></div><div><span>10 / 10</span><strong>{decimal(rewardPolicy.milestoneCoins)} {t.coins}</strong><span>{decimal(rewardPolicy.milestoneVouchers)} {t.vouchers}</span></div></div></>:<p className="sr-muted">{t.rewardNote}</p>}
        </section>}
        {o.ever_bound===false&&<section className="sr-card"><h2>{t.join}</h2><form onSubmit={e=>{e.preventDefault();if(validCode(code)&&consent&&!busy)mutate(signal=>api.bind(code,signal),true)}}><input aria-label={t.join} value={code} maxLength={32} autoComplete="off" onChange={e=>setCode(e.target.value.toUpperCase())}/><label className="sr-consent"><input type="checkbox" checked={consent} onChange={e=>setConsent(e.target.checked)}/><span>{t.consent}</span></label><button type="submit" className="sr-button sr-primary" disabled={!writesReady||busy||!consent||!validCode(code)}>{t.connect}</button></form></section>}
      </>:<section className="sr-card"><h2>{t[tab]}</h2><StateMessage state={list} t={t} onRetry={refresh}/>{list.status==='success'&&<>{rows.length===0&&<p className="sr-muted">{t.empty}</p>}{rows.map(row=>tab==='readers'?<article className="sr-record" key={row.reader_id}><div><strong>{t.reader} · {String(row.reader_id).slice(0,8)}</strong><small>{t.joined}: {dateText(row.linked_at,locale)}</small><small>{t.expires}: {dateText(row.expires_at,locale)}</small><small>{row.qualified?t.qualified:t.pending}</small></div><div><Diamond value={row.net_commission_diamonds} t={t}/><small>{row.status==='active'?t.active:row.status==='expired'?t.expired:row.status}</small></div></article>:tab==='history'?<article className="sr-record" key={row.id}><div><strong>{t[row.event_kind]||row.event_kind.replaceAll('_',' ')}</strong><small>{dateText(row.created_at,locale)}</small></div><div><Diamond value={row.balance_delta} t={t}/>{Number(row.reserved_delta)!==0&&<small>{t.reserved}: {decimal(row.reserved_delta)}</small>}</div></article>:<article className="sr-record" key={row.id}><div><strong>{row.reward_kind==='milestone'?'10 / 10':`${t.reader} ${row.reward_slot}`}</strong><small>{dateText(row.created_at,locale)}</small></div><div><strong>{decimal(row.coins)} {t.coins}</strong><small>{decimal(row.vouchers)} {t.vouchers}</small></div></article>)}</>}
      <Pager data={list.data} page={page} onPage={setPage} t={t} busy={list.status==='loading'}/></section>}
    </>}
  </main>
}
