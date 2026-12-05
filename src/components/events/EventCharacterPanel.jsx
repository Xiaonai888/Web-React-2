import { useEffect, useState } from 'react'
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
    <div className="flex items-center justify-between gap-2"><h2 className="text-base font-bold">{text('top')}</h2><button type="button" disabled={loading} className="text-xs underline disabled:opacity-50" onClick={()=>setRevision(x=>x+1)}>{text('retry')}</button></div><p className="mt-1 text-xs text-[var(--shadow-text-secondary)]">{text('subtitle')}</p>
    {loading ? <p className="py-8 text-center text-sm opacity-70">{text('loading')}</p> : error ? <div className="py-8 text-center text-sm" role="alert">{text('failed')} <button type="button" className="underline" onClick={()=>setRevision(x=>x+1)}>{text('retry')}</button></div> : !items.length ? <p className="py-8 text-center text-sm opacity-70">{text('empty')}</p> : <div className="mt-3 flex snap-x gap-3 overflow-x-auto pb-3">
      {items.map((c,i)=><Link key={c.id} to={characterDetailPath(c.id)} className="w-[112px] shrink-0 snap-start sm:w-[140px]" aria-label={c.name}>
        <div className="relative aspect-[3/4] overflow-hidden rounded-lg bg-[var(--shadow-bg-soft)]"><PrivateCharacterImage className="h-full w-full object-cover" media={c.profile_media} alt={c.name} loading="lazy" decoding="async"/><span className={`absolute right-0 top-0 rounded-bl-lg px-2 py-1 text-xs font-bold text-white ${['bg-red-500','bg-orange-500','bg-yellow-600','bg-purple-600'][i]||'bg-gray-500'}`}>{i+1}</span></div>
        <p className="mt-1 truncate text-xs font-bold">{c.name}</p>{c.author_name&&<p className="truncate text-[10px] text-[var(--shadow-text-secondary)]">{c.author_name}</p>}
        <p className="mt-1 text-[10px] text-[var(--shadow-text-secondary)]" title={text('views')}><i className="fa-solid fa-eye mr-1" aria-hidden="true"/>{new Intl.NumberFormat(undefined,{notation:'compact',maximumFractionDigits:1}).format(c.views_7d)}</p>
      </Link>)}
    </div>}
  </section>
}
