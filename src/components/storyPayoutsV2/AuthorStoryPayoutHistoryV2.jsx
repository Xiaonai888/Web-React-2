import { useEffect, useRef, useState } from 'react'
import { CheckCircle2, ChevronRight, RefreshCw } from 'lucide-react'
import { useDisplayTranslation, getDisplayLanguageId } from '../../utils/displayLanguage'
import { payoutLocale, payoutTextPrefix } from './authorStoryPayoutTextV2'
import { currentPayoutToken, fetchStoryPayoutHistory, payoutMoney, payoutMonthText, payoutDateText } from './authorStoryPayoutApiV2'
import AuthorStoryPayoutDetailV2 from './AuthorStoryPayoutDetailV2'
import './authorStoryPayoutV2.css'

// Mount once in Author Dashboard > Income. refreshKey can be incremented by the parent Smart Refresh.
export default function AuthorStoryPayoutHistoryV2({ refreshKey=0 }) {
  const { t } = useDisplayTranslation()
  const label=(key,options)=>t(`${payoutTextPrefix}.${key}`,options)
  const locale=payoutLocale(getDisplayLanguageId())
  const [token,setToken]=useState(currentPayoutToken)
  const [page,setPage]=useState(1)
  const [revision,setRevision]=useState(0)
  const [state,setState]=useState({ loading:true })
  const [selected,setSelected]=useState(null)
  const tokenRef=useRef(token)
  useEffect(()=>{
    function checkAccount(refresh=false){
      const next=currentPayoutToken()
      if(next!==tokenRef.current){tokenRef.current=next;setSelected(null);setState({loading:true});setPage(1);setToken(next)}
      else if(refresh && document.visibilityState==='visible')setRevision(v=>v+1)
    }
    const onFocus=()=>checkAccount(true), onStorage=()=>checkAccount(false)
    window.addEventListener('focus',onFocus);window.addEventListener('storage',onStorage);document.addEventListener('visibilitychange',onFocus)
    const timer=setInterval(onStorage,1000)
    return()=>{clearInterval(timer);window.removeEventListener('focus',onFocus);window.removeEventListener('storage',onStorage);document.removeEventListener('visibilitychange',onFocus)}
  },[])
  useEffect(()=>{
    const controller=new AbortController();let live=true
    setState({loading:true})
    fetchStoryPayoutHistory({page,token,signal:controller.signal}).then(data=>{
      if(live&&currentPayoutToken()===token)setState({data,token,page})
    }).catch(e=>{if(live&&e.name!=='AbortError')setState({error:e.code==='AUTH_REQUIRED'?'auth':'error'})})
    return()=>{live=false;controller.abort()}
  },[token,page,revision,refreshKey])
  const data=state.token===token&&currentPayoutToken()===token&&state.page===page?state.data:null
  const rows=data?.payouts||[]
  return <section className="aspv2-history" aria-label={label('title')}>
    <header className="aspv2-head"><div><h2>{label('title')}</h2><p>{label('subtitle')}</p></div><button type="button" className="aspv2-icon" aria-label={label('refresh')} disabled={state.loading} onClick={()=>setRevision(v=>v+1)}><RefreshCw size={18}/></button></header>
    {state.loading ? <p role="status" className="aspv2-message">{label('loading')}</p> : !data ? <p className="aspv2-message" role="alert">{label(state.error||'auth')}</p> : rows.length===0 ? <p className="aspv2-message">{label('empty')}</p> : <div className="aspv2-list">{rows.map(row=><button className="aspv2-row" type="button" key={row.id} onClick={()=>setSelected(row.id)} aria-label={`${label('view')} ${payoutMonthText(row.payout_month,locale)}`}>
      <span className="aspv2-row-icon"><CheckCircle2 size={20}/></span><span className="aspv2-row-main"><strong>{payoutMonthText(row.payout_month,locale)}</strong><small>{payoutDateText(row.paid_at,locale)}</small><span className="aspv2-paid">{label('paid')}</span></span><span className="aspv2-row-amount">+{payoutMoney(row.amount_usd)}</span><ChevronRight size={16}/>
    </button>)}</div>}
    {data && (page>1||data.pagination.has_next) && <footer className="aspv2-pagination"><button type="button" className="aspv2-button" disabled={page===1} onClick={()=>{setSelected(null);setPage(v=>v-1)}}>{label('previous')}</button><span>{label('page',{page})}</span><button type="button" className="aspv2-button" disabled={!data.pagination.has_next} onClick={()=>{setSelected(null);setPage(v=>v+1)}}>{label('next')}</button></footer>}
    {selected && token && currentPayoutToken()===token && <AuthorStoryPayoutDetailV2 key={`${selected}:${revision}`} id={selected} token={token} onClose={()=>setSelected(null)} label={label} locale={locale}/>}
  </section>
}
