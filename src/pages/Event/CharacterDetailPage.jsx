import { useEffect, useId, useRef, useState } from 'react'
import { Link, useParams, useNavigate, useLocation } from 'react-router-dom'
import { ChevronLeft, ChevronDown, ChevronUp } from 'lucide-react'
import { getDisplayLanguageId, useDisplayTranslation } from '../../utils/displayLanguage'
import { getAuthToken } from '../../config/api'
import { CHARACTER_EVENT_PATH, relatedStoryPath } from '../../utils/characterDiscoveryRules'
import { fetchPublicCharacter, recordCharacterView } from '../../services/characterDiscovery.service'
import PrivateCharacterImage from '../../components/events/PrivateCharacterImage'
import CharacterRelationshipMaps from '../../components/events/CharacterRelationshipMaps'
import { CharacterAccountNotice, useCharacterSessionKey } from '../../components/events/CharacterAccountGate'

const facts=['nickname','gender','age','birthday','height','occupation']
const sections=[['personality',3],['biography',5],['relationships',3]]
const hasText=value=>typeof value==='string'&&!!value.trim()
const copy={
  en:['Character Profile','Character Information','Read more','Read less'],
  km:['ព័ត៌មានតួអង្គ','ព័ត៌មានសង្ខេប','អានបន្ថែម','បង្រួម'],
  zh:['角色资料','角色信息','展开全文','收起'],
  ja:['キャラクタープロフィール','基本情報','もっと読む','閉じる'],
  ko:['캐릭터 프로필','캐릭터 정보','더 보기','접기'],
}
function useProfileWords(){
  useDisplayTranslation()
  const lang=String(getDisplayLanguageId()).toLowerCase().split(/[-_]/)[0]
  return copy[lang==='kh'?'km':lang]||copy.en
}
const backClass='flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[var(--shadow-text-primary)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#7945E7]'
function ExpandableText({title,value,lines,more,less}){
  const [expanded,setExpanded]=useState(false), [overflow,setOverflow]=useState(false)
  const section=useRef(null), content=useRef(null), measure=useRef(null), toggle=useRef(null)
  const contentId=useId()
  useEffect(()=>{
    const node=measure.current
    if(!node)return
    // A hidden, noninteractive copy measures the real wrapped line count at the current width.
    const update=()=>setOverflow(node.scrollHeight>node.clientHeight+1)
    update()
    const observer=typeof ResizeObserver==='function'?new ResizeObserver(update):null
    observer?.observe(node)
    window.addEventListener('resize',update)
    let active=true
    document.fonts?.ready.then(()=>{if(active)update()}).catch(()=>{})
    return()=>{active=false;observer?.disconnect();window.removeEventListener('resize',update)}
  },[value,lines])
  useEffect(()=>{if(!overflow)setExpanded(false)},[overflow])
  const clamp={display:'-webkit-box',WebkitBoxOrient:'vertical',WebkitLineClamp:lines,overflow:'hidden'}
  const paragraphClass='whitespace-pre-wrap break-words text-sm leading-6 [overflow-wrap:anywhere]'
  function collapse(fromText=false){
    // Preserve deliberate text selection and normal touch scrolling.
    if(fromText&&window.getSelection()?.toString())return
    setExpanded(false)
    requestAnimationFrame(()=>{
      const node=section.current
      if(!node)return
      if(fromText)toggle.current?.focus({preventScroll:true})
      node.scrollIntoView({block:'start',behavior:'instant'})
    })
  }
  return <section ref={section} className="relative scroll-mt-16 border-b border-[var(--shadow-border)] pb-4">
    <h3 className="mb-2 font-bold">{title}</h3>
    <div className="relative">
      <p ref={measure} aria-hidden="true" className={`${paragraphClass} invisible pointer-events-none absolute inset-x-0 top-0 select-none`} style={clamp}>{value}</p>
      <p id={contentId} ref={content} className={`${paragraphClass}${expanded?' cursor-pointer':''}`} style={expanded?undefined:clamp} onClick={expanded?()=>collapse(true):undefined}>{value}</p>
    </div>
    {overflow&&<button ref={toggle} type="button" aria-expanded={expanded} aria-controls={contentId} onClick={()=>expanded?collapse():setExpanded(true)} className="mt-2 inline-flex min-h-8 items-center gap-1 text-sm font-medium text-[#7945E7] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2">{expanded?less:more}{expanded?<ChevronUp size={16}/>:<ChevronDown size={16}/>}</button>}
  </section>
}
function CharacterBackButton({ label }) {
  const navigate = useNavigate()
  const location = useLocation()

  const back = () => {
    if (
      location.state?.fromCharacterEvent === true &&
      window.history.state?.idx > 0
    ) {
      navigate(-1)
    } else {
      navigate(CHARACTER_EVENT_PATH, { replace: true })
    }
  }

  return (
    <button
      type="button"
      className={backClass}
      onClick={back}
      aria-label={label}
    >
      <ChevronLeft size={26} strokeWidth={2.2}/>
    </button>
  )
}

