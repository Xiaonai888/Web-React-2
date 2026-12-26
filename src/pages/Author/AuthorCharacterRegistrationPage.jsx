import { useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { ChevronLeft, Plus, Users, Search, Gift, Trash2, Pencil, Sparkles, X } from 'lucide-react'
import { useAuthorPageFooterVisibility } from '../../components/AuthorPageFooterShell'
import { useAuthorMenuReturn } from '../../utils/authorMenuNavigation'
import { getDisplayLanguageId, useDisplayTranslation } from '../../utils/displayLanguage'
import { registerTranslationNamespace } from '../../i18n/registerTranslations'
import { characterSaveFailure } from '../../utils/characterSaveDiagnostics.mjs'
import { getAuthToken } from '../../config/api'
import { getReaderSessionIdentity, isActiveReaderSession } from '../../utils/readerActiveAccount'
import { startCharacterQueue, listCharacterJobs, subscribeCharacterJobs, retryCharacterJob, recoverCharacterJob } from '../../utils/authorCharacterSaveQueue'
import { CHARACTER_POLICY } from '../../utils/authorCharacterRules'
import { fetchAuthorCharacters, deleteAuthorCharacter, purchaseAuthorCharacterSlots } from '../../services/authorCharacter.service'
import { rememberedCharacterList, readRegistrationCache, loadRegistrationCache, invalidateRegistrationCache, rememberRegistrationView } from '../../services/characterRegistrationCache.mjs'
import useRegistrationScroll from '../../services/useRegistrationScroll.js'
import SlotPurchasePopup from '../../components/author/characters/SlotPurchasePopup'
import AuthorCharacterForm from '../../components/author/characters/AuthorCharacterForm'
import CharacterRegistrationFooter from '../../components/author/characters/relationships/CharacterRegistrationFooter'
import OwnerCharacterImage from '../../components/author/characters/OwnerCharacterImage'
import { CharacterAccountNotice, useCharacterSessionKey } from '../../components/events/CharacterAccountGate'

registerTranslationNamespace('characterSaveDiagnostics', {
  en: { report:'Save report', copy:'Copy report', copied:'Copied', manual:'Select and copy the report manually.', refresh:'Refresh report', unavailable:'Could not refresh the report.' },
  km: { report:'របាយការណ៍រក្សាទុក', copy:'ចម្លងរបាយការណ៍', copied:'បានចម្លង', manual:'សូមជ្រើសអត្ថបទ និងចម្លងរបាយការណ៍ដោយខ្លួនឯង។', refresh:'អាប់ដេតរបាយការណ៍', unavailable:'មិនអាចអាប់ដេតរបាយការណ៍បានទេ។' },
  zh: { report:'保存报告', copy:'复制报告', copied:'已复制', manual:'请手动选择并复制报告。', refresh:'刷新报告', unavailable:'无法刷新报告。' },
  ja: { report:'保存レポート', copy:'レポートをコピー', copied:'コピーしました', manual:'レポートを選択して手動でコピーしてください。', refresh:'レポートを更新', unavailable:'レポートを更新できませんでした。' },
  ko: { report:'저장 보고서', copy:'보고서 복사', copied:'복사됨', manual:'보고서를 선택하여 직접 복사하세요.', refresh:'보고서 새로 고침', unavailable:'보고서를 새로 고칠 수 없습니다.' },
})

function CharacterSaveReport({ job, token }) {
  const { t } = useDisplayTranslation()
  const words = key => t(`characterSaveDiagnostics.${key}`)
  const [report,setReport] = useState(job.report)
  const [message,setMessage] = useState('')
  const [refreshing,setRefreshing] = useState(false)
  const area=useRef(null)
  const request=useRef(0)
  useEffect(()=>{request.current++;setReport(job.report);setMessage('');setRefreshing(false)},[job.report])
  useEffect(()=>()=>{request.current++},[])
  const refresh=async()=>{
    const current=++request.current
    setRefreshing(true);setMessage('')
    try {
      const rows=await listCharacterJobs(token)
      if(current!==request.current || !isActiveReaderSession(token))return
      const updated=rows.find(row=>row.id===job.id)
      if(updated)setReport(updated.report)
      else setMessage(words('unavailable'))
    } catch {if(current===request.current)setMessage(words('unavailable'))}
    finally {if(current===request.current)setRefreshing(false)}
  }
  const copy=async()=>{
    if(!isActiveReaderSession(token))return
    try {
      if(!navigator.clipboard?.writeText)throw new Error('Clipboard unavailable')
      await navigator.clipboard.writeText(report)
      if(isActiveReaderSession(token))setMessage(words('copied'))
    } catch {
      area.current?.focus();area.current?.select()
      setMessage(words('manual'))
    }
  }
  return <details className="min-w-0 border-t border-[var(--shadow-border)] pt-2" onToggle={event=>{if(event.currentTarget.open)void refresh()}}>
    <summary className="cursor-pointer text-xs font-semibold text-[var(--shadow-text-secondary)]">{words('report')}</summary>
    <div className="mt-2 space-y-2">
      <textarea ref={area} readOnly value={report || ''} aria-label={words('report')} rows={8} className="block w-full resize-y rounded-lg border border-[var(--shadow-border)] bg-[var(--shadow-bg-soft)] p-2 font-mono text-xs text-[var(--shadow-text-primary)]"/>
      <div className="flex flex-wrap gap-2">
        <button type="button" className={button} disabled={refreshing || !report} onClick={()=>void copy()}>{words('copy')}</button>
        <button type="button" className={button} disabled={refreshing} onClick={()=>void refresh()}>{words('refresh')}</button>
      </div>
      {message && <p role="status" className="text-xs text-[var(--shadow-text-secondary)]">{message}</p>}
    </div>
  </details>
}

const card = 'rounded-2xl border border-[#EEEAF3] bg-white p-3 shadow-[0_3px_14px_rgba(53,31,96,0.045)]'
const button = 'rounded-xl border border-[#E6E0EF] bg-white px-3 py-2 text-sm font-semibold text-[#35274F] disabled:opacity-50'
const primary = 'rounded-xl bg-gradient-to-br from-[#9256FA] to-[#6729DB] px-3 py-2 text-sm font-semibold text-white disabled:opacity-50'
// Local presentation only: existing wallet icon, no new remote image or package.
const diamondIcon = '/assets/Icons/Diamond.svg'
function DiamondAmount({ value }) {
  return <span className="inline-flex items-center justify-center gap-1.5 align-middle font-bold tabular-nums"><img src={diamondIcon} alt="" className="h-5 w-5 shrink-0 object-contain"/><span>{Number(value).toLocaleString()}</span></span>
}
const diamonds = value => <DiamondAmount value={value}/>
const actionCopy = {
  en: ['Create a new character and start your story on Shadow.', 'Get more slots to create and manage characters.'],
  km: ['បង្កើតតួអង្គថ្មី និងចាប់ផ្តើមរឿងរបស់អ្នកនៅលើ Shadow។', 'បន្ថែមចំនួនកន្លែងសម្រាប់បង្កើត និងគ្រប់គ្រងតួអង្គ។'],
  zh: ['创建新角色，在 Shadow 开启你的故事。', '增加角色名额，创建并管理更多角色。'],
  ja: ['新しいキャラクターを登録して、Shadowで物語を始めましょう。', '登録枠を増やして、さらに多くのキャラクターを管理できます。'],
  ko: ['새 캐릭터를 등록하고 Shadow에서 이야기를 시작하세요.', '등록 슬롯을 늘려 더 많은 캐릭터를 만들고 관리하세요.'],
}
function CharacterArtwork({ type }) {
  if (type === 'add') return (
    <svg aria-hidden="true" viewBox="0 0 184 132" className="h-full w-full max-w-[184px] overflow-visible">
      <defs>
        <linearGradient id="charBookCover" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#C1A8FF"/><stop offset=".52" stopColor="#9A6CF1"/><stop offset="1" stopColor="#6B36D8"/></linearGradient>
        <linearGradient id="charBookPlus" x1="0" y1="0" x2="0" y2="1"><stop stopColor="#A976FF"/><stop offset="1" stopColor="#6722E4"/></linearGradient>
        <linearGradient id="charBookPage" x1="0" y1="0" x2="0" y2="1"><stop stopColor="#FFFFFF"/><stop offset="1" stopColor="#E5DDFD"/></linearGradient>
      </defs>
      <ellipse cx="93" cy="112" rx="57" ry="10" fill="#DCD0FA" opacity=".55"/>
      <path d="M19 48l3.4-8 3.6 8 8 3.5-8 3.5-3.6 8-3.4-8-8-3.5zM151 78l3-7 3 7 7 3-7 3-3 7-3-7-7-3zM141 21l2.2-5.2 2.2 5.2 5.2 2.2-5.2 2.2-2.2 5.2-2.2-5.2-5.2-2.2z" fill="#FFD250"/>
      <g transform="rotate(12 85 68)">
        <rect x="45" y="26" width="81" height="87" rx="10" fill="#6232C9"/>
        <path d="M49 90h73v15a5 5 0 0 1-5 5H58a10 10 0 0 1-9-10z" fill="url(#charBookPage)"/>
        <path d="M56 101h61" stroke="#CFC2F0" strokeWidth="1.5" strokeLinecap="round"/>
        <rect x="42" y="16" width="81" height="83" rx="10" fill="url(#charBookCover)" stroke="#BDA2FB" strokeWidth="1.5"/>
        <path d="M49 23v67" stroke="#E2D5FF" strokeWidth="2.5" strokeLinecap="round" opacity=".85"/>
        <circle cx="84" cy="43" r="11" fill="#FAF7FF"/>
        <path d="M66 68a18 17 0 0 1 36 0c0 4-36 4-36 0" fill="#FAF7FF"/>
        <path d="M57 97h13v22l-6.5-5-6.5 5z" fill="#FFD34E"/>
      </g>
      <circle cx="128" cy="95" r="24" fill="#E7DAFF"/>
      <circle cx="128" cy="95" r="20" fill="url(#charBookPlus)" stroke="#FFF" strokeWidth="2"/>
      <path d="M119 95h18M128 86v18" stroke="#FFF" strokeWidth="3.5" strokeLinecap="round"/>
    </svg>
  )
  if (type === 'buy') return (
    <svg aria-hidden="true" viewBox="0 0 184 132" className="h-full w-full max-w-[184px] overflow-visible">
      <defs><linearGradient id="charTicketGold" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#FFF1A4"/><stop offset=".55" stopColor="#FFD45F"/><stop offset="1" stopColor="#F4AD24"/></linearGradient><linearGradient id="charTicketBack" x1="0" y1="0" x2="0" y2="1"><stop stopColor="#FFE185"/><stop offset="1" stopColor="#F3B83D"/></linearGradient></defs>
      <ellipse cx="94" cy="107" rx="62" ry="10" fill="#F5DE9C" opacity=".47"/>
      <path d="M20 33l3-7 3 7 7 3-7 3-3 7-3-7-7-3zM154 87l3-7 3 7 7 3-7 3-3 7-3-7-7-3z" fill="#FFD04B"/>
      <path d="M134 17l1-10m9 15 7-8m1 15 10-3" stroke="#F7C748" strokeWidth="4" strokeLinecap="round"/>
      <g transform="rotate(-16 87 63)"><path d="M29 36h111v15a8 8 0 0 0 0 16v15H29V67a8 8 0 0 0 0-16z" fill="url(#charTicketBack)" stroke="#FFDE80" strokeWidth="2" strokeLinejoin="round"/></g>
      <g transform="rotate(-8 96 76)"><path d="M42 49h112v16a8 8 0 0 0 0 16v16H42V81a8 8 0 0 0 0-16z" fill="#EBA925" transform="translate(0 3)" strokeLinejoin="round"/><path d="M42 49h112v16a8 8 0 0 0 0 16v16H42V81a8 8 0 0 0 0-16z" fill="url(#charTicketGold)" stroke="#FFF0BA" strokeWidth="2.5" strokeLinejoin="round"/><path d="M54 56v34m88-34v34" stroke="#E9B53A" strokeWidth="1.3" strokeDasharray="3 4"/><image href={diamondIcon} x="78" y="57" width="39" height="33" preserveAspectRatio="xMidYMid meet"/></g>
    </svg>
  )
  return (
    <svg aria-hidden="true" viewBox="0 0 184 132" className="h-auto w-[150px] max-w-full">
      <defs><linearGradient id="charEmptyBox" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#E0D0FF"/><stop offset="1" stopColor="#AC8FF1"/></linearGradient><linearGradient id="charEmptyCard" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#D9C5FF"/><stop offset="1" stopColor="#9B73E9"/></linearGradient></defs>
      <ellipse cx="91" cy="115" rx="67" ry="10" fill="#EDE6FA"/>
      <path d="M45 66l45-16 49 16-48 22z" fill="#8660D6"/>
      <g transform="rotate(-8 90 51)"><rect x="64" y="15" width="54" height="70" rx="8" fill="url(#charEmptyCard)" stroke="#F7F2FF" strokeWidth="3"/><circle cx="91" cy="36" r="9" fill="#FFF"/><path d="M76 56a15 13 0 0 1 30 0c0 3-30 3-30 0" fill="#FFF"/></g>
      <path d="M45 70l46 16 48-16v37l-48 13-46-13z" fill="url(#charEmptyBox)"/>
      <path d="M91 86v34l48-13V70z" fill="#B89AF1" opacity=".6"/>
      <path d="M45 65l46 17-15 18-49-17zM139 65L91 82l15 18 49-17z" fill="#F2EBFF" stroke="#E5D9FA" strokeWidth="1.5" strokeLinejoin="round"/>
      <path d="M92 99l2.4 5.7 5.6 2.3-5.6 2.3L92 115l-2.4-5.7-5.6-2.3 5.6-2.3z" fill="#8853E3"/>
      <path d="M134 20l3-9m6 16 8-6m-5 15 9-2" stroke="#FFCF4B" strokeWidth="4" strokeLinecap="round"/>
    </svg>
  )
}
function CharacterActionCard({ variant, title, description, action, disabled, onClick }) {
  const add = variant === 'add'
  return (
    <button type="button" disabled={disabled} onClick={onClick}
      className="flex aspect-[9/16] min-h-[234px] min-w-0 flex-col overflow-hidden rounded-[20px] border border-[#EEEAF4] bg-white text-center shadow-[0_5px_18px_rgba(53,31,96,0.07)] transition active:scale-[0.98] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#7945E7] disabled:cursor-not-allowed disabled:opacity-55">
      <span className={`flex h-[43%] min-h-[88px] w-full shrink-0 items-center justify-center overflow-hidden rounded-b-[28%] px-2 pt-2 ${add ? 'bg-gradient-to-br from-[#FBF8FF] to-[#EEE3FF]' : 'bg-gradient-to-br from-[#FFFDF6] to-[#FFF0C9]'}`}>
        <CharacterArtwork type={variant}/>
      </span>
      <span className="flex min-h-0 flex-1 flex-col items-center justify-between gap-2 px-2.5 pb-3 pt-2.5 sm:px-4 sm:pb-4">
        <span className="block w-full min-w-0">
          <span className="block break-words text-[clamp(13px,3.7vw,18px)] font-bold leading-tight text-[#21183D]">{title}</span>
          <span className="mt-1.5 block break-words text-[11px] leading-snug text-[#625E70] sm:text-[13px]">{description}</span>
        </span>
        <span className={`flex min-h-9 w-full items-center justify-center gap-1 rounded-full px-1.5 py-2 text-[12px] font-bold leading-tight sm:min-h-10 sm:text-sm ${add ? 'bg-gradient-to-br from-[#9256FA] to-[#6729DB] text-white shadow-[0_3px_8px_rgba(110,48,223,0.20)]' : 'bg-gradient-to-br from-[#FFE77C] to-[#FFC72D] text-[#29203C]'}`}>{action}</span>
      </span>
    </button>
  )
}
// A pending purchase survives modal close and reload in the same browser tab/session.
// The key is only a client-side namespace; server authentication and the RPC own authorization.
function pendingKey(token) {
  if (!token) return null
  let hash = 2166136261
  for (let i = 0; i < token.length; i++) hash = Math.imul(hash ^ token.charCodeAt(i), 16777619)
  return `shadow_character_purchase_v1:${(hash >>> 0).toString(36)}:${token.length}`
}
function readPending(token) {
  try {
    const key = pendingKey(token)
    const item = key && JSON.parse(sessionStorage.getItem(key) || 'null')
    return item && /^[0-9a-f-]{36}$/i.test(item.id) && Number.isSafeInteger(item.quantity) && item.quantity >= 1 && item.quantity <= 1000 && item.price === CHARACTER_POLICY.priceDiamonds
      ? { ...item, attempted: true } : null
  } catch { return null }
}
function writePending(token, item) {
  try {
    const key = pendingKey(token)
    if (key) item ? sessionStorage.setItem(key, JSON.stringify(item)) : sessionStorage.removeItem(key)
  } catch { /* in-memory retry remains available */ }
}
const definitivePurchaseErrors = new Set(['INSUFFICIENT_DIAMONDS','CHARACTER_INVALID_PURCHASE','CHARACTER_PRICE_CHANGED','CHARACTER_AUTHOR_REQUIRED','CHARACTER_SLOT_LIMIT','CHARACTER_PURCHASE_NOT_READY'])
function Progress({ count, total }) { return <div className="h-1.5 overflow-hidden rounded-full bg-[#F2EEF8]" role="progressbar" aria-valuenow={Math.min(count,total)} aria-valuemin={0} aria-valuemax={Math.max(total,1)}><div className="h-full rounded-full bg-[#8051E6]" style={{width:`${Math.min(100, Math.max(0,count/Math.max(1,total)*100))}%`}}/></div> }
export default function AuthorCharacterRegistrationPage() {
  useAuthorPageFooterVisibility(false)
  const sessionKey = useCharacterSessionKey()
  return sessionKey ? <AuthenticatedAuthorCharacterRegistration key={sessionKey} /> : <main className="p-4"><CharacterAccountNotice /></main>
}
function AuthenticatedAuthorCharacterRegistration() {
  const navigate = useNavigate(), returnToAuthorMenu = useAuthorMenuReturn()
  const location = useLocation()
  const searchOpen = new URLSearchParams(location.search).get('view') === 'search'
  const { t } = useDisplayTranslation(), text = key => t(`authorCharacterRegistration.${key}`)
  const language = String(getDisplayLanguageId() || 'en').toLowerCase().split(/[-_]/)[0]
  const [addDescription, buyDescription] = actionCopy[language === 'kh' ? 'km' : language] || actionCopy.en
  const token = useRef(getAuthToken()).current
  const [initialList] = useState(()=>rememberedCharacterList(token))
  const [items,setItems] = useState(initialList.items), [quota,setQuota] = useState(initialList.quota)
  const [query,setQuery] = useState('')
  const searchInput = useRef(null)
  const clearSearchLabel = ({en:'Clear search',km:'សម្អាតការស្វែងរក',kh:'សម្អាតការស្វែងរក',zh:'清除搜索',ja:'検索をクリア',ko:'검색 지우기'})[language] || 'Clear search'
  const [searchRequest,setSearchRequest] = useState({term:'',page:1})
  const [searchResult,setSearchResult] = useState({items:[],more:false,loading:true,error:'',term:''})
  const [page,setPage] = useState(initialList.page), [more,setMore] = useState(initialList.more), [loading,setLoading] = useState(!initialList.quota), [error,setError] = useState(''), [revision,setRevision] = useState(0)
  const [editor,setEditor] = useState(null), [detail,setDetail] = useState(null), [purchase,setPurchase] = useState(null), [busy,setBusy] = useState(false)
  const [pending,setPending] = useState(()=>readPending(token)), [purchaseError,setPurchaseError] = useState('')
  const mutation = useRef(null), mutationLock = useRef(false)
  const [purchaseInfo,setPurchaseInfo]=useState(null),[purchaseInfoLoading,setPurchaseInfoLoading]=useState(false),[purchaseInfoError,setPurchaseInfoError]=useState(''),[purchaseInfoRetry,setPurchaseInfoRetry]=useState(0)
  const purchaseOpen=Boolean(purchase)
  useEffect(()=>{
    if(!purchaseOpen)return
    const controller=new AbortController()
    setPurchaseInfo(null);setPurchaseInfoLoading(true);setPurchaseInfoError('')
    fetchAuthorCharacters({search:'',page:1,signal:controller.signal,token}).then(result=>{
      if(!controller.signal.aborted&&isActiveReaderSession(token))setPurchaseInfo(result.quota)
    }).catch(err=>{if(!controller.signal.aborted)setPurchaseInfoError(err.message||text('failed'))}).finally(()=>{if(!controller.signal.aborted)setPurchaseInfoLoading(false)})
    return()=>controller.abort()
  },[purchaseOpen,purchaseInfoRetry,token])
  const [saveJobs,setSaveJobs]=useState([]), [jobError,setJobError]=useState(''), [jobAction,setJobAction]=useState(false), [jobsReady,setJobsReady]=useState(false)
  const jobWords = ['km','kh'].includes(language) ? { waiting:'រង់ចាំរក្សាទុក', failed:'មិនទាន់រក្សាទុកបាន', retry:'សាកម្តងទៀត', recover:'កែព្រាង', title:'ការរក្សាទុកមិនទាន់ចប់', backup:'បានរក្សាព្រាងក្នុងឧបករណ៍', unavailable:'មិនអាចអានព្រាងក្នុងឧបករណ៍បាន។' } : { waiting:'Waiting to save', failed:'Save not completed', retry:'Retry', recover:'Edit draft', title:'Pending saves', backup:'Draft saved on this device', unavailable:'Local drafts are unavailable.' }
  const pendingTargets=new Set(saveJobs.filter(j=>j.target).map(j=>j.target))
  const pendingCreates=saveJobs.filter(j=>!j.target).length
  useEffect(()=>{
    let closed=false, sequence=0
    const owner=getReaderSessionIdentity(token)?.userId
    const reload=async()=>{
      const n=++sequence
      try{const rows=await listCharacterJobs(token);if(!closed && n===sequence){setSaveJobs(rows);setJobError('')}}
      catch(err){if(!closed && n===sequence)setJobError(jobWords.unavailable+' · '+characterSaveFailure(err,'LOCAL_DRAFTS').code)}
      finally{if(!closed && n===sequence)setJobsReady(true)}
    }
    const unsubscribe=subscribeCharacterJobs(event=>{
      if(closed || event.owner!==owner || !isActiveReaderSession(token))return
      void reload()
      if(event.type==='saved'){invalidateRegistrationCache(token,['characters','structures','draft-details','image']);setPage(1);setSearchRequest(old=>({...old,page:1}));setRevision(v=>v+1)}
    })
    void reload()
    try {startCharacterQueue(token)}
    catch(err){setJobError(jobWords.unavailable+' · '+characterSaveFailure(err,'QUEUE_START').code)}
    return()=>{closed=true;unsubscribe()}
  },[token])
  const handleJob=async(job,recover=false)=>{
    if(jobAction)return
    setJobAction(true);setJobError('')
    try{
      if(recover){
        const restored=await recoverCharacterJob(token,job.id)
        if(isActiveReaderSession(token) && restored)setEditor(restored.target?{id:restored.target}:{})
      }else await retryCharacterJob(token,job.id)
    }catch(err){if(isActiveReaderSession(token))setJobError(text('failed')+' · '+characterSaveFailure(err,'QUEUE_RETRY').code)}
    finally{if(isActiveReaderSession(token))setJobAction(false)}
  }
  const refresh = () => {invalidateRegistrationCache(token,['characters']);setPage(1);setSearchRequest(old=>({...old,page:1}));setRevision(v=>v+1)}
  const searchWasOpen = useRef(searchOpen)
  const searchParamsFor = open => {
    const params = new URLSearchParams(location.search)
    if (open) params.set('view','search'); else params.delete('view')
    const value = params.toString()
    return {pathname:location.pathname,search:value ? `?${value}` : '',hash:location.hash}
  }
  const openSearch = () => {
    if (searchOpen || busy) return
    navigate(searchParamsFor(true), {state:{...location.state,characterSearchFromMain:true}})
  }
  const closeSearch = () => {
    if (location.state?.characterSearchFromMain === true) navigate(-1)
    else navigate(searchParamsFor(false), {replace:true})
  }
  useEffect(()=>{
    if (searchOpen) window.scrollTo(0,0)
    else if (searchWasOpen.current) {
      setQuery('');setSearchRequest({term:'',page:1})
      setSearchResult({items:[],more:false,loading:true,error:'',term:''})
      setDetail(null);setEditor(null)
    }
    searchWasOpen.current = searchOpen
  },[searchOpen])
  useEffect(()=>{
    if (!searchOpen) return
    const timer=setTimeout(()=>{
      const term=query.trim()
      setSearchRequest(old=>old.term===term ? old : {term,page:1})
    },250)
    return()=>clearTimeout(timer)
  },[query,searchOpen])
  // Search has its own results/pagination; never replace the main character list.
  useEffect(()=>{
    if (!searchOpen) return
    const controller=new AbortController()
    const {term,page:searchPage}=searchRequest
    setSearchResult(old=>({items:searchPage===1?[]:old.items,more:searchPage===1?false:old.more,loading:true,error:'',term}))
    fetchAuthorCharacters({search:term,page:searchPage,signal:controller.signal,token}).then(data=>{
      if(controller.signal.aborted)return
      setSearchResult(old=>({items:searchPage===1?data.items:[...new Map([...old.items,...data.items].map(item=>[item.id,item])).values()],more:data.has_more===true,loading:false,error:'',term}))
    }).catch(err=>{
      if(!controller.signal.aborted)setSearchResult(old=>({...old,loading:false,error:err.message||text('failed')}))
    })
    return()=>controller.abort()
  },[searchOpen,searchRequest,revision,token])
  useEffect(()=>{
    const controller=new AbortController(), signal=controller.signal
    setLoading(!readRegistrationCache(token,'characters',page));setError('')
    async function load(){
      let rows=[], latest=null, actual=1
      for(let p=1;p<=page;p++){
        latest=await loadRegistrationCache(token,'characters',p,sharedSignal=>fetchAuthorCharacters({search:'',page:p,signal:sharedSignal,token}),{signal})
        if(signal.aborted)return
        rows=[...new Map([...rows,...latest.items].map(item=>[item.id,item])).values()];actual=p
        if(!latest.has_more)break
      }
      if(signal.aborted||!latest)return
      setItems(rows);setQuota(latest.quota);setMore(latest.has_more===true)
      rememberRegistrationView(token,'characters',{page:actual})
      if(actual!==page)setPage(actual)
    }
    void load().catch(err=>{if(!signal.aborted)setError(err.name==='AbortError'?text('failed'):(err.message||text('failed')))}).finally(()=>{if(!signal.aborted)setLoading(false)})
    return()=>controller.abort()
  },[page,revision,token])
  useRegistrationScroll(token,'characters',!searchOpen&&!detail&&!editor,!!quota)
  useEffect(()=>()=>mutation.current?.abort(),[token])
  useEffect(()=>{setEditor(null);setDetail(null);setPurchase(null);setPurchaseError('');setPending(readPending(token));setBusy(false)},[token])
  const runMutation = async fn => {if(mutationLock.current)return;mutationLock.current=true;setBusy(true);setError('');const controller=new AbortController();mutation.current=controller;try{await fn(controller.signal);if(!controller.signal.aborted)refresh()}catch(err){if(!controller.signal.aborted)setError(err.message||text('failed'))}finally{mutationLock.current=false;if(!controller.signal.aborted)setBusy(false)}}
  const remove = item => {if(pendingTargets.has(item.id))return;if(window.confirm(text('deleteConfirm')))runMutation(async signal=>{await deleteAuthorCharacter(item.id,{signal,token});setDetail(null)})}
  if(editor) return <AuthorCharacterForm key={editor.id || 'new'} character={editor.id?editor:null} text={text} onBack={()=>setEditor(null)} onQueued={()=>{setEditor(null);if(searchOpen)closeSearch()}} onSaved={()=>{setEditor(null);refresh()}}/>
  const available = quota ? Math.max(0,quota.limit-quota.used):0
  const followers = Math.max(0,Number(quota?.followers)||0), episodes = Math.max(0,Number(quota?.max_published_episodes)||0)
  const price = CHARACTER_POLICY.priceDiamonds
  const buyQuota=purchaseOpen?purchaseInfo:quota
  const balance = Number.isSafeInteger(buyQuota?.diamond_balance) && buyQuota.diamond_balance >= 0 ? buyQuota.diamond_balance : null
  const canPurchase = buyQuota?.purchase_enabled === true && buyQuota?.unit_price_diamonds === price && balance !== null
  const openPurchase = () => {
    setPurchaseError('');setPurchaseInfo(null);setPurchaseInfoLoading(true);setPurchaseInfoError('')
    setPurchase(pending || { quantity: 1, id: crypto.randomUUID(), price })
  }
  const confirmPurchase = () => {
    if (mutationLock.current || !isActiveReaderSession(token) || !purchase || !Number.isSafeInteger(purchase.quantity) || purchase.quantity < 1 || purchase.quantity > 1000 || (!purchase.attempted && (!canPurchase || balance < purchase.quantity * price))) return
    const intent = { ...purchase, attempted: true }
    setPurchase(intent); setPending(intent); writePending(token,intent); setPurchaseError('')
    runMutation(async signal => {
      try {
        await purchaseAuthorCharacterSlots({quantity:intent.quantity,requestId:intent.id,expectedPriceDiamonds:price,signal,token})
        writePending(token,null)
        if (!signal.aborted) { setPending(null); setPurchase(null) }
      } catch (err) {
        // A retry of an uncertain request must preserve its original ID and quantity.
        // Only a first attempt with an explicit rejection is safe to discard.
        if (!purchase.attempted && definitivePurchaseErrors.has(err.code)) {
          writePending(token,null)
          if (!signal.aborted) { setPending(null); setPurchase({...intent,attempted:false,id:crypto.randomUUID()});setPurchaseInfo(null);setPurchaseInfoLoading(true);setPurchaseInfoRetry(n=>n+1) }
        }
        if (!signal.aborted) setPurchaseError(err.message || text('purchaseUnconfirmed'))
        throw err
      }
    })
  }
  const searchWaiting = searchOpen && (query.trim() !== searchRequest.term || searchResult.term !== searchRequest.term)
  const visibleItems = searchOpen ? (searchWaiting ? [] : searchResult.items) : items
  const visibleLoading = searchOpen ? searchWaiting || searchResult.loading : loading
  const visibleMore = searchOpen ? !searchWaiting && searchResult.more : more
  const visibleError = searchOpen ? (searchWaiting ? '' : searchResult.error) : error
  const loadMore = () => {
    if (visibleLoading) return
    if (searchOpen) setSearchRequest(old=>({...old,page:old.page+1}))
    else setPage(p=>p+1)
  }
  const retryVisible = () => {
    if (searchOpen) {
      setSearchRequest(old=>({...old,page:1}))
    } else refresh()
  }

  const handleBack = () => {
  if (!isActiveReaderSession(token)) return

  const localBack = detail
    ? () => setDetail(null)
    : searchOpen
      ? closeSearch
      : undefined

  returnToAuthorMenu(
    () => navigate('/author/page'),
    localBack
  )
}
  
  const headerIcon = 'flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[#21183D] transition hover:bg-[#F6F3FA] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#7945E7] disabled:opacity-50'
  return <main
  className="min-h-screen w-full bg-white text-[#21183D]"
  style={!searchOpen && !detail ? {
    paddingBottom: 'calc(76px + env(safe-area-inset-bottom, 0px))'
  } : undefined}
>
    <div className={`mx-auto space-y-4 px-4 pb-8 ${detail ? 'max-w-[800px]' : 'max-w-[480px]'}`}>
    <header className="sticky top-0 z-30 -mx-4 flex min-h-14 items-center gap-2 bg-white px-1">
      <button type="button" className={headerIcon} aria-label={text('back')} onClick={handleBack}><ChevronLeft size={26} strokeWidth={2.2}/></button>
      {searchOpen && !detail ? (
        <div className={`${card} flex min-h-11 min-w-0 flex-1 items-center gap-2.5 py-2 focus-within:border-[#AF8AF4]`}>
          <Search size={20} className="shrink-0 text-[#72618F]" aria-hidden="true"/>
          <input ref={searchInput} type="search" autoFocus autoComplete="off" enterKeyHint="search" aria-label={text('search')} className="min-w-0 w-full flex-1 bg-transparent text-sm text-[#21183D] outline-none placeholder:text-[#918A9E] [&::-webkit-search-cancel-button]:hidden" value={query} placeholder={text('search')} onChange={e=>setQuery(e.target.value)}/>
          {query && <button type="button" className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[#72618F] hover:bg-[#F6F3FA]" aria-label={clearSearchLabel} onClick={()=>{setQuery('');searchInput.current?.focus()}}><X size={17}/></button>}
        </div>
      ) : <>
        <h1 className="min-w-0 flex-1 text-xl font-bold">{text('title')}</h1>
        {!detail && <button type="button" className={headerIcon} disabled={busy} aria-label={text('search')} onClick={openSearch}><Search size={23} strokeWidth={2}/></button>}
      </>}
    </header>
    {(visibleError || (searchOpen && error)) && <div role="alert" className={card}><p className="text-sm text-red-600">{visibleError || error}</p><button type="button" className={button} disabled={busy} onClick={()=>{if(searchOpen && error)setError('');retryVisible()}}>{text('retry')}</button></div>}
    {detail ? <section className="space-y-4"><div className="flex gap-4"><OwnerCharacterImage imageRef={detail.profile_url} media={detail.profile_media} kind="profile" alt={detail.name} className="h-28 w-28 rounded-xl object-cover"/><div><h2 className="text-xl font-bold">{detail.name}</h2><p>{detail.nickname}</p><p className="text-sm opacity-70">{detail.role} · {text(detail.visibility==='public'?'public':'private')}</p></div></div><div className="grid grid-cols-2 gap-2">{(detail.gallery_urls||[]).map((url,i)=><OwnerCharacterImage key={url} imageRef={url} media={detail.gallery_media?.[i]} kind="gallery" loading="lazy" alt={detail.name} className="max-h-80 w-full rounded-xl object-contain"/>)}</div>{Object.keys(detail).filter(k=>['gender','age','birthday','height','occupation','personality','biography','relationships','private_notes'].includes(k)&&detail[k]).map(k=><div key={k}><h3 className="font-semibold">{text(k)}</h3><p className="whitespace-pre-wrap break-words text-sm">{detail[k]}</p></div>)}<div className="flex gap-2"><button className={primary} disabled={!jobsReady||busy||pendingTargets.has(detail.id)} onClick={()=>{setEditor(detail);setDetail(null)}}>{text('edit')}</button><button className={button} disabled={!jobsReady||busy||pendingTargets.has(detail.id)} onClick={()=>remove(detail)}>{text('delete')}</button></div></section> : <>
    {!searchOpen && quota && <><section className={`${card} space-y-2`}><div className="flex items-center gap-3"><span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#F1E9FF] text-[#7841DF]"><Users size={22}/></span><span className="min-w-0 flex-1 text-sm font-bold">{text('used')}</span><strong className="shrink-0 text-base font-bold tabular-nums text-[#6C32D8]">{quota.used} / {quota.limit}</strong></div><Progress count={quota.used} total={quota.limit}/><p className="text-xs text-[#6E6879]">{text('remaining')}: {available} · {text('purchased')}: {quota.purchased_slots||0}</p></section>
    {!quota.unlocked && <section className={`${card} space-y-3`}><h2 className="flex items-center gap-2 font-bold"><Gift size={20}/>{text('reward')}</h2>{[[text('followers'),followers,CHARACTER_POLICY.followers],[text('episodes'),episodes,CHARACTER_POLICY.episodes]].map(([label,count,total])=><div key={label}><div className="mb-1 flex justify-between gap-2 text-xs"><span>{label}</span><strong>{Math.min(count,total)}/{total}</strong></div><Progress count={count} total={total}/></div>)}</section>}
    {quota.unlocked && <p className="flex items-center gap-2 text-sm font-semibold text-[#95620D]"><Sparkles size={18} className="shrink-0 text-[#E8AC24]" aria-hidden="true"/>{text('unlocked')}</p>}
    <div className="grid grid-cols-2 items-stretch gap-3">
      <CharacterActionCard variant="add" title={text('add')} description={addDescription} disabled={!jobsReady||available<=pendingCreates||busy} onClick={()=>setEditor({})} action={<><Plus size={15} className="shrink-0" aria-hidden="true"/><span>{text('add')}</span></>}/>
      <CharacterActionCard variant="buy" title={text('buy')} description={buyDescription} disabled={busy||(!pending&&quota?.purchase_enabled!==true)} onClick={openPurchase} action={pending ? <span>{text('retryPurchase')}</span> : diamonds(price)}/>
    </div>{!available&&<p className="text-xs opacity-70">{text('noSlots')}</p>}{quota.wallet_unavailable&&<p className="text-xs opacity-70">{text('walletUnavailable')}</p>}</>}
    {!searchOpen && jobError && <p role="alert" className="text-sm text-amber-700">{jobError}</p>}
    {!searchOpen && saveJobs.length>0 && <section className="space-y-2" aria-label={jobWords.title}>
      <h2 className="text-sm font-semibold text-[#746B86]">{jobWords.title}</h2>
      {saveJobs.map(job=><article key={job.id} className={`${card} space-y-2`}><div className="flex items-center gap-3">
        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#F1E9FF] text-[#7945E7]"><Users size={22}/></div>
        <div className="min-w-0 flex-1"><p className="truncate font-semibold">{job.name}</p><p role="status" className={`text-xs ${job.status==='failed'?'text-red-600':'text-[#746B86]'}`}>{job.status==='failed'?jobWords.failed:job.status==='saving'?text('saving'):jobWords.waiting}</p><p className="text-[11px] text-[#746B86]">{jobWords.backup}</p></div>
        {['failed','queued'].includes(job.status) && <div className="flex shrink-0 flex-col gap-1"><button type="button" disabled={jobAction} className={button} onClick={()=>void handleJob(job)}>{jobWords.retry}</button>{job.canEdit && <button type="button" disabled={jobAction} className="text-xs text-[#7945E7] underline" onClick={()=>void handleJob(job,true)}>{jobWords.recover}</button>}</div>}
      </div><CharacterSaveReport job={job} token={token}/></article>)}
    </section>}
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">{visibleItems.map(item=><article key={item.id} className="overflow-hidden rounded-xl border border-[#EEEAF3] bg-white"><button
  type="button"
  className="block w-full text-left disabled:opacity-50"
  disabled={!jobsReady || busy || pendingTargets.has(item.id)}
  onClick={() => setEditor(item)}
><OwnerCharacterImage imageRef={item.profile_url} media={item.profile_media} kind="profile" alt={item.name} loading="lazy" className="aspect-square w-full object-cover"/><div className="p-2"><p className="truncate font-semibold">{item.name}</p><p className="truncate text-xs opacity-70">{item.role||text(item.visibility==='public'?'public':'private')}</p></div></button><div className="flex justify-end gap-3 px-3 pb-3"><button disabled={!jobsReady||busy||pendingTargets.has(item.id)} aria-label={text('edit')} onClick={()=>setEditor(item)}><Pencil size={16}/></button><button disabled={!jobsReady||busy||pendingTargets.has(item.id)} aria-label={text('delete')} onClick={()=>remove(item)}><Trash2 size={16}/></button></div></article>)}</div>
    {visibleLoading?<p role="status" className="py-5 text-center text-sm opacity-70">{text('loading')}</p>:!visibleError&&!error&&!visibleItems.length&&(searchOpen||!saveJobs.length)?<div className="flex flex-col items-center gap-3 px-4 pb-8 pt-3 text-center"><CharacterArtwork type="empty"/><p className="text-sm font-semibold text-[#746B86]">{text('empty')}</p></div>:null}
    {visibleMore&&<button type="button" disabled={visibleLoading} className={`${button} w-full`} onClick={loadMore}>{text('loadMore')}</button>}
    </>}
    {purchase && <SlotPurchasePopup
      kind="character" quantity={purchase.quantity} unitPrice={price} balance={balance}
      pending={Boolean(purchase.attempted)} busy={busy} loading={purchaseInfoLoading&&!purchase.attempted}
      disabled={!purchase.attempted&&!canPurchase}
      error={purchaseError||purchaseInfoError}
      notice={!purchase.attempted&&!purchaseInfoLoading&&purchaseInfo&&!canPurchase?text('walletUnavailable'):''}
      onRetry={purchaseInfoError?()=>setPurchaseInfoRetry(n=>n+1):undefined}
      onQuantityChange={value=>{setPurchaseError('');setPurchase(old=>({...old,quantity:value===''?'':Math.min(1000,Math.max(1,Math.floor(Number(value)||1)))}))}}
      onConfirm={confirmPurchase} onClose={()=>setPurchase(null)}
      confirmLabel={text(purchase.attempted?'retryPurchase':'confirm')} cancelLabel={text(purchase.attempted?'close':'cancel')}
      loadingLabel={text('buying')} retryLabel={text('retry')}
    />}
        </div>

    {!searchOpen && !detail && !purchase && (
      <CharacterRegistrationFooter />
    )}

  </main>
}

