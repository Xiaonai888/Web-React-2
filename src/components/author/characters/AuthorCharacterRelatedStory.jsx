import { useEffect, useState } from 'react'
import { getAuthToken } from '../../../config/api'
import { useDisplayTranslation } from '../../../utils/displayLanguage'
import { parseRelatedStoryLink } from '../../../utils/characterDiscoveryRules'
import { fetchCharacterStoryChoices } from '../../../services/characterDiscovery.service'

const field = 'w-full rounded-xl border border-[var(--shadow-border)] bg-[var(--shadow-bg-surface)] px-3 py-2 text-sm'
const button = 'rounded-xl border border-[var(--shadow-border)] px-3 py-2 text-sm font-semibold disabled:opacity-50'
// Controlled by the existing character form: undefined preserves; null clears; UUID sets.
export default function AuthorCharacterRelatedStory({
  value,
  onChange,
  disabled = false,
  children
}) {
  const { t } = useDisplayTranslation(), text = key=>t(`characterDiscovery.${key}`)
  const token = getAuthToken()
  const [open,setOpen] = useState(false), [search,setSearch] = useState(''), [query,setQuery] = useState(''), [page,setPage] = useState(1)
  const [items,setItems] = useState([]), [more,setMore] = useState(false), [busy,setBusy] = useState(false), [error,setError] = useState(''), [attempt,setAttempt] = useState(0)
  const [link,setLink] = useState(''), [linkError,setLinkError] = useState(false), [title,setTitle] = useState(null)
  useEffect(()=>{ setOpen(false); setItems([]); setTitle(null); setLink(''); setLinkError(false) },[token])
  useEffect(()=>{const timer=setTimeout(()=>{setPage(1);setQuery(search.trim())},250);return()=>clearTimeout(timer)},[search])
  useEffect(()=>{
    if(!open||!token||disabled)return undefined
    const controller=new AbortController();setBusy(true);setError('')
    fetchCharacterStoryChoices({search:query,page,token,signal:controller.signal}).then(data=>{
      if(controller.signal.aborted)return
      setItems(old=>page===1?data.items:[...new Map([...old,...data.items].map(x=>[x.story_id,x])).values()]);setMore(data.has_more)
    }).catch(err=>{if(!controller.signal.aborted)setError(err.message)}).finally(()=>{if(!controller.signal.aborted)setBusy(false)})
    return()=>controller.abort()
  },[open,token,disabled,query,page,attempt])
  function choose(id, name = '') {
  if (disabled) return

  onChange(id, name)

  setTitle(id ? { id, name } : null)
  setOpen(false)
  setLink('')
  setLinkError(false)
}
  function apply() { const id=parseRelatedStoryLink(link);if(!id){setLinkError(true);return}choose(id) }
  return <section className="space-y-2 rounded-xl border border-[var(--shadow-border)] p-3">
    <h2 className="font-semibold">
  {text('related')}
</h2>

<p className="text-xs text-[var(--shadow-text-secondary)]">
  {text('relatedHint')}
</p>

<div className="py-2">
  {children}
</div>
    {value && <div className="flex flex-wrap items-center justify-between gap-2"><span className="break-all text-sm">{text('selected')}: {title?.id===value&&title.name ? title.name : text('selected')}</span><button type="button" disabled={disabled} className={button} onClick={()=>choose(null)}>{text('clear')}</button></div>}
    <button type="button" disabled={disabled} className={`${button} w-full text-left`} onClick={()=>{setOpen(x=>!x);setPage(1);setAttempt(x=>x+1)}} aria-expanded={open}>{text(open?'close':'select')}</button>
    {open && <div className="space-y-2"><input className={field} value={search} maxLength={100} disabled={disabled} placeholder={text('search')} aria-label={text('search')} onChange={e=>{setSearch(e.target.value);setItems([]);setMore(false)}} onKeyDown={e=>{if(e.key==='Enter')e.preventDefault()}}/>
      <div className="max-h-56 overflow-y-auto divide-y divide-[var(--shadow-border)]">{items.map(item=><button key={item.story_id} type="button" disabled={disabled||busy||search.trim()!==query} className="block w-full p-2 text-left text-sm" onClick={()=>choose(item.story_id,item.title)}>{item.title||item.story_id}{value===item.story_id?' ✓':''}</button>)}</div>
      {busy?<p className="text-xs opacity-70">{text('loading')}</p>:error?<div role="alert" className="text-xs text-red-600">{error} <button type="button" className={button} disabled={disabled} onClick={()=>setAttempt(x=>x+1)}>{text('retry')}</button></div>:!items.length&&<p className="text-xs opacity-70">{text('noStories')}</p>}
      {more&&!busy&&<button type="button" disabled={disabled} className={button} onClick={()=>setPage(x=>x+1)}>{text('loadMore')}</button>}</div>}
    <div className="flex gap-2"><input className={`${field} min-w-0`} type="text" value={link} maxLength={2048} disabled={disabled} placeholder={text('paste')} aria-label={text('paste')} onChange={e=>{setLink(e.target.value);setLinkError(false)}} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();if(!disabled)apply()}}}/><button type="button" disabled={disabled||!link.trim()} className={button} onClick={apply}>{text('apply')}</button></div>
    {linkError&&<p role="alert" className="text-xs text-red-600">{text('invalidLink')}</p>}
  </section>
}
