import {useCallback,useEffect,useMemo,useRef,useState} from 'react'
import {useLocation,useNavigate,useParams} from 'react-router-dom'
import {PageShell,PageHeader,SurfaceCard,PageLoadingState,PageErrorState} from '../../components/common/PagePrimitives'
import SellerStoreHeader,{useSellerStoreText,SellerAvatar} from '../../components/seller/SellerStoreHeader.jsx'
import SellerStoreMenu from '../../components/seller/SellerStoreMenu.jsx'
import ReaderProfilePhotoSheet from '../../components/reader-profile/ReaderProfilePhotoSheet.jsx'
import ProfileSwitcherSheet from '../../components/shared/ProfileSwitcherSheet.jsx'
import {useAuthorPageNotifications} from '../../providers/AuthorPageNotificationProvider'
import {API_BASE_URL,getAuthToken} from '../../config/api'
import {getActiveReaderUser} from '../../utils/readerActiveAccount'
import {BookTabs,EmptyShelf,StoreActions,StorePicker,bookKind,usePickerText} from '../../components/seller/SellerBookPicker.jsx'
import './SellerStore.css'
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

registerTranslationNamespace('sellerPhoto',{
 en:{save:'Save',invalid:'Choose a JPEG, PNG or WebP image up to 5 MB.',failed:'Could not save the photo. Please try again.',off:'Store photo uploads are currently unavailable.',limit:'You can upload 10 photos in 24 hours.',saved:'Store photo updated'},
 km:{save:'រក្សាទុក',invalid:'សូមជ្រើសរូប JPEG, PNG ឬ WebP ទំហំមិនលើសពី 5 MB។',failed:'រក្សាទុករូបមិនបាន។ សូមព្យាយាមម្ដងទៀត។',off:'ការបង្ហោះរូបហាងមិនទាន់អាចប្រើបានទេ។',limit:'អាចបង្ហោះរូបបាន ១០ ដងក្នុងរយៈពេល ២៤ ម៉ោង។',saved:'បានប្ដូររូបហាងរួចរាល់'},
 zh:{save:'保存',invalid:'请选择不超过 5 MB 的 JPEG、PNG 或 WebP 图片。',failed:'保存失败，请重试。',off:'暂时无法上传店铺头像。',limit:'24 小时内最多上传 10 张照片。',saved:'店铺头像已更新'},
 ja:{save:'保存',invalid:'5 MB 以下の JPEG、PNG、WebP 画像を選んでください。',failed:'保存できませんでした。もう一度お試しください。',off:'現在、店舗の写真はアップロードできません。',limit:'24 時間に 10 枚までアップロードできます。',saved:'店舗の写真を更新しました'},
 ko:{save:'저장',invalid:'5 MB 이하의 JPEG, PNG 또는 WebP 이미지를 선택하세요.',failed:'사진을 저장하지 못했습니다. 다시 시도하세요.',off:'지금은 스토어 사진을 업로드할 수 없습니다.',limit:'24시간 동안 사진을 10장까지 업로드할 수 있습니다.',saved:'스토어 사진이 업데이트되었습니다'}
})

function photoUrl(value){
 try{
  if(typeof value!=='string'||value.length>2048)return ''
  const url=new URL(value)
  return url.protocol==='https:'&&!url.username&&!url.password&&!url.hash?url.href:''
 }catch{return ''}
}


