import {useCallback,useEffect,useMemo,useRef,useState} from 'react'
import {useLocation,useNavigate,useParams} from 'react-router-dom'
import {PageShell,PageLoadingState,PageErrorState,PageEmptyState,FilterChip} from '../../components/common/PagePrimitives'
import SellerStoreHeader,{useSellerStoreText} from '../../components/seller/SellerStoreHeader.jsx'
import SellerStoreMenu from '../../components/seller/SellerStoreMenu.jsx'
import SellerBookGrid from '../../components/seller/SellerBookGrid.jsx'
import {useSellerStorefront} from '../../hooks/useSellerStorefront.js'
import {useSellerStore} from '../../providers/SellerStoreProvider.jsx'
import {createSellerApi,sellerSlug} from '../../services/sellerApi.js'
import {sellerBookPath,sellerStorePath,sellerStoreViewState,readSellerStoreView} from '../../utils/sellerNavigation.js'

// Integration supplies the existing optional-auth request adapter even for guests.
// Owner identity comes only from SellerStoreProvider, not router state or query.
// No routes mounted here; existing reader, PDF, install and switcher stay intact.
const managementPaths={books:'/seller/manage/books',categories:'/seller/manage/categories',finance:'/seller/manage/finance',settings:'/seller/manage/settings'}
export default function SellerStorePage({request,viewerKey,onSwitchProfile,onReport,installed=false,enabled=false}={}){
 const {slug:raw}=useParams(),context=useSellerStore(),tr=useSellerStoreText()
 const publicApi=useMemo(()=>typeof request==='function'?createSellerApi(request):null,[request])
 let slug=null;try{slug=sellerSlug(raw)}catch{}
 const api=enabled===true?(publicApi||context?.api):null
 const identity=viewerKey??context?.accountId??'guest'
 if(!slug||!api)return <PageShell><main className="mx-auto max-w-[960px] p-4"><PageErrorState title={tr('failed')}/></main></PageShell>
 return <StoreView key={slug+':'+identity} slug={slug} api={api} viewerKey={identity} context={context} onSwitchProfile={onSwitchProfile} onReport={onReport} installed={installed}/>
}
function StoreView({slug,api,viewerKey,context,onSwitchProfile,onReport,installed}){
 const tr=useSellerStoreText(),location=useLocation(),navigate=useNavigate(),[menu,setMenu]=useState(false)
 const initial=useRef(readSellerStoreView(location.state,slug)),restored=useRef(false)
 const q=useSellerStorefront({api,slug,viewerKey,initialView:initial.current}),store=q.data?.store
 const owner=context?.status==='ready'&&context.store?.status==='active'&&context.store.slug===slug
 const close=useCallback(()=>setMenu(false),[])
 useEffect(()=>{if(!owner)setMenu(false)},[owner])
 useEffect(()=>{const meta=document.createElement('meta');meta.name='robots';meta.content='noindex, nofollow';document.head.appendChild(meta);return()=>meta.remove()},[])
 useEffect(()=>{if(restored.current||q.loading||!q.data)return;restored.current=true;const frame=requestAnimationFrame(()=>window.scrollTo({top:q.initialScrollY,behavior:'instant'}));return()=>cancelAnimationFrame(frame)},[q.loading,q.data,q.initialScrollY])
 // Save filters + loaded page count on the current history entry before opening
 // detail. Back can restore without reusing stale or age-restricted story data.
 function saveView(){const state=sellerStoreViewState(slug,{...q.filter,keyword:q.filter.keyword,page:q.page||1,scrollY:window.scrollY});navigate(location.pathname+location.search,{replace:true,state:{...location.state,...state}});return state}
 function openBook(book){const state=saveView();navigate(sellerBookPath(slug,book.storyId),{state})}
 function selectManagement(key){if(!owner||!Object.hasOwn(managementPaths,key))return;const state=saveView();navigate(managementPaths[key],{state})}
 const categories=[{id:'all',name:tr('all')},{id:'pdf',name:tr('pdf')},...(q.data?.categories??[])]
 const missingCategory=q.error==='SELLER_CATEGORY_NOT_FOUND'
 return <PageShell><SellerStoreHeader owner={owner} store={store} bookCount={q.data?.bookCount} keyword={q.keyword} onKeyword={q.setKeyword} language={q.filter.language} onLanguage={q.setLanguage} onMenu={()=>setMenu(true)} onSwitchProfile={onSwitchProfile} onExplore={()=>navigate('/')} onInstall={!installed?()=>navigate('/install'):undefined} onReport={onReport?()=>onReport(slug):undefined} shareUrl={window.location.origin+sellerStorePath(slug)}/>
 <SellerStoreMenu open={menu} owner={owner} store={store} onClose={close} onSwitchProfile={onSwitchProfile} onSelect={selectManagement}/>
 <main className="mx-auto max-w-[960px] px-4 pb-6">
 <nav aria-label={tr('categories')} className="flex gap-2 overflow-x-auto pb-3">{categories.map(c=><FilterChip key={c.id} selected={q.filter.category===c.id} onClick={()=>q.setCategory(c.id)} className="shrink-0 whitespace-nowrap" aria-pressed={q.filter.category===c.id}>{c.name}</FilterChip>)}</nav>
 {q.loading?<PageLoadingState label={tr('loading')}/>:q.error&&!q.data?<PageErrorState title={tr('failed')} actionLabel={tr('retry')} onAction={missingCategory?()=>q.setCategory('all'):q.retry}/>:<>
 {!q.items.length?<PageEmptyState title={tr('empty')}/>:<SellerBookGrid items={q.items} onOpen={openBook}/>}
 {q.error&&<p role="alert" className="app-danger mt-3 text-center text-sm">{tr('failed')}</p>}
 {q.hasNext&&<button type="button" onClick={q.loadMore} disabled={q.loadingMore} className="app-card app-title mt-5 w-full rounded-xl border p-3 text-sm font-bold disabled:opacity-60">{tr(q.loadingMore?'loading':q.error?'retry':'loadMore')}</button>}
 </>}
 </main></PageShell>
}
