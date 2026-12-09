import {lazy,Suspense,useMemo,useSyncExternalStore} from 'react'
import {Navigate,useLocation,useNavigate} from 'react-router-dom'
import {API_BASE_URL,getAuthToken} from '../config/api'
import {getReaderSessionIdentity,isSameReaderSession} from '../utils/readerActiveAccount'
import {subscribeReaderAccountChanges} from '../utils/readerAccountSessionManager'
import {getDisplayLanguageId,useDisplayTranslation} from '../utils/displayLanguage'
import {createReferralRuntimeRequest,referralData} from '../services/referralRuntimeRequest.js'
import {createReferralIntentJournal} from '../services/referralIntentJournal.js'
import {useSellerCapabilities} from './SellerRuntime.jsx'
import {sellerWalletBack,sellerWalletPaymentTarget} from '../utils/sellerWalletNavigation.js'

// The existing page is accessible for authenticated read-only requests.
// Backend read authorization remains authoritative. Preserve every existing
// release flag for code creation, transfers, QR operations and withdrawals.
export const REFERRAL_RUNTIME_READY=import.meta.env.VITE_SHADOW_REFERRAL_READ_READY==='true'
const WRITES_READY=REFERRAL_RUNTIME_READY&&import.meta.env.VITE_SHADOW_REFERRAL_WRITE_READY==='true'
const QR_READY=REFERRAL_RUNTIME_READY&&import.meta.env.VITE_SHADOW_REFERRAL_QR_READY==='true'
const WITHDRAWAL_READY=WRITES_READY&&QR_READY&&import.meta.env.VITE_SHADOW_REFERRAL_WITHDRAWAL_READY==='true'

const pages={overview:lazy(()=>import('../pages/ReferralProgramPage.jsx')),transfer:lazy(()=>import('../pages/ReferralTransferPage.jsx')),withdraw:lazy(()=>import('../pages/ReferralWithdrawalPage.jsx')),payment:lazy(()=>import('../pages/ReferralBankQrPage.jsx'))}
function subscribe(listener){const off=subscribeReaderAccountChanges(listener);window.addEventListener('focus',listener);return ()=>{off();window.removeEventListener('focus',listener)}}
export function ReferralRoute({page='overview'}){
  const SELLER_WALLET_READY=useSellerCapabilities().walletReady
  const token=useSyncExternalStore(subscribe,getAuthToken,()=>''),identity=getReaderSessionIdentity(token)
  const navigate=useNavigate(),location=useLocation();useDisplayTranslation()
  const scope=identity?`${identity.userId}:${identity.sessionId}:${identity.deviceId}:${identity.jwtId}`:''
  const locale=getDisplayLanguageId()==='km'?'km':'en'
  const runtime=useMemo(()=>{
    if(!identity)return null
    const current=()=>isSameReaderSession(token,getAuthToken())
    const request=createReferralRuntimeRequest({ready:true,writesReady:WRITES_READY,qrReady:QR_READY,withdrawalReady:WITHDRAWAL_READY,baseUrl:API_BASE_URL,getToken:getAuthToken,isCurrent:current,fetcher:(url,init)=>window.fetch(url,init)})
    const journal=createReferralIntentJournal({userId:identity.userId,scope,isCurrent:current})
    return {request,journal,isCurrent:current,loadPaymentTerms:async signal=>referralData(await request({path:'/api/referral/payment/terms',signal}))}
  },[token,scope])
  if(!Object.hasOwn(pages,page)||page!=='overview'&&!REFERRAL_RUNTIME_READY||page==='payment'&&!QR_READY)return <Navigate to="/me/earnings" replace/>
  const raw=new URLSearchParams(location.search).get('ref')||'',code=/^[A-Z0-9]{8,32}$/.test(raw)?raw:''
  if(!runtime)return <Navigate to="/login" replace state={{returnTo:code?`/me/referral?ref=${encodeURIComponent(code)}`:'/me/referral'}}/>
  const Page=pages[page]
  const rawReturn=location.state?.earningsReturn
  const earningsReturn=runtime.isCurrent()&&rawReturn?.version===1&&rawReturn.readerId===identity.userId&&['earnings','referral'].includes(rawReturn.from)
    ? {version:1,readerId:identity.userId,from:rawReturn.from}:null
  const go=path=>()=>{
    if(!runtime.isCurrent())return
    if(earningsReturn&&page==='overview'&&['/me/referral/transfer','/me/referral/withdraw'].includes(path)){
      navigate(path,{state:{earningsReturn:{...earningsReturn,from:'referral'}}});return
    }
    navigate(path)
  }
  const goBack=()=>{
    const target=runtime.isCurrent()?sellerWalletBack(page,location.state,identity.userId,SELLER_WALLET_READY):null
    if(target){navigate(target.path,{state:target.state??null});return}
    if(earningsReturn){
      if(page==='payment'){navigate('/me/referral/withdraw',{state:{earningsReturn}});return}
      if(['transfer','withdraw'].includes(page)&&earningsReturn.from==='referral'){
        navigate('/me/referral',{state:{earningsReturn:{...earningsReturn,from:'earnings'}}});return
      }
      navigate('/me/earnings');return
    }
    navigate(page==='overview'?'/me':page==='payment'?'/me/referral/withdraw':'/me/referral')
  }
  const managePayment=()=>{
    if(!runtime.isCurrent())return
    const target=page==='withdraw'?sellerWalletPaymentTarget(location.state,identity.userId,SELLER_WALLET_READY):null
    if(target){navigate(target.path,{state:target.state});return}
    navigate('/me/referral/payment',{state:earningsReturn?{earningsReturn}:null})
  }
  return <Suspense fallback={<p role="status">{locale==='km'?'កំពុងទាញទិន្នន័យ…':'Loading…'}</p>}>
    <Page key={`${scope}:${page}`} userScope={scope} userId={identity.userId} request={runtime.request} journal={runtime.journal} isCurrent={runtime.isCurrent} locale={locale} initialReferralCode={code} writesReady={page==='withdraw'?WITHDRAWAL_READY:WRITES_READY} loadPaymentTerms={WITHDRAWAL_READY?runtime.loadPaymentTerms:undefined} onBack={goBack} onTransfer={WRITES_READY?go('/me/referral/transfer'):undefined} onWithdraw={WITHDRAWAL_READY?go('/me/referral/withdraw'):undefined} onManagePayment={QR_READY?managePayment:undefined}/>
  </Suspense>
}