function StorePhoto({store,context,ready,onSaved}){
 const {t}=useDisplayTranslation(),tr=useSellerStoreText()

 const [sheet,setSheet]=useState(false)
 const [view,setView]=useState('')
 const [file,setFile]=useState(null)
 const [previewReady,setPreviewReady]=useState(false)
 const [busy,setBusy]=useState(false)
 const [error,setError]=useState('')

 const camera=useRef(null)
 const album=useRef(null)
 const dialog=useRef(null)
 const previewCanvas=useRef(null)
 const pending=useRef(null)
 const uploaded=useRef(null)

 const src=photoUrl(store?.avatarUrl)
 const title=t('readerProfilePhotoSheet.title')
 const storeId=context.store.id

 useEffect(()=>()=>pending.current?.abort(),[])

 // Decode the selected image directly into canvas.
 // No user-controlled URL is passed to JSX.
 useEffect(()=>{
  if(!file||view!=='edit')return

  let cancelled=false
  const canvas=previewCanvas.current

  setPreviewReady(false)

  async function renderPreview(){
   let bitmap=null

   try{
    if(!canvas)throw new Error('PREVIEW_UNAVAILABLE')

    if(!['image/jpeg','image/png','image/webp'].includes(file.type)){
     throw new Error('INVALID_IMAGE_TYPE')
    }

    if(file.size<16||file.size>5*1024*1024){
     throw new Error('INVALID_IMAGE_SIZE')
    }

    bitmap=await createImageBitmap(file)

    if(cancelled)return

    if(!bitmap.width||!bitmap.height){
     throw new Error('INVALID_IMAGE_DIMENSIONS')
    }

    const maxSize=1024
    const scale=Math.min(
     1,
     maxSize/Math.max(bitmap.width,bitmap.height)
    )

    canvas.width=Math.max(
     1,
     Math.round(bitmap.width*scale)
    )

    canvas.height=Math.max(
     1,
     Math.round(bitmap.height*scale)
    )

    const ctx=canvas.getContext('2d')

    if(!ctx)throw new Error('CANVAS_UNAVAILABLE')

    ctx.clearRect(0,0,canvas.width,canvas.height)

    ctx.drawImage(
     bitmap,
     0,
     0,
     canvas.width,
     canvas.height
    )

    setPreviewReady(true)

   }catch{
    if(!cancelled){
     setPreviewReady(false)
     setError('invalid')
    }
   }finally{
    bitmap?.close()
   }
  }

  void renderPreview()

  return ()=>{
   cancelled=true

   if(canvas){
    canvas.width=1
    canvas.height=1
   }
  }
 },[file,view])

 useEffect(()=>{
  if(!view)return

  const node=dialog.current
  const previous=document.body.style.overflow

  node.showModal()
  document.body.style.overflow='hidden'

  return ()=>{
   node.close()
   document.body.style.overflow=previous
  }
 },[view])

 function close(){
  if(pending.current)return

  setView('')
  setFile(null)
  setPreviewReady(false)
  setError('')
  uploaded.current=null
 }

 function open(){
  if(!ready&&!src){
   setView('off')
   return
  }

  setSheet(true)
 }

 function select(action){
  setSheet(false)

  if(action==='view'&&src){
   setView('view')
   return
  }

  if(!ready)return

  if(action==='upload')album.current?.click()
  if(action==='choose')album.current?.click()
 }

 function choose(event){
  const image=event.target.files?.[0]
  event.target.value=''

  if(!image||!ready)return

  setPreviewReady(false)
  setError('')
  uploaded.current=null

  if(
   !['image/jpeg','image/png','image/webp'].includes(image.type)||
   image.size<16||
   image.size>5*1024*1024
  ){
   setFile(null)
   setView('invalid')
   return
  }

  setFile(image)
  setView('edit')
 }

 async function save(){
  if(
   !ready||
   !file||
   !previewReady||
   pending.current
  )return

  const controller=new AbortController()
  const signal=controller.signal

  pending.current=controller

  setBusy(true)
  setError('')

  try{
   if(!uploaded.current){
    const {uploadSellerAvatar}=await import(
     '../../services/sellerAvatarUpload.js'
    )

    if(signal.aborted)return

    const url=await uploadSellerAvatar({
     file,
     signal,
     ready
    })

    if(signal.aborted||!photoUrl(url)){
     throw new Error('SELLER_INVALID_AVATAR')
    }

    uploaded.current=url
   }

   // Preserve the latest store name and bio.
   const latest=await context.api.overview(signal)
   const current=latest?.store

   if(
    signal.aborted||
    current?.status!=='active'||
    current.id!==storeId
   ){
    throw new Error('SELLER_FORBIDDEN')
   }

   const updated=await context.api.updateStore(
    storeId,
    {
     name:current.name,
     bio:current.bio??'',
     avatarUrl:uploaded.current
    },
    signal
   )

   if(
    signal.aborted||
    updated?.id!==storeId||
    updated.avatarUrl!==uploaded.current
   ){
    throw new Error('SELLER_UPDATE_FAILED')
   }

   pending.current=null

   close()
   onSaved()

  }catch(e){
   if(!signal.aborted){
    const code=e?.code||e?.message

    setError(
     code==='SELLER_AVATAR_RATE_LIMIT'
      ?'limit'
      :code==='SELLER_INVALID_AVATAR'
       ?'invalid'
       :[
         'DIRECT_UPLOAD_CATEGORY_DENIED',
         'DIRECT_UPLOAD_NOT_ENABLED',
         'SELLER_AVATAR_NOT_READY'
        ].includes(code)
        ?'off'
        :'failed'
    )
   }
  }finally{
   if(pending.current===controller){
    pending.current=null
   }

   if(!signal.aborted)setBusy(false)
  }
 }

 return <>
  <div className="relative h-[92px] w-[92px] shrink-0 rounded-full sm:h-[112px] sm:w-[112px]">

   <button
    type="button"
    aria-label={title}
    aria-haspopup="dialog"
    className="block h-full w-full rounded-full"
    onClick={open}
   >
    <SellerAvatar store={store} size="h-full w-full"/>
   </button>

   <button
    type="button"
    aria-label={t('readerProfilePhotoSheet.upload')}
    className="absolute -bottom-0.5 -right-0.5 flex h-7 w-7 items-center justify-center rounded-full border-[3px] border-white bg-[#111827] text-white shadow-sm active:scale-95 sm:h-8 sm:w-8"
    onClick={()=>{
     if(!ready){
      setView('off')
      return
     }

     album.current?.click()
    }}
   >
    <i className="fa-solid fa-camera text-[11px]" aria-hidden="true"/>
   </button>

  </div>

  <input
   type="file"
   hidden
   ref={camera}
   accept="image/jpeg,image/png,image/webp"
   capture="user"
   onChange={choose}
  />

  <input
   type="file"
   hidden
   ref={album}
   accept="image/jpeg,image/png,image/webp"
   onChange={choose}
  />

  <ReaderProfilePhotoSheet
   open={sheet}
   onClose={()=>setSheet(false)}
   onSelect={select}
   enabledActions={[
    ...(ready?['upload','choose']:[]),
    ...(src?['view']:[])
   ]}
  />

  {view&&(
   <dialog
    ref={dialog}
    className="srs-photo-dialog"
    aria-label={title}
    onCancel={event=>{
     event.preventDefault()
     close()
    }}
    onClick={event=>{
     if(event.target===dialog.current)close()
    }}
   >
    <div>
     <strong>{title}</strong>

     {view==='view'&&src&&(
      <img
       src={src}
       alt={store?.name||title}
       onError={()=>setError('failed')}
      />
     )}

     {view==='edit'&&file&&(
      <canvas
       ref={previewCanvas}
       className="srs-photo-preview"
       role="img"
       aria-label={title}
       hidden={!previewReady}
       style={{
        display:previewReady?'block':'none',
        maxWidth:'100%',
        height:'auto',
        margin:'0 auto'
       }}
      />
     )}

     {view==='edit'&&!previewReady&&!error&&(
      <p role="status">
       {tr('loading')}
      </p>
     )}

     {(view==='off'||view==='invalid')&&(
      <p role="status">
       {t('sellerPhoto.'+view)}
      </p>
     )}

     {error&&(
      <p role="alert" className="app-danger">
       {t('sellerPhoto.'+error)}
      </p>
     )}

     <div className="srs-photo-actions">
      <button
       type="button"
       className="srs-secondary"
       disabled={busy}
       onClick={close}
      >
       {tr('close')}
      </button>

      {view==='edit'&&(
       <button
        type="button"
        className="srs-yellow"
        disabled={
         !ready||
         !previewReady||
         busy||
         error==='invalid'||
         error==='limit'||
         error==='off'
        }
        onClick={save}
       >
        {busy?tr('loading'):t('sellerPhoto.save')}
       </button>
      )}
     </div>
    </div>
   </dialog>
  )}
 </>
}


