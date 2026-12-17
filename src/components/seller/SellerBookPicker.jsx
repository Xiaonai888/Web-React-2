import {useEffect,useRef,useState} from 'react'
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
  <svg viewBox="0 0 160 100" width="132" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
   <ellipse cx="80" cy="91" rx="56" ry="4" stroke="none" fill="currentColor" opacity=".08"/>
   <path stroke="#9970da" d="M24 17v10m-5-5h10m103-8v10m-5-5h10"/>
   <path d="M80 4v10m-19-3 5 8m33-8-5 8"/>
   <path fill="#e3d3ff" d="M14 61Q50 51 80 76Q110 51 146 61L156 77Q157 82 151 81Q109 74 86 84Q80 89 74 84Q51 74 9 81Q3 82 4 77Z"/>
   <path fill="#c8a5fa" d="M103 71v19l6-5 6 3V70Z"/>
   <g fill="var(--shadow-bg-surface)">
    <path d="M80 79Q48 67 8 73L25 49Q55 40 80 65Q105 40 135 49L152 73Q112 67 80 79Z"/>
    <path d="M80 79Q53 57 15 58L34 36Q63 34 80 63Q97 34 126 36L145 58Q107 57 80 79Z"/>
    <path d="M80 79Q65 45 24 44L40 27Q78 31 80 79Q82 31 120 27L136 44Q95 45 80 79Z"/>
   </g>
  </svg>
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
function useCatalogue(request,id,query){
 const [result,setResult]=useState(null),[revision,refresh]=useState(0)
 const key=JSON.stringify([query,revision])
 const [more,start]=useState(null)
 const job=more?.key===key?more:null
 useEffect(()=>{start(null)},[key])
 useEffect(()=>{
  if(!query){setResult(null);return}
  const controller=new AbortController()
  const n=job?.page||1
  const run=async()=>{
   try{
    const data=await catalogue(request,id,{...query,page:n},controller.signal)
    if(controller.signal.aborted)return
    if(!Array.isArray(data.items)||data.count<0||data.count>100||!Number.isInteger(data.count)||data.items.length>18||typeof data.hasNext!=='boolean')throw new Error()
    const rows=data.items.map(b=>({...b,storyId:sellerId(b.storyId)}))
    setResult(prev=>{
     const map=new Map(n===1||prev?.key!==key?[]:prev.items.map(b=>[b.storyId,b]))
     for(const b of rows)map.set(b.storyId,b)
     return {key,page:n,items:[...map.values()],count:data.count,hasNext:data.hasNext}
    })
   }catch{
    if(!controller.signal.aborted)setResult(prev=>n===1||prev?.key!==key?{key,page:1,items:[],error:true}:{...prev,error:true})
   }
  }
  void run()
  return ()=>controller.abort()
 },[job,request,id,key])
 const current=result?.key===key?result:null
 return {...current,items:current?.items||[],loading:!!query&&!current,
  retry:()=>refresh(x=>x+1),loadingMore:!!current&&job?.key===key&&job.page>current.page&&!current.error,
  loadMore:()=>{setResult(prev=>({...prev,error:false}));start({key,page:current.page+1})}}
}

