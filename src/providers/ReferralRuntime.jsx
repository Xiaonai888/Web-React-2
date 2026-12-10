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

// Referral UI readiness comes from the shared Backend capability response.
// Authentication and every financial operation remain server-authorized.
const pages={overview:lazy(()=>import('../pages/ReferralProgramPage.jsx')),transfer:lazy(()=>import('../pages/ReferralTransferPage.jsx')),withdraw:lazy(()=>import('../pages/ReferralWithdrawalPage.jsx')),payment:lazy(()=>import('../pages/ReferralBankQrPage.jsx'))}
function subscribe(listener){const off=subscribeReaderAccountChanges(listener);window.addEventListener('focus',listener);return ()=>{off();window.removeEventListener('focus',listener)}}
export function ReferralRoute({page='overview'}){
  const capabilities=useSellerCapabilities()
  const SELLER_WALLET_READY=capabilities.walletReady
  const {readReady:READ_READY,writesReady:WRITES_READY,qrReady:QR_READY,withdrawalReady:WITHDRAWAL_READY}=capabilities.referral
  const token=useSyncExternalStore(subscribe,getAuthToken,()=>''),identity=getReaderSessionIdentity(token)
  const navigate=useNavigate(),location=useLocation();useDisplayTranslation()
  const scope=identity?`${identity.userId}:${identity.sessionId}:${identity.deviceId}:${identity.jwtId}`:''
  const locale=getDisplayLanguageId()==='km'?'km':'en'
  const runtime=useMemo(()=>{
    if(!identity)return null
    const current=()=>isSameReaderSession(token,getAuthToken())
    const request=createReferralRuntimeRequest({ready:READ_READY,writesReady:WRITES_READY,qrReady:QR_READY,withdrawalReady:WITHDRAWAL_READY,baseUrl:API_BASE_URL,getToken:getAuthToken,isCurrent:current,fetcher:(url,init)=>window.fetch(url,init)})
    const journal=createReferralIntentJournal({userId:identity.userId,scope,isCurrent:current})
    return {request,journal,isCurrent:current,loadPaymentTerms:async signal=>referralData(await request({path:'/api/referral/payment/terms',signal}))}
  },[token,scope,READ_READY,WRITES_READY,QR_READY,WITHDRAWAL_READY])
  if(!Object.hasOwn(pages,page))return <Navigate to="/me/earnings" replace/>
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
  if(capabilities.status==='loading')return <p role="status">{locale==='km'?'កំពុងទាញទិន្នន័យ…':'Loading…'}</p>
  const pageReady=page==='overview'?READ_READY:page==='transfer'?WRITES_READY:page==='withdraw'?WITHDRAWAL_READY:QR_READY
  if(!pageReady)return <div className="mx-auto max-w-[680px] p-4">
    <button type="button" onClick={goBack} className="app-title mb-4" aria-label={locale==='km'?'ត្រឡប់ក្រោយ':'Back'}>‹</button>
    <p role="status" className="app-title">{locale==='km'?'មុខងារនេះមិនទាន់អាចប្រើបាន។':'This referral feature is currently unavailable.'}</p>
    <button type="button" className="app-title mt-4" onClick={()=>window.location.reload()}>{locale==='km'?'ព្យាយាមម្តងទៀត':'Retry'}</button>
  </div>
  return <Suspense fallback={<p role="status">{locale==='km'?'កំពុងទាញទិន្នន័យ…':'Loading…'}</p>}>
    <Page key={`${scope}:${page}`} userScope={scope} userId={identity.userId} request={runtime.request} journal={runtime.journal} isCurrent={runtime.isCurrent} locale={locale} initialReferralCode={code} writesReady={page==='withdraw'?WITHDRAWAL_READY:WRITES_READY} loadPaymentTerms={WITHDRAWAL_READY?runtime.loadPaymentTerms:undefined} onBack={goBack} onTransfer={WRITES_READY?go('/me/referral/transfer'):undefined} onWithdraw={WITHDRAWAL_READY?go('/me/referral/withdraw'):undefined} onManagePayment={QR_READY?managePayment:undefined}/>
  </Suspense>
}
