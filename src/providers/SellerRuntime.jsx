import {createContext,lazy,Suspense,useContext,useMemo,useSyncExternalStore} from 'react'
import {Navigate,useNavigate} from 'react-router-dom'
import {API_BASE_URL,getAuthToken} from '../config/api'
import {getReaderSessionIdentity} from '../utils/readerActiveAccount'
import {subscribeReaderAccountChanges} from '../utils/readerAccountSessionManager'
import {SellerStoreProvider} from './SellerStoreProvider.jsx'
import {createSellerRuntimeRequest} from '../services/sellerRuntimeRequest.js'
import {PageLoadingState,PageShell} from '../components/common/PagePrimitives'
import {useDisplayTranslation} from '../utils/displayLanguage'
import {resolveSellerWebFlags} from '../utils/sellerReleaseConfig.js'
import {sellerWalletTarget} from '../utils/sellerWalletNavigation.js'

// Explicit release gate. Do not change before Backend route, verified auth,
// guest continuity, payment and staging regression gates are complete.
const SELLER_WEB_FLAGS=resolveSellerWebFlags(import.meta.env)
export const SELLER_RUNTIME_READY=SELLER_WEB_FLAGS.ready
const Runtime=createContext(null)
const pages={
  create:lazy(()=>import('../pages/Seller/CreateSellerStorePage.jsx')),
  store:lazy(()=>import('../pages/Seller/SellerStorePage.jsx')),
  detail:lazy(()=>import('../pages/Seller/SellerBookDetailPage.jsx')),
  books:lazy(()=>import('../pages/Seller/SellerManageBooksPage.jsx')),
  categories:lazy(()=>import('../pages/Seller/SellerCategoriesPage.jsx')),
  finance:lazy(()=>import('../pages/Seller/SellerFinancePage.jsx')),
  settings:lazy(()=>import('../pages/Seller/SellerSettingsPage.jsx')),
}
function subscribe(listener){
  const unsubscribe=subscribeReaderAccountChanges(listener)
  window.addEventListener('focus',listener)
  return ()=>{unsubscribe();window.removeEventListener('focus',listener)}
}
function ActiveSellerRuntime({children}){
  const token=useSyncExternalStore(subscribe,getAuthToken,()=> '')
  const identity=getReaderSessionIdentity(token)
  // Decoded token only scopes UI; the Backend verifies every request.
  const request=useMemo(()=>createSellerRuntimeRequest({ready:SELLER_RUNTIME_READY,baseUrl:API_BASE_URL,token,getToken:getAuthToken,fetcher:(url,init)=>window.fetch(url,init)}),[token])
  const value=useMemo(()=>({request,readerId:identity?.userId??null,viewerKey:identity?`${identity.userId}:${identity.sessionId}:${identity.deviceId}:${identity.jwtId}`:'guest'}),[request,identity?.userId,identity?.sessionId,identity?.deviceId,identity?.jwtId])
  return <Runtime.Provider value={value}><SellerStoreProvider enabled={SELLER_RUNTIME_READY} readerId={identity?.userId??null} request={request}>{children}</SellerStoreProvider></Runtime.Provider>
}
export function SellerRuntimeProvider({children}){
  // While disabled, preserve old component tree and do not subscribe or fetch.
  return SELLER_RUNTIME_READY?<ActiveSellerRuntime>{children}</ActiveSellerRuntime>:children
}
export function SellerRoute({page}){
  const runtime=useContext(Runtime),navigate=useNavigate(),{t}=useDisplayTranslation()
  if(!SELLER_RUNTIME_READY||!runtime||!Object.hasOwn(pages,page))return <Navigate to="/" replace/>
  const Page=pages[page]
  const walletReady=SELLER_WEB_FLAGS.walletReady&&!!runtime.readerId
  const openWallet=action=>{
    const current=getReaderSessionIdentity(getAuthToken())
    if(!current||current.userId!==runtime.readerId)return
    const target=sellerWalletTarget(action,current.userId,walletReady)
    if(target)navigate(target.path,{state:target.state})
  }
  const installed=typeof window!=='undefined'&&(window.matchMedia?.('(display-mode: standalone)').matches||window.navigator.standalone===true)
  return <Suspense fallback={<PageShell><PageLoadingState label={t('sellerCreate.loading')}/></PageShell>}><Page key={runtime.viewerKey} enabled={SELLER_RUNTIME_READY} request={runtime.request} viewerKey={runtime.viewerKey} onSwitchProfile={()=>navigate('/me?switch-account=1')} installed={installed} avatarReady={SELLER_WEB_FLAGS.avatarReady&&!!runtime.readerId} walletReady={walletReady} onTransfer={walletReady?()=>openWallet('transfer'):undefined} onWithdraw={walletReady?()=>openWallet('withdraw'):undefined}/></Suspense>
}