// Router state is only a local navigation hint, never proof of ownership.
function fromEarnings(state,accountId){
 const r=state?.earningsReturn
 return Boolean(accountId && r?.version===1 && r.from==='earnings' && r.readerId===accountId)
}

// Resolve the reader and author only when opening the shared Me sheet.
function StoreSwitcher({accountId,close}) {
 const navigate=useNavigate()
 const {authorUnreadCount}=useAuthorPageNotifications()
 const layer=useRef(null)
 const [reader,setReader]=useState(getActiveReaderUser)
 const [author,setAuthor]=useState(null)
 const [frame,setFrame]=useState('')
 useEffect(()=>{
  const controller=new AbortController(),token=getAuthToken()
  if(!token)return
  const load=async(path,accept)=>{
   try {
    const response=await fetch(API_BASE_URL+path,{
     signal:controller.signal,cache:'no-store',headers:{Authorization:'Bearer '+token}
    })
    if(!response.ok)return
    const data=await response.json()
    if(!controller.signal.aborted && getAuthToken()===token && data?.ok!==false)accept(data)
   } catch { /* The saved reader and the current Store remain available. */ }
  }
  void load('/api/users/me/summary',data=>{
   if(data.user?.id!==accountId)return
   setReader(data.user)
   setAuthor(data.has_author_page && data.author_page?.page_username ? data.author_page : null)
  })
  void load('/api/profile-frames/selection',data=>{
   if(data.frame?.image_url?.startsWith('https://'))setFrame(data.frame.image_url)
  })
  const previous=document.body.style.overflow
  document.body.style.overflow='hidden'
  return ()=>{controller.abort();document.body.style.overflow=previous}
 },[accountId])
 // The shared Me sheet is above the still-mounted Store menu.
 useEffect(()=>{
  const trigger=document.activeElement
  const dialog=layer.current?.querySelector('[role="dialog"]')
  const active=dialog?.querySelector('[aria-current="page"]')||dialog?.querySelector('button')
  active?.focus({preventScroll:true})
  return ()=>{if(trigger?.isConnected)trigger.focus({preventScroll:true})}
 },[])
 function showStoreLogoFallback(event){
  const image=event.target
  if(image.getAttribute('src')==='/assets/Icons/Logo Shadow 2.svg'){
   image.src='/assets/Icons/Logo%20Shadow%202.webp'
  }
 }
 function keepFocus(event){
  if(event.key!=='Tab')return
  const buttons=layer.current.querySelectorAll('[role="dialog"] button:not([disabled])')
  const first=buttons[0],last=buttons[buttons.length-1]
  if(!first)return
  if(event.shiftKey && event.target===first){event.preventDefault();last.focus()}
  if(!event.shiftKey && event.target===last){event.preventDefault();first.focus()}
 }
 const go=path=>{close();navigate(path)}
 return <div ref={layer} className="srs-switcher-layer" onKeyDown={keepFocus} onErrorCapture={showStoreLogoFallback}>
  <ProfileSwitcherSheet open activeProfile="seller" onClose={close}
  displayName={reader?.name} avatarUrl={reader?.avatar_url||reader?.avatarUrl} frameUrl={frame}
  authorPage={author} showAuthorPage={!!author} authorNotificationCount={authorUnreadCount}
  onOwnAccount={()=>go('/me')} onAuthorPage={()=>go('/author/page')}
  onManageAccount={()=>go('/profile/settings?from=me-switcher')}/>
 </div>
}

