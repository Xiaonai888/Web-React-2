import {useCallback,useEffect,useMemo,useRef,useState} from 'react'
import {useLocation,useNavigate,useParams} from 'react-router-dom'
import {PageShell,PageHeader,SurfaceCard,PageLoadingState,PageErrorState,PageEmptyState,FilterChip} from '../../components/common/PagePrimitives'
import SellerStoreHeader,{useSellerStoreText,SellerAvatar} from '../../components/seller/SellerStoreHeader.jsx'
import SellerStoreMenu from '../../components/seller/SellerStoreMenu.jsx'
import SellerNotificationsPanel from '../../components/seller/SellerNotificationsPanel.jsx'
import SellerBookGrid from '../../components/seller/SellerBookGrid.jsx'
import {useSellerStorefront} from '../../hooks/useSellerStorefront.js'
import {useSellerStore} from '../../providers/SellerStoreProvider.jsx'
import {createSellerApi,sellerSlug} from '../../services/sellerApi.js'
import {sellerBookPath,sellerStorePath,sellerStoreViewState,readSellerStoreView} from '../../utils/sellerNavigation.js'
import {registerTranslationNamespace} from '../../i18n/registerTranslations'
import {useDisplayTranslation} from '../../utils/displayLanguage'

registerTranslationNamespace('sellerProfileView',{
 en:{back:'Back',store:'My Store',paused:'Your store profile is ready. Selling and book management are not available yet.'},
 km:{back:'ត្រឡប់ក្រោយ',store:'ហាងរបស់ខ្ញុំ',paused:'ប្រវត្តិរូបហាងបានរួចរាល់។ ការលក់ និងគ្រប់គ្រងសៀវភៅមិនទាន់អាចប្រើបាន។'},
 zh:{back:'返回',store:'我的商店',paused:'商店资料已就绪。销售和作品管理暂不可用。'},
 ja:{back:'戻る',store:'マイストア',paused:'ストアのプロフィールは準備できています。販売と作品管理はまだ利用できません。'},
 ko:{back:'뒤로',store:'내 스토어',paused:'스토어 프로필이 준비되었습니다. 판매 및 작품 관리는 아직 사용할 수 없습니다.'},
})

// Router state is only a local navigation hint, never proof of ownership.
function fromEarnings(state,accountId){
 const r=state?.earningsReturn
 return Boolean(accountId && r?.version===1 && r.from==='earnings' && r.readerId===accountId)
}

// Profile-only mode uses verified private owner data. No storefront queries,
// book links, public sharing or sales actions are enabled in this mode.
function ProfileOnlyStoreView({
  slug,
  context,
  onSwitchProfile
}){
 const {t}=useDisplayTranslation(),tr=useSellerStoreText(),location=useLocation(),navigate=useNavigate()
 const store=context?.status==='ready'&&context.store?.status==='active'&&context.store.slug===slug?context.store:null
 useEffect(()=>{const meta=document.createElement('meta');meta.name='robots';meta.content='noindex, nofollow';document.head.appendChild(meta);return()=>meta.remove()},[])
 const back=()=>navigate(fromEarnings(location.state,context?.accountId)?'/me/earnings':'/me',{replace:true})
 return <PageShell className="app-page"><PageHeader title={store?.name||t('sellerProfileView.store')} onBack={back} backLabel={t('sellerProfileView.back')}/><main className="mx-auto max-w-[680px] p-4">
 {context?.status==='loading'?<PageLoadingState label={tr('loading')}/>:!store?<PageErrorState title={tr('failed')} actionLabel={context?.enabled?tr('retry'):undefined} onAction={context?.enabled?context.refresh:undefined}/>:<SurfaceCard className="p-4"><div className="flex items-center gap-3"><SellerAvatar store={store} size="h-16 w-16"/><div className="min-w-0 flex-1"><h1 className="app-title break-words text-xl font-extrabold">{store.name}</h1><p className="app-muted text-xs">{context.bookCount??'—'} {tr('books')}</p></div></div>{store.bio&&<p className="app-title mt-3 whitespace-pre-wrap break-words text-sm">{store.bio}</p>}<p className="app-muted mt-4 border-t border-[var(--shadow-border)] pt-3 text-xs">{t('sellerProfileView.paused')}</p></SurfaceCard>}
 {store && (
  <>
    <button
      type="button"
      onClick={onSwitchProfile}
      className="app-title mt-3 w-full rounded-xl border py-3 text-sm font-normal"
    >
      {tr('switchProfile')}
    </button>

    <SellerNotificationsPanel />
  </>
)}
</main></PageShell>
}