function useAdd(request,id,done){
 const [busy,setBusy]=useState(false),[error,setError]=useState('')
 const pending=useRef(null)
 useEffect(()=>()=>pending.current?.abort(),[request,id])
 async function save(ids){
  if(!ids.length||pending.current)return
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
  {!full&&!!data.items.length&&<section className="srs-discover">
   <div className="srs-row"><h2><span aria-hidden="true">✦</span> {tx('discover')}</h2>
    <button type="button" onClick={onAdd}>{tx('see')} <i className="fa-solid fa-chevron-right" aria-hidden="true"/></button>
   </div>
   <div className="srs-rail" ref={rail}>
    {data.items.map(b=><Candidate key={b.storyId} book={b} disabled={write.busy} onSelect={()=>write.save([b.storyId])}/>)}
   </div>
   {data.items.length>3&&<div className="srs-arrows">{[-1,1].map(d=>
    <button key={d} type="button" aria-label={tx(d<0?'previous':'next')} onClick={()=>rail.current.scrollBy({left:d*(rail.current.clientWidth+10),behavior:'smooth'})}>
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
 const {id,slug}=context.store,limit=context.bookLimit??100
 const [input,setInput]=useState(''),[query,setQuery]=useState('')
 const [kind,setKind]=useState('all'),[mode,setMode]=useState('weekly')
 const [list,setList]=useState(false),[selection,setSelection]=useState([])
 useEffect(()=>{window.scrollTo(0,0)},[])
 useEffect(()=>{
  const timer=setTimeout(()=>setQuery(input.trim()),350)
  return ()=>clearTimeout(timer)
 },[input])
 const terms=parseStoryInput(query,window.location.origin)
 const data=useCatalogue(request,id,terms&&{mode:query?'search':mode,kind,...terms})
 const back=()=>{
  if(location.state?.fromSellerShelf===slug)navigate(-1)
  else navigate(sellerStorePath(slug),{replace:true})
 }
 const write=useAdd(request,id,back)
 const lastCount=useRef(context.bookCount??0)
 useEffect(()=>{if(data.count!=null)lastCount.current=data.count},[data.count])
 const count=data.count??lastCount.current
 const full=count>=limit
 const waiting=input.trim()!==query||data.loading
 function toggle(storyId){
  setSelection(ids=>{
   if(ids.includes(storyId))return ids.filter(x=>{return x!==storyId})
   return ids.length+count<limit?[...ids,storyId]:ids
  })
 }
 function reset(){
  setSelection([]);write.clear();data.retry()
 }
 return <PageShell className="app-page srs-page">
  <PageHeader title={tx('add')} onBack={back} backLabel={t('sellerProfileView.back')}
   right={<span className="text-sm">{count}/{limit}</span>}/>
  <main className="srs-main srs-picker">
   <form role="search" className="srs-search" onSubmit={e=>{e.preventDefault();setQuery(input.trim())}}>
    <i className="fa-solid fa-magnifying-glass" aria-hidden="true"/>
    <input aria-label={tx('search')} type="search" value={input} maxLength={2048} placeholder={tx('search')} onChange={e=>setInput(e.target.value)}/>
    <button type="submit" aria-label={tr('search')}><i className="fa-solid fa-link" aria-hidden="true"/></button>
   </form>
   <BookTabs value={kind} onChange={setKind}/>
   <div className="srs-row">
    {query&&<h2>{tx('results')}</h2>}
    {!query&&<select className="srs-sort" aria-label={tx('browse')} value={mode} onChange={e=>setMode(e.target.value)}>
     {['weekly','new','completed'].map(k=><option key={k} value={k}>{tx(k)}</option>)}
    </select>}
    <div className="srs-modes">{['grid','list'].map(k=>
     <button type="button" key={k} aria-label={tx(k)} aria-pressed={list===(k==='list')} onClick={()=>setList(k==='list')}>
      <i aria-hidden="true" className={k==='grid'?'fa-solid fa-table-cells-large':'fa-solid fa-list'}/>
     </button>)}</div>
   </div>
   {waiting&&<PageLoadingState label={tr('loading')}/>}
   {!waiting&&!terms&&<p role="alert">{tx('badLink')}</p>}
   {!waiting&&terms&&data.error&&!data.items.length&&<PageErrorState title={tx('failed')} actionLabel={tr('retry')} onAction={data.retry}/>}
   {!waiting&&terms&&!data.error&&full&&<p role="status">{tx('limit')}</p>}
   {!waiting&&terms&&!data.error&&!full&&!data.items.length&&<EmptyShelf/>}
   {!waiting&&terms&&!full&&!!data.items.length&&<>
    <div className={list?'srs-results-list':'srs-grid'}>
     {data.items.map(book=>{
      const selected=selection.includes(book.storyId)
      return <Candidate key={book.storyId} book={book} list={list} selected={selected}
       disabled={write.busy||(!selected&&selection.length+count>=limit)}
       onSelect={()=>toggle(book.storyId)}/>
     })}
    </div>
    {data.hasNext&&<button type="button" className="srs-more" disabled={data.loadingMore}
     onClick={data.loadMore}>{tr(data.error?'retry':data.loadingMore?'loading':'loadMore')}</button>}
   </>}
   {!!selection.length&&<div className="srs-submit">
    {write.error&&<p className="app-danger" role="alert">{tx(write.error)} <button type="button" onClick={reset}>{tx('again')}</button></p>}
    <button type="button" className="srs-yellow" disabled={write.busy||selection.length+count>limit}
     onClick={()=>write.save(selection)}>{write.busy?tr('loading'):selection.length===1?tx('single'):tx('confirm',{count:selection.length})}</button>
   </div>}
  </main>
 </PageShell>
}