function ProfileOnlyStoreView({slug,context,onSwitchProfile,switching}){
 const {t}=useDisplayTranslation(),tr=useSellerStoreText(),location=useLocation(),navigate=useNavigate()
 const [menu,setMenu]=useState(false)
 const close=useCallback(()=>setMenu(false),[])
 const store=context?.status==='ready'&&context.store?.status==='active'&&context.store.slug===slug?context.store:null
 const back=()=>navigate(fromEarnings(location.state,context?.accountId)?'/me/earnings':'/me',{replace:true})
 return <PageShell className="app-page srs-page">
  <PageHeader title={store?.name||t('sellerProfileView.store')} onBack={back} backLabel={t('sellerProfileView.back')}
   right={store && <button type="button" className="p-2" aria-label={tr('menu')} onClick={()=>{setMenu(true);context.refreshNotificationCount?.()}}><i className="fa-solid fa-bars"/></button>}/>
  <main className="mx-auto max-w-[680px] p-4">
   {context?.status==='loading' && <PageLoadingState label={tr('loading')}/>}
   {context?.status!=='loading' && !store && <PageErrorState title={tr('failed')} actionLabel={context?.enabled?tr('retry'):undefined} onAction={context?.enabled?context.refresh:undefined}/>}
   {store && <>
    <SurfaceCard className="p-4">
     <button type="button" className="flex w-full items-center gap-3 text-left" onClick={onSwitchProfile} aria-label={tr('switchProfile')}>
      <SellerAvatar store={store} size="h-16 w-16"/>
      <span className="min-w-0 flex-1"><strong className="app-title block break-words text-xl">{store.name}</strong>
      <span className="app-muted text-xs">{context.bookCount??'—'} {tr('books')}</span></span>
      <i className="fa-solid fa-chevron-down" aria-hidden="true"/>
     </button>
     {store.bio&&<p className="app-title mt-3 whitespace-pre-wrap break-words text-sm">{store.bio}</p>}
     <p className="app-muted mt-4 border-t border-[var(--shadow-border)] pt-3 text-xs">{t('sellerProfileView.paused')}</p>
    </SurfaceCard>
    <SellerStoreMenu open={menu} switching={switching} profileOnly owner store={store} onClose={close} onSwitchProfile={onSwitchProfile}/>
   </>}
  </main>
 </PageShell>
}

