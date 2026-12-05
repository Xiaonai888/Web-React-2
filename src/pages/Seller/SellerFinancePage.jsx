import {useCallback,useState} from 'react'
import {useLocation,useNavigate} from 'react-router-dom'
import {PageShell,PageHeader,SurfaceCard,PageLoadingState,PageErrorState} from '../../components/common/PagePrimitives'
import {useSellerStore} from '../../providers/SellerStoreProvider.jsx'
import {sellerStorePath} from '../../utils/sellerNavigation.js'
import {useReferralQuery} from '../useReferralQuery.js'
import {useSellerFinanceText,SellerAmount,SellerQueryState,primaryClass,secondaryClass} from '../../components/seller/SellerFinanceUi.jsx'
import SellerFinanceHistory from './SellerFinanceHistory.jsx'
// Integration injects canonical shared wallet navigation, never a second withdrawal form.
// Do not pass callbacks until existing Referral/Shared Wallet write flow is ready.
export default function SellerFinancePage({onTransfer,onWithdraw,walletReady=false}={}){
 const ctx=useSellerStore(),{tr}=useSellerFinanceText(),nav=useNavigate(),loc=useLocation()
 const back=()=>ctx?.store?.slug?nav(sellerStorePath(ctx.store.slug),{replace:true,state:loc.state}):nav(-1)
 return <PageShell><PageHeader title={tr('finance')} onBack={back} backLabel={tr('back')}/><main className="mx-auto max-w-[680px] space-y-4 px-4 py-4">{ctx?.status==='loading'?<PageLoadingState label={tr('loading')}/>:ctx?.status!=='ready'||!ctx.store?<PageErrorState title={tr('unavailable')} actionLabel={ctx?.enabled?tr('retry'):undefined} onAction={ctx?.enabled?ctx.refresh:undefined}/>:<Finance key={ctx.accountId+':'+ctx.store.id} api={ctx.api} scope={ctx.accountId} walletReady={walletReady===true} onTransfer={onTransfer} onWithdraw={onWithdraw}/>}</main></PageShell>
}
function Finance({api,scope,walletReady,onTransfer,onWithdraw}){
 const {tr}=useSellerFinanceText(),[rev,setRev]=useState(0),[history,setHistory]=useState(false)
 const metrics=[['reserved','reserved_diamonds'],['seller','seller_net_diamonds'],['referral','referral_net_diamonds'],['episode','episode_net_diamonds'],['pdf','pdf_net_usd','USD']]
 const load=useCallback(async signal=>{const o=await api.finance(signal);if(!o||!['available_diamonds','balance_diamonds','reserved_diamonds','seller_net_diamonds','referral_net_diamonds','episode_net_diamonds','pdf_net_usd'].every(k=>typeof o[k]==='string'&&/^-?(?:0|[1-9]\d{0,29})(?:\.\d{1,8})?$/.test(o[k])))throw new Error('SELLER_INVALID_DATABASE_RESPONSE');return o},[api])
 const q=useReferralQuery(scope,load,rev),o=q.data
 return <><SellerQueryState state={q} tr={tr} onRetry={()=>setRev(v=>v+1)}/>{q.status==='success'&&<><SurfaceCard className="p-4"><p className="app-muted text-sm">{tr('available')}</p><div className="app-title my-2 text-3xl"><SellerAmount value={o.available_diamonds} tr={tr}/></div><div className="grid grid-cols-2 gap-2 py-3"><button type="button" className={secondaryClass} disabled={!walletReady||typeof onTransfer!=='function'} onClick={()=>onTransfer()}>{tr('transfer')}</button><button type="button" className={primaryClass} disabled={!walletReady||typeof onWithdraw!=='function'} onClick={()=>onWithdraw()}>{tr('withdraw')}</button></div><p className="app-muted text-xs">{tr(walletReady?'minimum':'unavailable')}</p></SurfaceCard><SurfaceCard className="space-y-3 p-4">{metrics.map(([label,key,currency])=><div key={key} className="flex justify-between gap-2 text-sm"><span className="app-muted">{tr(label)}</span><SellerAmount value={o[key]} currency={currency} tr={tr}/></div>)}</SurfaceCard><div className="flex gap-2"><button type="button" className={secondaryClass+' flex-1'} onClick={()=>setRev(v=>v+1)}>{tr('retry')}</button><button type="button" className={secondaryClass+' flex-1'} aria-expanded={history} onClick={()=>setHistory(v=>!v)}>{tr('history')}</button></div>{history&&<SellerFinanceHistory api={api} scope={scope}/>}</>}</>
}