export default function CharacterDetailPage() {
  const { id } = useParams()
  const sessionKey = useCharacterSessionKey()
  const { t } = useDisplayTranslation()
  const [title]=useProfileWords()
  // The public SEO page is /character-preview/:id, never this authenticated detail.
  useEffect(() => {
    const meta = document.createElement('meta')
    meta.name = 'robots'; meta.content = 'noindex, noimageindex, nosnippet'
    document.head.appendChild(meta)
    return () => meta.remove()
  }, [])
  return sessionKey ? <AuthenticatedCharacterDetail key={JSON.stringify([sessionKey,id])} id={id} /> : (
    <main className="mx-auto min-h-screen max-w-[760px] space-y-4 px-4 pb-8">
      <header className="-ml-3 flex min-h-14 items-center gap-2">
  <CharacterBackButton label={t('characterDiscovery.back')}/>
  <h1 className="font-bold">{title}</h1>
</header>
      <CharacterAccountNotice />
    </main>
  )
}
function AuthenticatedCharacterDetail({ id }) {
  const { t }=useDisplayTranslation(), text=key=>t(`characterDiscovery.${key}`)
  const [title,information,more,less]=useProfileWords()
  const [state,setState]=useState({id:null,character:null,error:null,loading:true}), [revision,setRevision]=useState(0), [photo,setPhoto]=useState(null)
  useEffect(()=>{
    const token=getAuthToken()
    const controller=new AbortController();setPhoto(null);setState({id,character:null,error:null,loading:true})
    fetchPublicCharacter(id,{token,signal:controller.signal}).then(character=>{
      if(controller.signal.aborted)return
      setState({id,character,error:null,loading:false})
      if (token) {
  recordCharacterView(id, {
    token,
    signal: controller.signal
  }).then(result => {
    if (
      controller.signal.aborted ||
      !Number.isSafeInteger(result.total_views) ||
      result.total_views < 0
    ) return

    setState(old =>
      old.id === id && old.character
        ? {
            ...old,
            character: {
              ...old.character,
              total_views: result.total_views
            }
          }
        : old
    )
  }).catch(() => {})
}
    }).catch(error=>{if(!controller.signal.aborted)setState({id,character:null,error,loading:false})})
    return()=>controller.abort()
  },[id,revision])
  useEffect(()=>{if(!photo)return;const close=e=>{if(e.key==='Escape')setPhoto(null)};window.addEventListener('keydown',close);return()=>window.removeEventListener('keydown',close)},[photo])
  const c=state.id===id?state.character:null, storyPath=relatedStoryPath(c?.related_story_id)
  const loading=state.id!==id||state.loading
  return <main className="min-h-screen w-full bg-[var(--shadow-bg-surface)] text-[var(--shadow-text-primary)]">
    <div className="mx-auto max-w-[760px] px-4 pb-8">
      <header className="-ml-3 flex min-h-14 items-center gap-2">
  <CharacterBackButton label={text('back')}/>
  <h1 className="font-bold">{title}</h1>
</header>
      {loading?<p className="py-10 text-center text-sm opacity-70">{text('loading')}</p>:[401,403].includes(state.error?.status)?<CharacterAccountNotice forbidden={state.error.status===403}/>:!c?<div role="alert" className="py-10 text-center text-sm">{text(state.error?.status===404?'notFound':'failed')}{state.error?.status!==404&&<button type="button" className="ml-2 underline" onClick={()=>setRevision(x=>x+1)}>{text('retry')}</button>}</div>:<div className="space-y-5">
        <section className="flex items-start gap-4 border-b border-[var(--shadow-border)] pb-5">
          <button type="button" className="w-28 shrink-0 overflow-hidden rounded-xl bg-[var(--shadow-bg-soft)] sm:w-40" onClick={()=>setPhoto({id,media:c.profile_media})}><PrivateCharacterImage className="aspect-[3/4] w-full object-contain" media={c.profile_media} alt={c.name}/></button>
          <div className="min-w-0 flex-1 space-y-2">
  <h2 className="break-words text-xl font-bold [overflow-wrap:anywhere]">
    {c.name}
  </h2>

  {hasText(c.story_title) && (
    <p className="break-words text-sm text-[var(--shadow-text-secondary)] [overflow-wrap:anywhere]">
      {c.story_title}
    </p>
  )}

  {hasText(c.author_name) && (
    <p className="break-words text-sm text-[var(--shadow-text-secondary)] [overflow-wrap:anywhere]">
      {c.author_name}
    </p>
  )}

  {hasText(c.role) && (
    <p className="break-words text-sm [overflow-wrap:anywhere]">
      {c.role}
    </p>
  )}

  <p className="text-xs opacity-70">
    <i
      className="fa-solid fa-eye mr-1"
      aria-hidden="true"
    />
    {c.total_views.toLocaleString()}
  </p>
</div>
        </section>
        {facts.some(key=>hasText(c[key]))&&<section className="border-b border-[var(--shadow-border)] pb-4"><h3 className="mb-3 font-bold">{information}</h3><dl className="grid grid-cols-2 gap-x-4 gap-y-3">{facts.filter(key=>hasText(c[key])).map(key=><div key={key} className="min-w-0"><dt className="text-xs text-[var(--shadow-text-secondary)]">{text(key)}</dt><dd className="mt-1 whitespace-pre-wrap break-words text-sm font-medium [overflow-wrap:anywhere]">{c[key]}</dd></div>)}</dl></section>}
        {sections.filter(([key])=>hasText(c[key])).map(([key,lines])=><ExpandableText key={key} title={text(key)} value={c[key]} lines={lines} more={more} less={less}/>)}
        <CharacterRelationshipMaps characterId={id} />
        {c.gallery_media.length>0&&<section><h3 className="mb-2 font-bold">{text('gallery')}</h3><div className="grid grid-cols-4 gap-2">{c.gallery_media.map((media,i)=><button key={media.url} type="button" onClick={()=>setPhoto({id,media})} className="min-w-0 overflow-hidden rounded-lg bg-[var(--shadow-bg-soft)]"><PrivateCharacterImage className="aspect-[3/4] w-full object-contain" media={media} loading="lazy" alt={`${c.name} ${i+1}`}/></button>)}</div></section>}
        {storyPath&&<section className="space-y-2"><Link to={storyPath} className="block rounded-xl bg-[#171923] px-4 py-3 text-center font-semibold text-white"><i className="fa-solid fa-book-open mr-2" aria-hidden="true"/>{text('readNow')}</Link><p className="text-center text-xs opacity-70">{text('readHint')}</p></section>}
      </div>}
      {photo?.id===id&&c&&<div role="dialog" aria-modal="true" aria-label={text('gallery')} className="fixed inset-0 z-[260] flex items-center justify-center bg-black/90 p-4"><button type="button" autoFocus className="absolute right-4 top-4 rounded-full bg-white/20 px-4 py-2 text-white" onClick={()=>setPhoto(null)}>{text('close')}</button><PrivateCharacterImage className="max-h-[85vh] max-w-full object-contain" media={photo.media} alt={c.name}/></div>}
    </div>
  </main>
}
