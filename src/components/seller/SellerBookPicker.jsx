import {useCallback,useEffect,useRef,useState} from 'react'
import {useLocation,useNavigate} from 'react-router-dom'
import {PageShell,PageHeader,PageLoadingState,PageErrorState,FilterChip} from '../common/PagePrimitives'
import {useSellerStoreText} from './SellerStoreHeader.jsx'
import {sellerId} from '../../services/sellerApi.js'
import {sellerStorePath} from '../../utils/sellerNavigation.js'
import {registerTranslationNamespace} from '../../i18n/registerTranslations'
import {useDisplayTranslation} from '../../utils/displayLanguage'

const keys=['mine','add','empty','discover','see','novel','manga','chat_story','search','weekly','new','completed','grid','list','badLink','limit','confirm','results','again','changed','browse','failed','single','saveError','previous','next','added']
const words={
 en:['My Books','Add Books','No books yet','Discover','See all','Novel','Manga','Chat Story','Search title, author or paste link','Popular this week','New releases','Completed','Grid view','List view','Paste a Shadow story link.','Your store is full.','Add {{count}} Books','Search results','Retry','The selection has changed. Refresh and choose again.','Browse books','Could not load the catalogue.','Add 1 Book','Could not confirm the update. Refresh your books before retrying.','Previous books','Next books','Book added'],
 km:['រឿងរបស់ខ្ញុំ','បន្ថែមរឿង','មិនទាន់មានរឿងទេ','ស្វែងរករឿង','មើលទាំងអស់','ប្រលោមលោក','ម៉ាងហ្គា','រឿងឆាត','ចំណងជើង អ្នកនិពន្ធ ឬបិទភ្ជាប់ Link','ពេញនិយមប្រចាំសប្ដាហ៍','រឿងថ្មី','រឿងចប់','បង្ហាញក្រប','បង្ហាញបញ្ជី','សូមដាក់ Link រឿងពី Shadow។','ហាងរបស់អ្នកពេញហើយ។','បន្ថែម {{count}} រឿង','លទ្ធផលស្វែងរក','សាកម្ដងទៀត','បញ្ជីរឿងបានផ្លាស់ប្ដូរ។ សូមផ្ទុកឡើងវិញ ហើយរើសម្ដងទៀត។','រកមើលរឿង','មិនអាចផ្ទុកបញ្ជីរឿងបានទេ។','បន្ថែម 1 រឿង','មិនអាចបញ្ជាក់ការបន្ថែមបានទេ។ សូមផ្ទុកបញ្ជីឡើងវិញ មុនព្យាយាមម្ដងទៀត។','រឿងមុន','រឿងបន្ទាប់','បានបន្ថែមរឿងហើយ'],
 zh:['我的书籍','添加书籍','暂无书籍','发现','查看全部','小说','漫画','聊天故事','搜索书名、作者或粘贴链接','本周热门','最新发布','已完结','网格','列表','请粘贴 Shadow 作品链接。','商店已满。','添加 {{count}} 本书','搜索结果','重试','作品已变更，请刷新后重新选择。','浏览书籍','无法加载作品。','添加 1 本书','无法确认更新。请刷新后重试。','上一组','下一组','已添加作品'],
 ja:['自分の作品','作品を追加','まだ作品がありません','見つける','すべて見る','小説','マンガ','チャット小説','作品名・作者名で検索、またはリンクを貼り付け','今週の人気','新作','完結','グリッド','リスト','Shadow の作品リンクを貼り付けてください。','上限に達しました。','{{count}} 冊追加','検索結果','再試行','作品が変更されました。更新して選択し直してください。','作品を探す','作品を読み込めません。','1 冊追加','更新を確認できません。再読み込みしてください。','前の作品','次の作品','追加しました'],
 ko:['내 작품','작품 추가','아직 작품이 없습니다','발견','모두 보기','소설','만화','채팅 소설','제목, 작가 검색 또는 링크 붙여넣기','이번 주 인기','신작','완결','격자','목록','Shadow 작품 링크를 붙여넣으세요.','상점이 가득 찼습니다.','{{count}}권 추가','검색 결과','다시 시도','작품이 변경되었습니다. 새로고침 후 다시 선택하세요.','작품 탐색','작품을 불러올 수 없습니다.','1권 추가','변경을 확인하지 못했습니다. 새로고침하세요.','이전 작품','다음 작품','추가되었습니다']
}
registerTranslationNamespace('sellerPicker',Object.fromEntries(Object.entries(words).map(([locale,row])=>
 [locale,Object.fromEntries(keys.map((key,i)=>[key,row[i]]))])))
