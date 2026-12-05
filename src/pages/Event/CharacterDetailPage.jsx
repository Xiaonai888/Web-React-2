import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useDisplayTranslation } from '../../utils/displayLanguage'
import { getAuthToken } from '../../config/api'
import { CHARACTER_EVENT_PATH, relatedStoryPath } from '../../utils/characterDiscoveryRules'
import { fetchPublicCharacter, recordCharacterView } from '../../services/characterDiscovery.service'
import PrivateCharacterImage from '../../components/events/PrivateCharacterImage'
import { CharacterAccountNotice, useCharacterSessionKey } from '../../components/events/CharacterAccountGate'

const fields=['nickname','gender','age','role','birthday','height','occupation','personality','relationships']
export default function CharacterDetailPage() {
  const { id } = useParams()
  const sessionKey = useCharacterSessionKey()
  const { t } = useDisplayTranslation()
  // The public SEO page is /character-preview/:id, never this authenticated detail.
  useEffect(() => {
    const meta = document.createElement('meta')
    meta.name = 'robots'; meta.content = 'noindex, noimageindex, nosnippet'
    document.head.appendChild(meta)
    return () => meta.remove()
  }, [])
  return sessionKey ? <AuthenticatedCharacterDetail key={JSON.stringify([sessionKey,id])} id={id} /> : (
    <main className="mx-auto min-h-screen max-w-[760px] space-y-4 px-4 pb-8">
      <header className="flex min-h-14 items-center gap-3"><Link to={CHARACTER_EVENT_PATH} aria-label={t('characterDiscovery.back')}><i className="fa-solid fa-chevron-left" aria-hidden="true"/></Link><h1 className="font-bold">{t('characterDiscovery.detail')}</h1></header>
      <CharacterAccountNotice />
    </main>
  )
}
function AuthenticatedCharacterDetail({ id }) {
  const { t }=useDisplayTranslation(), text=key=>t(`characterDiscovery.${key}`)
  const [state,setState]=useState({id:null,character:null,error:null,loading:true}), [revision,setRevision]=useState(0), [photo,setPhoto]=useState(null)
  useEffect(()=>{
    const token=getAuthToken()
    const controller=new AbortController();setPhoto(null);setState({id,character:null,error:null,loading:true})
    fetchPublicCharacter(id,{token,signal:controller.signal}).then(character=>{
      if(controller.signal.aborted)return
      setState({id,character,error:null,loading:false})
      if(token) recordCharacterView(id,{token,signal:controller.signal}).then(result=>{
        if(!controller.signal.aborted&&result.counted===true)setState(old=>old.id===id&&old.character?{...old,character:{...old.character,views_7d:(Number(old.character.views_7d)||0)+1}}:old)
      }).catch(()=>{})
    }).catch(error=>{if(!controller.signal.aborted)setState({id,character:null,error,loading:false})})
    return()=>controller.abort()
  },[id,revision])
  useEffect(()=>{if(!photo)return;const close=e=>{if(e.key==='Escape')setPhoto(null)};window.addEventListener('keydown',close);return()=>window.removeEventListener('keydown',close)},[photo])
  const c=state.id===id?state.character:null, storyPath=relatedStoryPath(c?.related_story_id)
  const loading=state.id!==id||state.loading
  return <main className="mx-auto min-h-screen max-w-[760px] px-4 pb-8 text-[var(--shadow-text-primary)]">
    <header className="flex min-h-14 items-center gap-3"><Link to={CHARACTER_EVENT_PATH} aria-label={text('back')}><i className="fa-solid fa-chevron-left" aria-hidden="true"/></Link><h1 className="font-bold">{text('detail')}</h1><button type="button" disabled={loading} className="ml-auto text-xs underline disabled:opacity-50" onClick={()=>setRevision(x=>x+1)}>{text('retry')}</button></header>
    {loading?<p className="py-10 text-center text-sm opacity-70">{text('loading')}</p>:[401,403].includes(state.error?.status)?<CharacterAccountNotice forbidden={state.error.status===403}/>:!c?<div role="alert" className="py-10 text-center text-sm">{text(state.error?.status===404?'notFound':'failed')}{state.error?.status!==404&&<button type="button" className="ml-2 underline" onClick={()=>setRevision(x=>x+1)}>{text('retry')}</button>}</div>:<div className="space-y-5">
      <section className="flex items-start gap-4"><button type="button" className="w-28 shrink-0 overflow-hidden rounded-xl bg-[var(--shadow-bg-soft)] sm:w-40" onClick={()=>setPhoto({id,media:c.profile_media})}><PrivateCharacterImage className="aspect-square w-full object-contain" media={c.profile_media} alt={c.name}/></button><div className="min-w-0 flex-1 space-y-2"><h2 className="break-words text-xl font-bold">{c.name}</h2>{c.author_name&&<p className="break-words text-sm text-[var(--shadow-text-secondary)]">{c.author_name}</p>}<p className="text-xs opacity-70"><i className="fa-solid fa-eye mr-1" aria-hidden="true"/>{Number(c.views_7d||0).toLocaleString()} · {text('views')}</p>{['nickname','age','role'].filter(key=>typeof c[key]==='string'&&c[key].trim()).map(key=><p key={key} className="break-words text-sm"><strong>{text(key)}: </strong>{c[key]}</p>)}</div></section>
      {typeof c.biography==='string'&&c.biography.trim()&&<section><h3 className="mb-2 font-bold">{text('biography')}</h3><p className="whitespace-pre-wrap break-words text-sm">{c.biography}</p></section>}
      <dl className="space-y-2">{fields.filter(key=>!['nickname','age','role'].includes(key)&&typeof c[key]==='string'&&c[key].trim()).map(key=><div key={key}><dt className="text-sm font-semibold">{text(key)}</dt><dd className="whitespace-pre-wrap break-words text-sm">{c[key]}</dd></div>)}</dl>
      {c.gallery_media.length>0&&<section><h3 className="mb-2 font-bold">{text('gallery')}</h3><div className="grid grid-cols-2 gap-2 sm:grid-cols-4">{c.gallery_media.map((media,i)=><button key={media.url} type="button" onClick={()=>setPhoto({id,media})} className="overflow-hidden rounded-xl bg-[var(--shadow-bg-soft)]"><PrivateCharacterImage className="aspect-[3/4] w-full object-contain" media={media} loading="lazy" alt={`${c.name} ${i+1}`}/></button>)}</div></section>}
      {storyPath&&<section className="space-y-2"><Link to={storyPath} className="block rounded-xl bg-[#171923] px-4 py-3 text-center font-semibold text-white"><i className="fa-solid fa-book-open mr-2" aria-hidden="true"/>{text('readNow')}</Link><p className="text-center text-xs opacity-70">{text('readHint')}</p></section>}
    </div>}
    {photo?.id===id&&c&&<div role="dialog" aria-modal="true" aria-label={text('gallery')} className="fixed inset-0 z-[260] flex items-center justify-center bg-black/90 p-4"><button type="button" autoFocus className="absolute right-4 top-4 rounded-full bg-white/20 px-4 py-2 text-white" onClick={()=>setPhoto(null)}>{text('close')}</button><PrivateCharacterImage className="max-h-[85vh] max-w-full object-contain" media={photo.media} alt={c.name}/></div>}
  </main>
}