const managementPaths={books:'/seller/manage/books',categories:'/seller/manage/categories',finance:'/seller/manage/finance',settings:'/seller/manage/settings'}
export default function SellerStorePage({request,viewerKey,onReport,avatarReady=false,installed=false,enabled=false,profileOnly=false}={}){
 const {slug:raw}=useParams(),context=useSellerStore(),tr=useSellerStoreText(),location=useLocation()
 const [switching,setSwitching]=useState(false)
 const publicApi=useMemo(()=>typeof request==='function'?createSellerApi(request):null,[request])
 let slug=null
 try{slug=sellerSlug(raw)}catch{}
 const api=enabled===true?(publicApi||context?.api):null
 const identity=viewerKey??context?.accountId??'guest'
 const owner=!!slug&&context?.status==='ready'&&context.store?.status==='active'&&context.store.slug===slug
 const picking=new URLSearchParams(location.search).get('view')==='add-books'
 useEffect(()=>{
  const meta=document.createElement('meta')
  meta.name='robots';meta.content='noindex, nofollow';document.head.appendChild(meta)
  return ()=>meta.remove()
 },[])
 useEffect(()=>{setSwitching(false)},[slug,identity,location.key,owner])
 const switchProfile=()=>{if(owner)setSwitching(true)}
 let page
 if(profileOnly){
  page=<ProfileOnlyStoreView slug={slug} context={context} onSwitchProfile={switchProfile} switching={switching}/>
 }else if(!slug||!api){
  page=<PageShell><PageErrorState title={tr('failed')}/></PageShell>
 }else if(picking&&context?.status==='loading'){
  page=<PageShell className="srs-page"><PageLoadingState label={tr('loading')}/></PageShell>
 }else if(picking&&owner){
  page=<StorePicker key={context.store.id} context={context} request={request}/>
 }else{
  page=<StoreView key={slug+':'+identity} slug={slug} api={api} request={request} viewerKey={identity} context={context}
   owner={owner} onSwitchProfile={switchProfile} switching={switching} avatarReady={avatarReady===true} onReport={onReport} installed={installed}/>
 }
 return <>{page}{owner&&switching&&<StoreSwitcher accountId={context.accountId} close={()=>setSwitching(false)}/>}</>
}

