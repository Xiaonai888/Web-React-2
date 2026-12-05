import React,{useCallback,useMemo,useState} from 'react'
import {createReferralApi} from './referralApi.js'
import {useReferralQuery} from './useReferralQuery.js'
import {Diamond,StateMessage} from './ReferralUi.jsx'
import {transferCheck,wholeMax,diamondUnits} from './referralMoney.js'
import {useReferralOperation} from './useReferralOperation.js'
import ReferralTransactionHistory,{financeLabels,FinanceHeader,OperationNotice} from './ReferralTransactionHistory.jsx'
import './referralProgram.css'
// Route wrapper injects shared authenticated request and secure intent journal.
// Reader balance is optional, from the existing wallet service, never guessed.
export default function ReferralTransferPage(props){if(!props.userScope||typeof props.request!=='function')return <p role="status">{financeLabels(props.locale,props.labels).disabled}</p>;return <TransferInner key={String(props.userScope)} {...props}/>}
function TransferInner({userScope,request,journal,onBack,onWalletChanged,readerBalance,locale='en',labels,writesReady=false}){
  const t=financeLabels(locale,labels), api=useMemo(()=>createReferralApi(request),[request])
  const [amount,setAmount]=useState(''),[consent,setConsent]=useState(false),[revision,setRevision]=useState(0),[showHistory,setShowHistory]=useState(false)
  const refresh=()=>setRevision(v=>v+1)
  const load=useCallback(async signal=>{const o=await api.overview(signal);if(diamondUnits(o?.available_diamonds)===null)throw new Error('REFERRAL_INVALID_DATABASE_RESPONSE');return o},[api])
  const overview=useReferralQuery(userScope,load,revision)
  const operation=useReferralOperation({scope:userScope,kind:'transfer',journal,submit:async(a,k,s)=>{if(!writesReady)throw new Error('REFERRAL_NOT_READY');return api.transfer(a,k,s)},onComplete:()=>{refresh();setConsent(false);setShowHistory(true);onWalletChanged?.()}})
  const balance=overview.data?.available_diamonds, check=transferCheck(amount,balance)
  const locked=operation.busy||!!operation.intent||!operation.ready||operation.phase==='unavailable'
  const enabled=writesReady&&!locked&&overview.status==='success'&&check.ok&&consent
  return <main className="sr-page"><FinanceHeader title={t.transferTitle} onBack={onBack} t={t}/><StateMessage state={overview} t={t} onRetry={refresh}/><OperationNotice operation={operation} kind="transfer" t={t} writesReady={writesReady}/><section className="sr-card"><p className="sr-muted">{t.from}</p><div className="sr-balance"><Diamond value={balance} t={t}/></div><p className="sr-muted">{t.to}</p>{readerBalance!==undefined&&<Diamond value={readerBalance} t={t}/>}<form onSubmit={e=>{e.preventDefault();if(enabled)operation.run(check.diamonds)}}><label className="sr-label" htmlFor="sr-transfer-amount">{t.amount}</label><div className="sr-split"><input id="sr-transfer-amount" inputMode="numeric" maxLength={16} value={amount} disabled={locked} onChange={e=>{setAmount(e.target.value);setConsent(false)}}/><button className="sr-button" type="button" disabled={locked||overview.status!=='success'} onClick={()=>{setAmount(wholeMax(balance));setConsent(false)}}>{t.max}</button></div>{amount&&!check.ok&&<p role="status" className="sr-muted">{t[check.reason]}</p>}<div className="sr-record"><div>{t.fee}</div><strong>{t.free}</strong></div>{check.ok&&<><div className="sr-record"><div>{t.receive}</div><Diamond value={check.diamonds} t={t}/></div><div className="sr-record"><div>{t.remaining}</div><Diamond value={check.remaining} t={t}/></div></>}<label className="sr-consent"><input type="checkbox" checked={consent} disabled={locked} onChange={e=>setConsent(e.target.checked)}/><span>{t.consentTransfer}</span></label><button type="submit" className="sr-button sr-primary" disabled={!enabled}>{operation.busy?t.loading:t.confirmTransfer}</button></form><p className="sr-muted">{t.transferNote}</p>{!writesReady&&<p className="sr-muted">{t.writesUnavailable}</p>}</section><button type="button" className="sr-button" aria-expanded={showHistory} onClick={()=>setShowHistory(v=>!v)}>{t.transferHistory}</button>{showHistory&&<ReferralTransactionHistory userScope={userScope} request={request} kind="transfer" locale={locale} labels={labels} revision={revision}/>}</main>
}