export function usePickerText(){
 const {t}=useDisplayTranslation()
 return (key,options)=>t('sellerPicker.'+key,options)
}
export function bookKind(book){
 const v=String(book.storyType||'novel').toLowerCase().replace(/[-_ ]/g,'')
 return v==='chatstory'?'chat_story':v
}
export function BookTabs({value,onChange}){
 const tr=useSellerStoreText(),tx=usePickerText()
 return <nav className="srs-tabs" aria-label={tr('categories')}>
  {['all','novel','manga','chat_story','pdf'].map(kind=>
   <FilterChip key={kind} selected={value===kind} aria-pressed={value===kind} onClick={()=>onChange(kind)}>
    {kind==='all'||kind==='pdf'?tr(kind):tx(kind)}
   </FilterChip>)}
 </nav>
}
export function EmptyShelf({empty,onAdd}){
 const tx=usePickerText(),tr=useSellerStoreText()
 return <div className="srs-empty">
  <img src="/assets/Icons/Picture/Girl%20Empty%20Box.webp" alt="" width="128" height="128" decoding="async"/>
  <strong className="app-title">{empty?tx('empty'):tr('empty')}</strong>
  {onAdd&&<button type="button" className="srs-yellow" onClick={onAdd}><i className="fa-solid fa-plus" aria-hidden="true"/>{tx('add')}</button>}
 </div>
}

