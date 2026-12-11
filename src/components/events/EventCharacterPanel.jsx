import { useEffect, useState } from 'react'
import { UsersRound, RefreshCw } from 'lucide-react'
import { Link } from 'react-router-dom'
import PrivateCharacterImage from './PrivateCharacterImage'
import { useDisplayTranslation } from '../../utils/displayLanguage'
import { characterDetailPath } from '../../utils/characterDiscoveryRules'
import { fetchTopCharacters } from '../../services/characterDiscovery.service'
import { CharacterAccountNotice, useCharacterSessionKey } from './CharacterAccountGate'

export default function EventCharacterPanel() {
  const sessionKey = useCharacterSessionKey()
  return sessionKey ? <AuthenticatedCharacterPanel key={sessionKey} /> : <div className="px-4 py-5"><CharacterAccountNotice /></div>
}
function AuthenticatedCharacterPanel() {
  const { t } = useDisplayTranslation(), text=key=>t(`characterDiscovery.${key}`)
  const [items,setItems]=useState([]), [loading,setLoading]=useState(true), [error,setError]=useState(null), [revision,setRevision]=useState(0)
  useEffect(()=>{
    const controller=new AbortController();setLoading(true);setError(null);setItems([])
    fetchTopCharacters({signal:controller.signal}).then(data=>{if(!controller.signal.aborted)setItems(data)}).catch(err=>{if(!controller.signal.aborted)setError(err)}).finally(()=>{if(!controller.signal.aborted)setLoading(false)})
    return()=>controller.abort()
  },[revision])
  if ([401,403].includes(error?.status)) return <div className="px-4 py-5"><CharacterAccountNotice forbidden={error.status===403} /></div>
  return <section className="px-4 py-5 text-[var(--shadow-text-primary)]" aria-busy={loading}>
    <div className="flex items-center justify-between gap-2">
  <h2 className="text-base font-bold">
    {text('top')}
  </h2>

  {error && !loading && (
    <button
      type="button"
      aria-label={text('retry')}
      onClick={() => setRevision(x => x + 1)}
      className="flex h-8 w-8 items-center justify-center rounded-full opacity-60"
    >
      <RefreshCw size={16} strokeWidth={1.8}/>
    </button>
  )}
</div>
    <p className="mt-1 text-xs text-[var(--shadow-text-secondary)]">{text('subtitle')}</p>
    {loading ? (
  <div className="mt-4 flex gap-3 overflow-hidden">
    {[0, 1, 2].map(i => (
      <div
        key={i}
        className="w-[112px] shrink-0 animate-pulse"
      >
        <div className="aspect-[3/4] rounded-xl bg-black/[0.05]"/>
        <div className="mt-2 h-3 w-3/4 rounded bg-black/[0.05]"/>
        <div className="mt-2 h-2 w-1/2 rounded bg-black/[0.05]"/>
      </div>
    ))}
  </div>
) : error || !items.length ? (
  <div
    role={error ? 'status' : undefined}
    className="flex flex-col items-center justify-center gap-3 px-6 py-10 text-center"
  >
    <div className="flex h-14 w-14 items-center justify-center rounded-full bg-black/[0.04]">
      <UsersRound
        size={27}
        strokeWidth={1.5}
        className="opacity-40"
      />
    </div>

    <p className="text-sm text-[var(--shadow-text-secondary)]">
      {error ? text('failed') : text('empty')}
    </p>
  </div>
) : (
  <div className="mt-3 flex snap-x gap-3 overflow-x-auto pb-3">
      {items.map((c,i)=>
    <Link
  key={c.id}
  to={characterDetailPath(c.id)}
  state={{ fromCharacterEvent: true }}
  className="w-[112px] shrink-0 snap-start sm:w-[140px]"
  aria-label={c.name}
>
        <div className="relative aspect-[3/4] overflow-hidden rounded-lg bg-[var(--shadow-bg-soft)]"><PrivateCharacterImage className="h-full w-full object-cover" media={c.profile_media} alt={c.name} loading="lazy" decoding="async"/><span className={`absolute right-0 top-0 rounded-bl-lg px-2 py-1 text-xs font-bold text-white ${['bg-red-500','bg-orange-500','bg-yellow-600','bg-purple-600'][i]||'bg-gray-500'}`}>{i+1}</span></div>
        <p className="mt-1 truncate text-xs font-bold">
  {c.name}
</p>

{c.story_title?.trim() && (
  <p
    className="truncate text-[10px] text-[var(--shadow-text-secondary)]"
    title={c.story_title}
  >
    {c.story_title}
  </p>
)}

{c.author_name && (
  <p className="truncate text-[10px] text-[var(--shadow-text-secondary)]">
    {c.author_name}
  </p>
)}

<p className="mt-1 text-[10px] text-[var(--shadow-text-secondary)]">
  <i className="fa-solid fa-eye mr-1" aria-hidden="true"/>

  {new Intl.NumberFormat(undefined, {
    notation: 'compact',
    maximumFractionDigits: 1
  }).format(c.total_views)}
</p>
      </Link>)}
        </div>
  )}
  </section>
}
