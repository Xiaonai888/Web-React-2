import React,{useCallback,useMemo,useState} from 'react'
import {createReferralApi} from './referralApi.js'
import {useReferralQuery} from './useReferralQuery.js'
import {Diamond,StateMessage} from './ReferralUi.jsx'
import {withdrawalCheck,withdrawalMax,diamondUnits} from './referralMoney.js'
import {useReferralOperation} from './useReferralOperation.js'
import ReferralTransactionHistory,{financeLabels,FinanceHeader,OperationNotice} from './ReferralTransactionHistory.jsx'
import './referralProgram.css'
// Reuse Author payment profile UI/service at integration. loadPaymentTerms(signal)
// returns authenticated {verified:boolean,usdPerDiamond:string,paymentLabel?:string}.
// Only a safe display label, never raw QR, bank credentials or rate in POST body.
// No auto-request, no inferred USD rate, no duplicate payment form.
export default function ReferralWithdrawalPage(props){if(!props.userScope||typeof props.request!=='function')return <p role="status">{financeLabels(props.locale,props.labels).disabled}</p>;return <WithdrawalInner key={String(props.userScope)} {...props}/>}
function WithdrawalInner({userScope,request,journal,loadPaymentTerms,onManagePayment,onBack,onWalletChanged,locale='en',labels,writesReady=false}){
  const t=financeLabels(locale,labels),api=useMemo(()=>createReferralApi(request),[request])
  const [amount,setAmount]=useState(''),[consent,setConsent]=useState(false),[revision,setRevision]=useState(0),[showHistory,setShowHistory]=useState(false)
  const refresh=()=>setRevision(v=>v+1)
  const load=useCallback(async signal=>{const o=await api.overview(signal);if(diamondUnits(o?.available_diamonds)===null)throw new Error('REFERRAL_INVALID_DATABASE_RESPONSE');return o},[api])
  const overview=useReferralQuery(userScope,load,revision)
  const terms=useReferralQuery(userScope,typeof loadPaymentTerms==='function'?loadPaymentTerms:null,revision)
  const operation=useReferralOperation({scope:userScope,kind:'withdrawal',journal,submit:async(a,k,s)=>{if(!writesReady)throw new Error('REFERRAL_NOT_READY');return api.withdraw(a,k,s)},onComplete:()=>{refresh();setConsent(false);setShowHistory(true);onWalletChanged?.()}})
  const balance=overview.data?.available_diamonds, rate=terms.data?.usdPerDiamond
  const check=withdrawalCheck(amount,balance,rate), bankReady=terms.status==='success'&&terms.data?.verified===true
  const locked=operation.busy||!!operation.intent||!operation.ready||operation.phase==='unavailable'
  const enabled=writesReady&&!locked&&overview.status==='success'&&bankReady&&check.ok&&consent
  return <main className="sr-page"><FinanceHeader title={t.withdrawTitle} onBack={onBack} t={t}/><StateMessage state={overview} t={t} onRetry={refresh}/><OperationNotice operation={operation} kind="withdrawal" t={t} writesReady={writesReady}/><section className="sr-card"><p className="sr-muted">{t.balance}</p><div className="sr-balance"><Diamond value={balance} t={t}/></div><div className="sr-record"><div>{t.reserved}</div><Diamond value={overview.data?.reserved_diamonds} t={t}/></div><p>{t.requestNote}</p><p className="sr-muted">{t.openNote}</p></section><section className="sr-card"><h2>{t.bank}</h2><StateMessage state={terms} t={t} onRetry={refresh}/>{bankReady?<p>{typeof terms.data.paymentLabel==='string'?terms.data.paymentLabel:t.bank}</p>:<p className="sr-muted">{terms.status==='idle'?t.termsUnavailable:t.bankMissing}</p>}{onManagePayment&&<button type="button" className="sr-button" onClick={onManagePayment}>{t.manageBank}</button>}<button type="button" className="sr-button" onClick={refresh}>{t.refresh}</button></section><section className="sr-card"><form onSubmit={e=>{e.preventDefault();if(enabled)operation.run(check.diamonds)}}><label className="sr-label" htmlFor="sr-withdraw-amount">{t.amount}</label><div className="sr-split"><input id="sr-withdraw-amount" inputMode="decimal" maxLength={25} value={amount} disabled={locked} onChange={e=>{setAmount(e.target.value);setConsent(false)}}/><button type="button" className="sr-button" disabled={locked||overview.status!=='success'||!bankReady} onClick={()=>{setAmount(withdrawalMax(balance,rate));setConsent(false)}}>{t.max}</button></div>{amount&&!check.ok&&<p role="status" className="sr-muted">{t[check.reason]}</p>}{check.ok&&<><div className="sr-record"><div>{t.estimate}</div><strong>${check.usd}</strong></div><div className="sr-record"><div>{t.remaining}</div><Diamond value={check.remaining} t={t}/></div></>}<label className="sr-consent"><input type="checkbox" checked={consent} disabled={locked} onChange={e=>setConsent(e.target.checked)}/><span>{t.consentWithdraw}</span></label><button type="submit" className="sr-button sr-primary" disabled={!enabled}>{operation.busy?t.loading:t.confirmWithdraw}</button></form>{!writesReady&&<p className="sr-muted">{t.writesUnavailable}</p>}</section><button type="button" className="sr-button" aria-expanded={showHistory} onClick={()=>setShowHistory(v=>!v)}>{t.withdrawHistory}</button>{showHistory&&<ReferralTransactionHistory userScope={userScope} request={request} kind="withdraw" locale={locale} labels={labels} revision={revision} onChanged={()=>{refresh();onWalletChanged?.()}} allowCancel={writesReady}/>}</main>
}
