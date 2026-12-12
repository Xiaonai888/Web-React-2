import {createContext,lazy,Suspense,useContext,useEffect,useMemo,useState,useSyncExternalStore} from 'react'
import {Navigate,useNavigate} from 'react-router-dom'
import {API_BASE_URL,getAuthToken} from '../config/api'
import {getReaderSessionIdentity} from '../utils/readerActiveAccount'
import {subscribeReaderAccountChanges} from '../utils/readerAccountSessionManager'
import {SellerStoreProvider} from './SellerStoreProvider.jsx'
import {createSellerRuntimeRequest} from '../services/sellerRuntimeRequest.js'
import {PageLoadingState,PageShell} from '../components/common/PagePrimitives'
import {useDisplayTranslation} from '../utils/displayLanguage'
import {loadSellerWebFlags,SELLER_WEB_OFF,restrictSellerProfileRequest} from '../utils/sellerReleaseConfig.js'
import {sellerWalletTarget} from '../utils/sellerWalletNavigation.js'

// Backend owns Seller and Referral release flags. One shared capability request.
const Runtime=createContext(null)
const CapabilityContext=createContext({...SELLER_WEB_OFF,status:'unavailable'})
export function useSellerCapabilities(){return useContext(CapabilityContext)}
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
function ActiveSellerRuntime({children,flags}){
  const token=useSyncExternalStore(subscribe,getAuthToken,()=> '')
  const identity=getReaderSessionIdentity(token)
  const readerId=identity?.userId??null
  const profileReady=flags.profileReady===true || flags.ready===true
  // The full adapter is unchanged. In profile-only mode expose only the three
  // private owner endpoints; the existing Backend authorizes every operation.
  const request=useMemo(()=>{
    if(!flags.ready && (!profileReady || !readerId))return null
    const adapter=createSellerRuntimeRequest({ready:true,baseUrl:API_BASE_URL,token,getToken:getAuthToken,fetcher:(url,init)=>window.fetch(url,init)})
    return flags.ready ? adapter : restrictSellerProfileRequest(adapter)
  },[token,readerId,flags.ready,profileReady])
  const value=useMemo(()=>({request,readerId,viewerKey:identity?`${identity.userId}:${identity.sessionId}:${identity.deviceId}:${identity.jwtId}`:'guest'}),[request,readerId,identity?.sessionId,identity?.deviceId,identity?.jwtId])
  return <Runtime.Provider value={value}><SellerStoreProvider enabled={profileReady} readerId={readerId} request={request}>{children}</SellerStoreProvider></Runtime.Provider>
}
export function SellerRuntimeProvider({children}){
  const [flags,setFlags]=useState({...SELLER_WEB_OFF,status:'loading'})
  useEffect(()=>{
    let active=true,controller=null,lastStarted=0,timer=null
    let runtimeAvailable=false

    async function refresh(event){
      const isFocus=event?.type==='focus'

      if(isFocus && document.visibilityState==='hidden')return

      const cooldown=isFocus && runtimeAvailable
        ? 120000
        : 30000

      if(!active||controller||Date.now()-lastStarted<cooldown)return
      lastStarted=Date.now()
      controller=new AbortController()
      const current=controller
      timer=window.setTimeout(()=>current.abort(),8000)
      const next=await loadSellerWebFlags({baseUrl:API_BASE_URL,fetcher:(url,init)=>window.fetch(url,init),signal:current.signal})
      window.clearTimeout(timer);timer=null
      if(controller===current)controller=null

      if(active){
        runtimeAvailable=Boolean(
          next.ready ||
          next.profileReady ||
          next.referral?.readReady
        )

        setFlags({...next,status:'resolved'})
      }
    }
    void refresh()
    window.addEventListener('focus',refresh)
    window.addEventListener('online',refresh)
    return ()=>{active=false;controller?.abort();if(timer!==null)window.clearTimeout(timer);window.removeEventListener('focus',refresh);window.removeEventListener('online',refresh)}
  },[])
  // Stable provider tree: status changes do not remount the existing AppShell.
  return <CapabilityContext.Provider value={flags}><ActiveSellerRuntime flags={flags}>{children}</ActiveSellerRuntime></CapabilityContext.Provider>
}
export function SellerRoute({page}){
  const runtime=useContext(Runtime),flags=useSellerCapabilities(),navigate=useNavigate(),{t}=useDisplayTranslation()
  if(flags.status==='loading')return <PageShell><PageLoadingState label={t('sellerCreate.loading')}/></PageShell>
  if(!runtime||!Object.hasOwn(pages,page))return <Navigate to="/" replace/>
  // CreateStorePage checks the verified provider before rendering the form.
  // Do not redirect an unavailable create request to the home page.
  if(page==='create'&&!runtime.readerId)return <Navigate to="/login" replace state={{returnTo:'/me'}}/>
  const profileOnly=!flags.ready && page==='store' && Boolean(runtime.readerId)
  if(!flags.ready && page!=='create' && !profileOnly)return <Navigate to="/" replace/>
  const Page=pages[page]
  const walletReady=flags.ready&&flags.walletReady&&!!runtime.readerId
  const openWallet=action=>{
    const current=getReaderSessionIdentity(getAuthToken())
    if(!current||current.userId!==runtime.readerId)return
    const target=sellerWalletTarget(action,current.userId,walletReady)
    if(target)navigate(target.path,{state:target.state})
  }
  const installed=typeof window!=='undefined'&&(window.matchMedia?.('(display-mode: standalone)').matches||window.navigator.standalone===true)
  return <Suspense fallback={<PageShell><PageLoadingState label={t('sellerCreate.loading')}/></PageShell>}><Page key={runtime.viewerKey} enabled={flags.ready} profileOnly={profileOnly} request={runtime.request} viewerKey={runtime.viewerKey} 
                                                                                                            onSwitchProfile={()=>navigate('/me?switch-account=1',{
  state:{
    sellerSwitcherAccount:runtime.readerId
  }
})}
                                                                                                             installed={installed} avatarReady={flags.avatarReady&&!!runtime.readerId} walletReady={walletReady} onTransfer={walletReady?()=>openWallet('transfer'):undefined} onWithdraw={walletReady?()=>openWallet('withdraw'):undefined}/></Suspense>
}