function StoreView({slug,api,request,viewerKey,context,owner,onSwitchProfile,switching,avatarReady,onReport,installed}){
 const tr=useSellerStoreText(),tx=usePickerText(),{t}=useDisplayTranslation()
 const location=useLocation(),navigate=useNavigate(),[menu,setMenu]=useState(false)
 const initial=useRef(readSellerStoreView(location.state,slug)),restored=useRef(false)
 const q=useSellerStorefront({api,slug,viewerKey,initialView:initial.current})
 const [kind,setKind]=useState(()=>['novel','manga','chat_story'].includes(location.state?.shelfKind)?location.state.shelfKind:'all')
 const [last,setLast]=useState(null)
 const [photoSaved,setPhotoSaved]=useState(false)
 useEffect(()=>{
  if(!photoSaved)return
  const timer=setTimeout(()=>setPhotoSaved(false),2300)
  return ()=>clearTimeout(timer)
 },[photoSaved])
 function refreshPhoto(){
  setPhotoSaved(true)
  q.retry()
  void context.refresh()
 }
 const store=q.data?.store||last?.store||(owner?context.store:null)
 const earningsBack=owner&&fromEarnings(location.state,context?.accountId)?()=>navigate('/me/earnings',{replace:true}):undefined
 const close=useCallback(()=>setMenu(false),[])
 useEffect(()=>{if(!owner)setMenu(false)},[owner])
 useEffect(()=>{if(q.data)setLast(q.data)},[q.data])
 useEffect(()=>{
  if(restored.current||q.loading||!q.data)return
  const frame=requestAnimationFrame(()=>{restored.current=true;window.scrollTo({top:q.initialScrollY,behavior:'instant'})})
  return ()=>cancelAnimationFrame(frame)
 },[q.loading,q.data,q.initialScrollY])
 function saveView(){
  const state={...location.state,...sellerStoreViewState(slug,{...q.filter,page:q.page||1,scrollY:window.scrollY}),shelfKind:kind}
  navigate(location.pathname+location.search,{replace:true,state})
  return state
 }
 function openBook(book){const state=saveView();navigate(sellerBookPath(slug,book.storyId),{state})}
 function selectManagement(key){
  if(!owner||!Object.hasOwn(managementPaths,key))return
  const state=saveView();navigate(managementPaths[key],{state})
 }
 function addBooks(){
  if(!owner)return
  const state=saveView()
  navigate(sellerStorePath(slug)+'?view=add-books',{state:{...state,fromSellerShelf:slug}})
 }
 const active=q.filter.category==='pdf'?'pdf':kind
 const items=kind==='all'||active==='pdf'?q.items:q.items.filter(b=>bookKind(b)===kind)
 const categories=(q.data||last)?.categories||[]
 const custom=categories.some(c=>c.id===q.filter.category)
 // The public API accepts all, pdf or a custom category. Never send it a type.
 // Load the next bounded page on demand when this type has no matches yet.
 const filling=!items.length && q.hasNext && !q.error && kind!=='all'
 useEffect(()=>{if(filling&&!q.loadingMore)void q.loadMore()},[filling,q.loadingMore,q.loadMore])
 function choose(next){
  setKind(next==='pdf'?'all':next)
  const category=next==='pdf'?'pdf':'all'
  if(q.filter.category!==category)q.setCategory(category)
 }
 return <PageShell className="app-page srs-page">
  {photoSaved&&<div role="status" className="srs-notice">{t('sellerPhoto.saved')}</div>}
  <SellerStoreHeader photo={owner&&<StorePhoto key={context.store.id} store={store} context={context} ready={avatarReady} onSaved={refreshPhoto}/>}
   owner={owner} store={store} bookCount={q.data?.bookCount??last?.bookCount??context?.bookCount}
   keyword={q.keyword} onKeyword={q.setKeyword} language={q.filter.language} onLanguage={q.setLanguage}
   onMenu={()=>{setMenu(true);void context.refreshNotificationCount?.()}} onSwitchProfile={onSwitchProfile}
   onExplore={()=>navigate('/')} onInstall={!installed?()=>navigate('/install'):undefined}
   onReport={onReport?()=>onReport(slug):undefined} shareUrl={window.location.origin+sellerStorePath(slug)}
   onBack={earningsBack} backLabel={t('sellerProfileView.back')}/>
  <SellerStoreMenu open={menu} switching={switching} owner={owner} store={store} onClose={close} onSwitchProfile={onSwitchProfile} onSelect={selectManagement}/>
  <main className="srs-main">
   {owner&&<StoreActions key={context.store.id} request={request} context={context} onAdd={addBooks}
    onManage={()=>selectManagement('books')} onSaved={q.retry}/>}
   <div className="srs-row">
    <h2>{owner?tx('mine'):tr('books')}</h2>
    {!!categories.length&&<select aria-label={tr('categories')} className="app-input rounded-lg border p-1 text-xs"
     value={custom?q.filter.category:'all'} onChange={e=>{setKind('all');q.setCategory(e.target.value)}}>
     <option value="all">{tr('categories')}</option>
     {categories.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}
    </select>}
   </div>
   <BookTabs value={custom?'':active} onChange={choose}/>
   {(q.loading||filling)&&<PageLoadingState label={tr('loading')}/>}
   {q.error&&!q.data&&<PageErrorState title={tr('failed')} actionLabel={tr('retry')} onAction={q.error==='SELLER_CATEGORY_NOT_FOUND'?()=>choose('all'):q.retry}/>}
   {q.data&&!filling&&<>
    {!items.length&&!q.error&&<EmptyShelf empty={q.data.bookCount===0} onAdd={owner?addBooks:null}/>}
    {!!items.length&&<div className="srs-shelf"><SellerBookGrid items={items} onOpen={openBook}/></div>}
    {q.error&&<p role="alert" className="app-danger mt-3 text-center text-sm">{tr('failed')}</p>}
    {q.hasNext&&<button type="button" onClick={q.loadMore} disabled={q.loadingMore} className="srs-more">{tr(q.loadingMore?'loading':q.error?'retry':'loadMore')}</button>}
   </>}
  </main>
 </PageShell>
}