// Integration supplies the existing optional-auth request adapter even for guests.
// Owner identity comes only from SellerStoreProvider, not router state or query.
// No routes mounted here; existing reader, PDF, install and switcher stay intact.
const managementPaths={books:'/seller/manage/books',categories:'/seller/manage/categories',finance:'/seller/manage/finance',settings:'/seller/manage/settings'}
export default function SellerStorePage({request,viewerKey,onSwitchProfile,onReport,installed=false,enabled=false,profileOnly=false}={}){
 const {slug:raw}=useParams(),context=useSellerStore(),tr=useSellerStoreText()
 const publicApi=useMemo(()=>typeof request==='function'?createSellerApi(request):null,[request])
 let slug=null;try{slug=sellerSlug(raw)}catch{}
 const api=enabled===true?(publicApi||context?.api):null
 const identity=viewerKey??context?.accountId??'guest'
 if (profileOnly === true) {
  return (
    <ProfileOnlyStoreView
      slug={slug}
      context={context}
      onSwitchProfile={onSwitchProfile}
    />
  )
}
 if(!slug||!api)return <PageShell><main className="mx-auto max-w-[960px] p-4"><PageErrorState title={tr('failed')}/></main></PageShell>
 return <StoreView key={slug+':'+identity} slug={slug} api={api} viewerKey={identity} context={context} onSwitchProfile={onSwitchProfile} onReport={onReport} installed={installed}/>
}
function StoreView({slug,api,viewerKey,context,onSwitchProfile,onReport,installed}){
 const tr=useSellerStoreText(),{t}=useDisplayTranslation(),location=useLocation(),navigate=useNavigate(),[menu,setMenu]=useState(false)
 const initial=useRef(readSellerStoreView(location.state,slug)),restored=useRef(false)
 const q=useSellerStorefront({api,slug,viewerKey,initialView:initial.current}),store=q.data?.store
 const owner=context?.status==='ready'&&context.store?.status==='active'&&context.store.slug===slug
 const earningsBack=owner&&fromEarnings(location.state,context?.accountId)?()=>navigate('/me/earnings',{replace:true}):undefined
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
 return <PageShell><SellerStoreHeader owner={owner} store={store} bookCount={q.data?.bookCount} keyword={q.keyword} onKeyword={q.setKeyword} language={q.filter.language} onLanguage={q.setLanguage} onMenu={()=>setMenu(true)} onSwitchProfile={onSwitchProfile} onExplore={()=>navigate('/')} onInstall={!installed?()=>navigate('/install'):undefined} onReport={onReport?()=>onReport(slug):undefined} shareUrl={window.location.origin+sellerStorePath(slug)} onBack={earningsBack} backLabel={t('sellerProfileView.back')}/>
 <SellerStoreMenu open={menu} owner={owner} store={store} onClose={close} onSwitchProfile={onSwitchProfile} onSelect={selectManagement}/>
 {owner && <SellerNotificationsPanel />}

<main className="mx-auto max-w-[960px] px-4 pb-6">
 <nav aria-label={tr('categories')} className="flex gap-2 overflow-x-auto pb-3">{categories.map(c=><FilterChip key={c.id} selected={q.filter.category===c.id} onClick={()=>q.setCategory(c.id)} className="shrink-0 whitespace-nowrap" aria-pressed={q.filter.category===c.id}>{c.name}</FilterChip>)}</nav>
 {q.loading?<PageLoadingState label={tr('loading')}/>:q.error&&!q.data?<PageErrorState title={tr('failed')} actionLabel={tr('retry')} onAction={missingCategory?()=>q.setCategory('all'):q.retry}/>:<>
 {!q.items.length?<PageEmptyState title={tr('empty')}/>:<SellerBookGrid items={q.items} onOpen={openBook}/>}
 {q.error&&<p role="alert" className="app-danger mt-3 text-center text-sm">{tr('failed')}</p>}
 {q.hasNext&&<button type="button" onClick={q.loadMore} disabled={q.loadingMore} className="app-card app-title mt-5 w-full rounded-xl border p-3 text-sm font-bold disabled:opacity-60">{tr(q.loadingMore?'loading':q.error?'retry':'loadMore')}</button>}
 </>}
 </main></PageShell>
}
