import {lazy,Suspense,useMemo,useSyncExternalStore} from 'react'
import {Navigate,useLocation,useNavigate} from 'react-router-dom'
import {API_BASE_URL,getAuthToken} from '../config/api'
import {getReaderSessionIdentity,isSameReaderSession} from '../utils/readerActiveAccount'
import {subscribeReaderAccountChanges} from '../utils/readerAccountSessionManager'
import {getDisplayLanguageId,useDisplayTranslation} from '../utils/displayLanguage'
import {createReferralRuntimeRequest,referralData} from '../services/referralRuntimeRequest.js'
import {createReferralIntentJournal} from '../services/referralIntentJournal.js'
import {resolveSellerWebFlags} from '../utils/sellerReleaseConfig.js'
import {sellerWalletBack,sellerWalletPaymentTarget} from '../utils/sellerWalletNavigation.js'

// All flags default off. Test withdrawal with an isolated staging database
// only until payment settlement and the release checks are verified.
export const REFERRAL_RUNTIME_READY=import.meta.env.VITE_SHADOW_REFERRAL_READ_READY==='true'
const WRITES_READY=import.meta.env.VITE_SHADOW_REFERRAL_WRITE_READY==='true'
const QR_READY=import.meta.env.VITE_SHADOW_REFERRAL_QR_READY==='true'
const WITHDRAWAL_READY=REFERRAL_RUNTIME_READY&&WRITES_READY&&QR_READY&&import.meta.env.VITE_SHADOW_REFERRAL_WITHDRAWAL_READY==='true'
const SELLER_WALLET_READY=resolveSellerWebFlags(import.meta.env).walletReady
const pages={overview:lazy(()=>import('../pages/ReferralProgramPage.jsx')),transfer:lazy(()=>import('../pages/ReferralTransferPage.jsx')),withdraw:lazy(()=>import('../pages/ReferralWithdrawalPage.jsx')),payment:lazy(()=>import('../pages/ReferralBankQrPage.jsx'))}
function subscribe(listener){const off=subscribeReaderAccountChanges(listener);window.addEventListener('focus',listener);return ()=>{off();window.removeEventListener('focus',listener)}}
export function ReferralRoute({page='overview'}){
  const token=useSyncExternalStore(subscribe,getAuthToken,()=>''),identity=getReaderSessionIdentity(token)
  const navigate=useNavigate(),location=useLocation();useDisplayTranslation()
  const scope=identity?`${identity.userId}:${identity.sessionId}:${identity.deviceId}:${identity.jwtId}`:''
  const locale=getDisplayLanguageId()==='km'?'km':'en'
  const runtime=useMemo(()=>{
    if(!identity)return null
    const current=()=>isSameReaderSession(token,getAuthToken())
    const request=createReferralRuntimeRequest({ready:REFERRAL_RUNTIME_READY,writesReady:WRITES_READY,qrReady:QR_READY,withdrawalReady:WITHDRAWAL_READY,baseUrl:API_BASE_URL,getToken:getAuthToken,isCurrent:current,fetcher:(url,init)=>window.fetch(url,init)})
    const journal=createReferralIntentJournal({userId:identity.userId,scope,isCurrent:current})
    return {request,journal,isCurrent:current,loadPaymentTerms:async signal=>referralData(await request({path:'/api/referral/payment/terms',signal}))}
  },[token,scope])
  if(!REFERRAL_RUNTIME_READY||!Object.hasOwn(pages,page)||page==='payment'&&!QR_READY)return <Navigate to="/me" replace/>
  const raw=new URLSearchParams(location.search).get('ref')||'',code=/^[A-Z0-9]{8,32}$/.test(raw)?raw:''
  if(!runtime)return <Navigate to="/login" replace state={{returnTo:code?`/me/referral?ref=${encodeURIComponent(code)}`:'/me/referral'}}/>
  const Page=pages[page],go=path=>()=>navigate(path)
  const goBack=()=>{
    const target=runtime.isCurrent()?sellerWalletBack(page,location.state,identity.userId,SELLER_WALLET_READY):null
    if(target){navigate(target.path,{state:target.state??null});return}
    navigate(page==='overview'?'/me':page==='payment'?'/me/referral/withdraw':'/me/referral')
  }
  const managePayment=()=>{
    const target=page==='withdraw'&&runtime.isCurrent()?sellerWalletPaymentTarget(location.state,identity.userId,SELLER_WALLET_READY):null
    if(target){navigate(target.path,{state:target.state});return}
    navigate('/me/referral/payment')
  }
  return <Suspense fallback={<p role="status">{locale==='km'?'កំពុងទាញទិន្នន័យ…':'Loading…'}</p>}>
    <Page key={`${scope}:${page}`} userScope={scope} userId={identity.userId} request={runtime.request} journal={runtime.journal} isCurrent={runtime.isCurrent} locale={locale} initialReferralCode={code} writesReady={page==='withdraw'?WITHDRAWAL_READY:WRITES_READY} loadPaymentTerms={WITHDRAWAL_READY?runtime.loadPaymentTerms:undefined} onBack={goBack} onTransfer={go('/me/referral/transfer')} onWithdraw={go('/me/referral/withdraw')} onManagePayment={QR_READY?managePayment:undefined}/>
  </Suspense>
}