// Only resolve a local Shadow path. No fetch or navigation to a pasted URL.
export function parseStoryInput(input,origin){
 const text=input.trim()
 if(!text)return {}
 if(!/^(?:[a-z][a-z0-9+.-]*:\/\/|\/|www\.|shadowerabook\.site\/)/i.test(text)){
  return Array.from(text).length<=120?{keyword:text}:null
 }
 try{
  const url=new URL(/^(?:www\.)?shadowerabook\.site\//i.test(text)?'https://'+text:text,origin)
  if(![origin,'https://shadowerabook.site','https://www.shadowerabook.site'].includes(url.origin)||url.username||url.password)return null
  const match=/^\/(?:story\/([^/]+)(?:\/episode\/[a-f\d-]+)?|seller\/store\/[\w-]+\/book\/([^/]+))\/?$/i.exec(url.pathname)
  return match?{storyId:sellerId(match[1]||match[2])}:null
 }catch{return null}
}

async function catalogue(request,id,query,signal,storyIds){
 const path='/api/seller/me/store/'+sellerId(id)
 const result=await request({auth:'required',signal,method:storyIds?'PUT':'GET',
  path:path+(storyIds?'/books':'/search?'+new URLSearchParams(query)),
  body:storyIds?{storyIds}:undefined})
 if(!result?.ok||!result.data)throw new Error(result?.code||'SELLER_OPERATION_FAILED')
 return result.data
}
const PAGE_SIZE=9
const AUTO_PAGES=3
const MAX_RESULTS=100
const MAX_PAGES=Math.ceil(MAX_RESULTS/PAGE_SIZE)

function useCatalogue(request,id,query){
 const [result,setResult]=useState(null)
 const [revision,refresh]=useState(0)
 const params=JSON.stringify(query)
 const key=JSON.stringify([id,params,revision])
 const session=useRef(null)
 useEffect(()=>{
  const filters=JSON.parse(params)
  if(!filters){setResult(null);return}
  const controller=new AbortController()
  const state={key,pending:false,page:0,items:new Map(),hasNext:true}
  session.current=state
  state.next=async()=>{
   if(state.pending||!state.hasNext||session.current!==state)return
   state.pending=true
   const page=state.page+1
   const discover=filters.mode==='discover'
   if(page>1)setResult(prev=>({...prev,loadingMore:true,error:false}))
   try{
    const data=await catalogue(request,id,{...filters,page},controller.signal)
    if(controller.signal.aborted||session.current!==state)return
    const size=discover?6:Math.min(PAGE_SIZE,MAX_RESULTS-(page-1)*PAGE_SIZE)
    if(!Array.isArray(data.items)||!Number.isInteger(data.count)||data.count<0||data.count>100||
       data.items.length>size||typeof data.hasNext!=='boolean')throw new Error('Invalid picker page')
    const rows=data.items.map(book=>({...book,storyId:sellerId(book.storyId)}))
    for(const row of rows)state.items.set(row.storyId,row)
    state.page=page
    state.hasNext=!discover&&data.hasNext&&rows.length!==0&&page<MAX_PAGES&&state.items.size<MAX_RESULTS
    setResult({key,page,items:[...state.items.values()],count:data.count,hasNext:state.hasNext})
   }catch{
    if(!controller.signal.aborted&&session.current===state){
     setResult(prev=>state.page?{...prev,error:true,loadingMore:false}:{key,items:[],error:true})
    }
   }finally{state.pending=false}
  }
  void state.next()
  return ()=>{controller.abort();if(session.current===state)session.current=null}
 },[request,id,key,params])
 const current=result?.key===key?result:null
 const loadMore=useCallback(()=>{
  if(session.current?.key===key)void session.current.next()
 },[key])
 return {...current,items:current?.items||[],loading:!!query&&!current,
  retry:()=>refresh(x=>x+1),loadMore}
}

// One request per intersection. Stop after pages 1, 2 and 3, and never
// automatically retry a failed page. The button also works without IO.
function MoreBooks({data}){
 const tr=useSellerStoreText()
 const target=useRef(null)
 const {page,loadingMore,error,loadMore}=data
 useEffect(()=>{
  if(!target.current||loadingMore||error||page>=AUTO_PAGES||typeof IntersectionObserver!=='function')return
  let active=true
  const observer=new IntersectionObserver(entries=>{
   if(active&&entries.some(entry=>entry.isIntersecting)){
    active=false
    observer.disconnect()
    loadMore()
   }
  },{rootMargin:'0px 0px 48px 0px'})
  // Keep the initial nine visible until scrolling begins. On a very tall
  // display the visible button also lets the user advance without scrolling.
  function observe(){
   if(active&&target.current)observer.observe(target.current)
  }
  if(window.scrollY>0)observe()
  else window.addEventListener('scroll',observe,{once:true,passive:true})
  return ()=>{
   active=false
   window.removeEventListener('scroll',observe)
   observer.disconnect()
  }
 },[page,loadingMore,error,loadMore])
 return <button ref={target} type="button" className="srs-more" disabled={loadingMore}
  aria-busy={!!loadingMore} onClick={loadMore}>{tr(error?'retry':loadingMore?'loading':'loadMore')}</button>
}

function useAdd(request,id,done){
 const [busy,setBusy]=useState(false),[error,setError]=useState('')
 const pending=useRef(null)
 useEffect(()=>()=>pending.current?.abort(),[request,id])
 async function save(ids){
  if(!ids.length||ids.length>MAX_RESULTS||pending.current)return
  const controller=new AbortController()
  pending.current=controller
  setBusy(true);setError('')
  try{
   const data=await catalogue(request,id,null,controller.signal,ids)
   if(!Number.isInteger(data.count)||data.added!==ids.length)throw new Error()
   if(!controller.signal.aborted)done(data)
  }catch(e){
   if(!controller.signal.aborted){
    if(e.message==='SELLER_BOOK_LIMIT')setError('limit')
    else if(['SELLER_STORY_INELIGIBLE','SELLER_DUPLICATE'].includes(e.message))setError('changed')
    else setError('saveError')
   }
  }finally{
   if(pending.current===controller)pending.current=null
   if(!controller.signal.aborted)setBusy(false)
  }
 }
 return {busy,error,save,clear:()=>setError('')}
}

function Candidate({book,list,selected,disabled,onSelect}){
 const tr=useSellerStoreText(),tx=usePickerText()
 const [broken,setBroken]=useState(false)
 const [info,show]=useState(false)
 const kind=bookKind(book)
 const details=(<span className="srs-details">
  <span>{book.authorName}</span>
  <span>{['novel','manga','chat_story'].includes(kind)?tx(kind):book.storyType}
   {book.totalEpisodes!=null && ' · '+book.totalEpisodes+' '+tr('episodes')}{book.pdf&&' · '+tr('pdf')}</span>
 </span>)
 const {title}=book
 return <article className={'srs-item'+(list?' srs-list':'')}>
  <button type="button" className="srs-info" onClick={()=>show(!info)} aria-expanded={info}>
   <span className="srs-cover" data-chosen={selected}>
    {!broken&&book.coverUrl?.startsWith('https://') && <img src={book.coverUrl} alt="" loading="lazy" decoding="async" onError={()=>setBroken(true)}/>}
    {(broken||!book.coverUrl)&&<i aria-hidden="true" className="fa-solid fa-book-open"/>}
   </span>
   <span className="srs-copy"><strong>{title}</strong>{(list||info)&&details}
    {info&&list&&<span className="app-muted text-xs">{[book.storyLanguage,book.storyStatus].filter(Boolean).join(' · ')}</span>}
   </span>
  </button>
  <button type="button" className="srs-pick" aria-label={tx('add')+' · '+book.title}
   aria-pressed={selected} disabled={disabled} onClick={onSelect}>
   <i className={selected?'fa-solid fa-check':'fa-solid fa-plus'} aria-hidden="true"/>
  </button>
 </article>
}

export function StoreActions({request,context,onAdd,onManage,onSaved}){
 const tx=usePickerText(),tr=useSellerStoreText()
 const id=context.store.id
 const data=useCatalogue(request,id,{mode:'discover'})
 const [notice,setNotice]=useState(null)
 const write=useAdd(request,id,()=>{
  data.retry();onSaved();setNotice({})
 })
 useEffect(()=>{
  if(!notice)return
  const timer=setTimeout(()=>setNotice(null),2200)
  return ()=>clearTimeout(timer)
 },[notice])
 const full=(context.bookLimit??100)<=(data.count??0)
 const rail=useRef(null)
 return <>
  <div className="srs-actions">
   <button type="button" className="srs-yellow" onClick={onAdd}><i className="fa-solid fa-plus" aria-hidden="true"/>{tx('add')}</button>
   <button type="button" className="srs-secondary" onClick={onManage}><i className="fa-solid fa-book-open" aria-hidden="true"/>{tr('manageBooks')}</button>
  </div>
  {data.loading&&<div className="srs-preview" role="status" aria-label={tr('loading')}>
   <span/><span/><span/>
  </div>}
  {!full&&!!data.items.length&&<section className="srs-discover">
   <div className="srs-row"><h2><span aria-hidden="true">✦</span> {tx('discover')}</h2>
    <button type="button" onClick={onAdd}>{tx('see')} <i className="fa-solid fa-chevron-right" aria-hidden="true"/></button>
   </div>
   <div className="srs-rail" ref={rail}>
    {data.items.map(b=><Candidate key={b.storyId} book={b} disabled={write.busy} onSelect={()=>write.save([b.storyId])}/>)}
   </div>
   {data.items.length>3&&<div className="srs-arrows">{[-1,1].map(d=>
    <button key={d} type="button" aria-label={tx(d<0?'previous':'next')} onClick={()=>rail.current.scrollBy({left:d*(rail.current.clientWidth+8),behavior:'smooth'})}>
     <i className={'fa-solid fa-chevron-'+(d<0?'left':'right')} aria-hidden="true"/>
    </button>)}</div>}
  </section>}
  {notice&&<div className="srs-notice" role="status"><i className="fa-solid fa-check" aria-hidden="true"/> {tx('added')}</div>}
  {data.error&&<button className="srs-more" type="button" onClick={data.retry}>{tx('discover')} · {tr('retry')}</button>}
  {write.error&&<p role="alert" className="app-danger">{tx(write.error)} <button type="button" onClick={()=>{write.clear();data.retry();onSaved()}}>{tr('retry')}</button></p>}
 </>
}


export function StorePicker({context,request}){
 const tx=usePickerText(),tr=useSellerStoreText(),{t}=useDisplayTranslation()
 const navigate=useNavigate(),location=useLocation()
 const {id,slug}=context.store
 const limit=Math.min(100,context.bookLimit??100)

 const searchPage=new URLSearchParams(location.search).get('search')==='1'

 const [input,setInput]=useState('')
 const [query,setQuery]=useState('')
 const [kind,setKind]=useState('all')
 const [mode,setMode]=useState('weekly')
 const [list,setList]=useState(false)
 const [selection,setSelection]=useState([])
 const [sortOpen,setSortOpen]=useState(false)

 const sortRef=useRef(null)
 const browseScroll=useRef(0)

 useEffect(()=>{
  window.scrollTo(0,0)
 },[])

 useEffect(()=>{
  const timer=setTimeout(()=>setQuery(input.trim()),350)
  return ()=>clearTimeout(timer)
 },[input])

 useEffect(()=>{
  if(!sortOpen)return

  function closeOutside(event){
   if(!sortRef.current?.contains(event.target)){
    setSortOpen(false)
   }
  }

  function closeEscape(event){
   if(event.key==='Escape')setSortOpen(false)
  }

  document.addEventListener('pointerdown',closeOutside)
  document.addEventListener('keydown',closeEscape)

  return ()=>{
   document.removeEventListener('pointerdown',closeOutside)
   document.removeEventListener('keydown',closeEscape)
  }
 },[sortOpen])

 useEffect(()=>{
  setSortOpen(false)
  const frame=requestAnimationFrame(()=>{
   window.scrollTo(0,searchPage?0:browseScroll.current)
  })
  return ()=>cancelAnimationFrame(frame)
 },[searchPage])

 const terms=parseStoryInput(query,window.location.origin)

 // Preserve the existing browse catalogue when opening Search.
 const browseData=useCatalogue(request,id,{mode,kind})

 const searchData=useCatalogue(
  request,
  id,
  searchPage&&query&&terms
   ?{mode:'search',kind,...terms}
   :null
 )

 const data=searchPage?searchData:browseData

 function openSearch(){
  browseScroll.current=window.scrollY
  const params=new URLSearchParams(location.search)
  params.set('search','1')

  navigate({
   pathname:location.pathname,
   search:'?'+params.toString()
  },{
   state:{
    ...location.state,
    fromSellerPickerSearch:true
   }
  })
 }

 function closeSearch(){
  setSortOpen(false)

  if(location.state?.fromSellerPickerSearch){
   navigate(-1)
   return
  }

  const params=new URLSearchParams(location.search)
  params.delete('search')

  navigate({
   pathname:location.pathname,
   search:params.toString()?'?'+params.toString():''
  },{
   replace:true,
   state:location.state
  })
 }

 function back(){
  if(searchPage){
   closeSearch()
   return
  }

  if(location.state?.fromSellerShelf===slug){
   navigate(-1)
  }else{
   navigate(sellerStorePath(slug),{replace:true})
  }
 }

 const write=useAdd(request,id,()=>{
  navigate(sellerStorePath(slug),{replace:true})
 })

 const lastCount=useRef(context.bookCount??0)

 useEffect(()=>{
  if(data.count!=null)lastCount.current=data.count
 },[data.count])

 const count=data.count??lastCount.current
 const full=count>=limit
 const overLimit=selection.length+count>limit
 const waiting=data.loading||
  (searchPage&&input.trim()!==query)

 const ready=!searchPage||Boolean(query&&terms)

 function toggle(storyId){
  setSelection(ids=>{
   if(ids.includes(storyId)){
    return ids.filter(x=>x!==storyId)
   }

   return ids.length+count<limit
    ?[...ids,storyId]
    :ids
  })
 }

 function reset(){
  setSelection([])
  write.clear()
  browseData.retry()
  if(searchPage)searchData.retry()
 }

 return <PageShell className="app-page srs-page">

  <header className="srs-picker-header">
   <div className="srs-picker-header-inner">

    <div className="srs-picker-header-row">

     <button
      type="button"
      className="srs-header-icon"
      onClick={back}
      aria-label={t('sellerProfileView.back')}
     >
      <i className="fa-solid fa-chevron-left" aria-hidden="true"/>
     </button>

     {searchPage?(
      <form
       role="search"
       className="srs-search srs-own-search"
       onSubmit={e=>{
        e.preventDefault()
        setQuery(input.trim())
       }}
      >
       <i className="fa-solid fa-magnifying-glass" aria-hidden="true"/>

       <input
        autoFocus
        type="search"
        value={input}
        maxLength={2048}
        aria-label={tx('search')}
        placeholder={tx('search')}
        onChange={e=>setInput(e.target.value)}
       />
      </form>
     ):(
      <>
       <h1>{tx('add')}</h1>

       <button
        type="button"
        className="srs-header-icon"
        aria-label={tr('search')}
        onClick={openSearch}
       >
        <i className="fa-solid fa-magnifying-glass" aria-hidden="true"/>
       </button>
      </>
     )}

    </div>

    <div className="srs-picker-count" aria-live="polite">
     {count+selection.length}/{limit}
    </div>

   </div>
  </header>

  <main className="srs-main srs-picker">

   <BookTabs value={kind} onChange={setKind}/>

   <div className="srs-row srs-picker-toolbar">

    <span className="srs-sort-label">
     {tx(searchPage?'results':mode)}
    </span>

    <div className="srs-picker-tools">

     {!searchPage&&(
      <div className="srs-sort-anchor" ref={sortRef}>

       <button
        type="button"
        className="srs-tool-icon"
        aria-label={tx('browse')}
        aria-expanded={sortOpen}
        onClick={()=>setSortOpen(value=>!value)}
       >
        <svg viewBox="0 0 24 24" fill="none"
         stroke="currentColor" strokeWidth="1.7"
         strokeLinecap="round">
         <path d="M4 6h16M7 12h10M10 18h4"/>
        </svg>
       </button>

       {sortOpen&&(
        <div className="srs-sort-popup">

         {['weekly','new','completed'].map(k=>(
          <button
           type="button"
           key={k}
           aria-pressed={mode===k}
           onClick={()=>{
            setMode(k)
            setSortOpen(false)
           }}
          >
           <span>{tx(k)}</span>

           {mode===k&&(
            <i className="fa-solid fa-check" aria-hidden="true"/>
           )}
          </button>
         ))}

        </div>
       )}

      </div>
     )}

     <button
      type="button"
      className="srs-tool-icon"
      aria-label={tx(list?'grid':'list')}
      onClick={()=>setList(value=>!value)}
     >
      {list?(
       <svg viewBox="0 0 24 24" fill="none"
        stroke="currentColor" strokeWidth="1.7"
        strokeLinecap="round">
        <path d="M9 5h11M9 12h11M9 19h11"/>
        <circle cx="4" cy="5" r="1"/>
        <circle cx="4" cy="12" r="1"/>
        <circle cx="4" cy="19" r="1"/>
       </svg>
      ):(
       <svg viewBox="0 0 24 24" fill="none"
        stroke="currentColor" strokeWidth="1.7">
        <rect x="3" y="3" width="7.5" height="7.5" rx="1.7"/>
        <rect x="13.5" y="3" width="7.5" height="7.5" rx="1.7"/>
        <rect x="3" y="13.5" width="7.5" height="7.5" rx="1.7"/>
        <rect x="13.5" y="13.5" width="7.5" height="7.5" rx="1.7"/>
       </svg>
      )}
     </button>

    </div>
   </div>

   {searchPage&&!input.trim()&&(
    <div className="srs-search-empty">
     <i className="fa-solid fa-magnifying-glass" aria-hidden="true"/>
     <span>{tx('search')}</span>
    </div>
   )}

   {waiting&&<PageLoadingState label={tr('loading')}/>}

   {!waiting&&searchPage&&query&&!terms&&(
    <p role="alert">{tx('badLink')}</p>
   )}

   {!waiting&&ready&&data.error&&!data.items.length&&(
    <PageErrorState
     title={tx('failed')}
     actionLabel={tr('retry')}
     onAction={data.retry}
    />
   )}

   {!waiting&&ready&&!data.error&&full&&(
    <p role="status">{tx('limit')}</p>
   )}

   {!waiting&&ready&&!data.error&&!full&&!data.items.length&&(
    <EmptyShelf/>
   )}

   {!waiting&&ready&&!full&&!!data.items.length&&(
    <>
     <div className={list?'srs-results-list':'srs-grid'}>
      {data.items.map(book=>{
       const selected=selection.includes(book.storyId)

       return <Candidate
        key={book.storyId}
        book={book}
        list={list}
        selected={selected}
        disabled={
         write.busy||
         (!selected&&selection.length+count>=limit)
        }
        onSelect={()=>toggle(book.storyId)}
       />
      })}
     </div>

     {data.hasNext&&<MoreBooks data={data}/>}
    </>
   )}

   {!!selection.length&&(
    <div className="srs-submit">

     {!write.error&&overLimit&&(
      <p role="alert">
       {tx('limit')}
       <button type="button" onClick={reset}>
        {tx('again')}
       </button>
      </p>
     )}

     {write.error&&(
      <p className="app-danger" role="alert">
       {tx(write.error)}
       <button type="button" onClick={reset}>
        {tx('again')}
       </button>
      </p>
     )}

     <button
      type="button"
      className="srs-yellow"
      disabled={write.busy||waiting||overLimit}
      onClick={()=>write.save(selection)}
     >
      {write.busy
       ?tr('loading')
       :selection.length===1
        ?tx('single')
        :tx('confirm',{count:selection.length})}
     </button>

    </div>
   )}

  </main>
 </PageShell>
}
