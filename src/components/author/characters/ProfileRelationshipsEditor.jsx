import { useEffect, useId, useRef, useState } from 'react'
import { ArrowLeftRight, Check, ChevronLeft, ChevronRight, Pencil, Plus, Search, Trash2, UserRound, X } from 'lucide-react'
import { fetchAuthorCharacters } from '../../../services/authorCharacter.service'
import { isActiveReaderSession } from '../../../utils/readerActiveAccount'
import { PROFILE_RELATIONSHIP_LIMITS as LIMIT, profileRelationshipId, upsertProfileRelationship, removeProfileRelationship } from '../../../utils/authorCharacterProfileRelationships.mjs'
import RelationshipLabelPicker from './relationships/RelationshipLabelPicker'
import OwnerCharacterImage from './OwnerCharacterImage'

const copy = {
  en: {
    heading:'Relationships', add:'Add Relationship', edit:'Edit Relationship', empty:'No relationships yet.', delete:'Delete relationship', confirmDelete:'Delete this relationship? The character itself will not be deleted.',
    back:'Back', select:'Select Character', manual:'Enter Name', search:'Search your characters', name:'Character Name', namePlaceholder:'Enter character name', noResults:'No other characters found.',
    loading:'Loading characters…', retry:'Retry', prev:'Previous', next:'Next', type:'Relationship Type', typeHelp:'How does this person relate to the current character?', desc:'Description (Optional)', descPlaceholder:'Describe their relationship…',
    reverse:'Create reverse relationship', reverseHelp:'Also show the current character in the selected character’s relationships. Choose the reverse type explicitly.', reverseType:'Reverse Relationship Type',
    apply:'Save Relationship', cancel:'Cancel', discard:'Discard changes to this relationship?', selected:'Selected character', change:'Change', legacy:'Existing relationship notes', legacyHelp:'These notes were saved before the new relationship editor. They are preserved separately.',
    limit:'Relationship limit reached.', invalid:'Please check the character name, relationship type, and description.', duplicate:'This relationship already exists.', self:'A character cannot be linked to itself.',
    required:'Choose a character or enter a name and relationship type.', session:'Account changed. Please reopen this editor.', saveNotice:'Changes are saved when you save the character.', customHint:'Choose a suggested type, or type your own. Use My Relationships to reuse custom types.',
  },
  km: {
    heading:'ទំនាក់ទំនង', add:'បន្ថែមទំនាក់ទំនង', edit:'កែទំនាក់ទំនង', empty:'មិនទាន់មានទំនាក់ទំនង។', delete:'លុបទំនាក់ទំនង', confirmDelete:'លុបទំនាក់ទំនងនេះ? តួអង្គដើមមិនត្រូវបានលុបទេ។',
    back:'ត្រឡប់', select:'ជ្រើសតួអង្គ', manual:'បញ្ចូលឈ្មោះ', search:'ស្វែងរកតួអង្គរបស់អ្នក', name:'ឈ្មោះតួអង្គ', namePlaceholder:'បញ្ចូលឈ្មោះតួអង្គ', noResults:'រកមិនឃើញតួអង្គដទៃ។',
    loading:'កំពុងផ្ទុកតួអង្គ…', retry:'សាកម្តងទៀត', prev:'មុន', next:'បន្ទាប់', type:'ប្រភេទទំនាក់ទំនង', typeHelp:'តើតួអង្គនេះមានទំនាក់ទំនងអ្វីជាមួយតួអង្គដែលកំពុងកែ?', desc:'ការពិពណ៌នា (មិនបង្ខំ)', descPlaceholder:'ពិពណ៌នាទំនាក់ទំនងរបស់ពួកគេ…',
    reverse:'បង្កើតទំនាក់ទំនងបញ្ច្រាស', reverseHelp:'បង្ហាញតួអង្គបច្ចុប្បន្ននៅក្នុងទំនាក់ទំនងរបស់តួអង្គដែលបានជ្រើសផងដែរ។ សូមរើសប្រភេទបញ្ច្រាសដោយខ្លួនឯង។', reverseType:'ប្រភេទទំនាក់ទំនងបញ្ច្រាស',
    apply:'រក្សាទុកទំនាក់ទំនង', cancel:'បោះបង់', discard:'បោះបង់ការកែប្រែទំនាក់ទំនងនេះ?', selected:'តួអង្គដែលបានជ្រើស', change:'ប្តូរ', legacy:'កំណត់ត្រាទំនាក់ទំនងចាស់', legacyHelp:'រក្សាកំណត់ត្រាចាស់នេះដាច់ដោយឡែក ដើម្បីមិនឱ្យបាត់ព័ត៌មាន។',
    limit:'ដល់ចំនួនទំនាក់ទំនងអតិបរមា។', invalid:'សូមពិនិត្យឈ្មោះ ប្រភេទទំនាក់ទំនង និងការពិពណ៌នា។', duplicate:'ទំនាក់ទំនងនេះមានរួចហើយ។', self:'តួអង្គមិនអាចភ្ជាប់ទៅខ្លួនឯងបានទេ។',
    required:'សូមជ្រើសតួអង្គ ឬបញ្ចូលឈ្មោះ និងប្រភេទទំនាក់ទំនង។', session:'គណនីបានផ្លាស់ប្តូរ។ សូមបើកទំព័រនេះឡើងវិញ។', saveNotice:'ការកែប្រែត្រូវបានរក្សាទុកនៅពេលរក្សាទុកតួអង្គ។', customHint:'ជ្រើសប្រភេទដែលមានស្រាប់ ឬសរសេរដោយខ្លួនឯង។ ប្រើ My Relationships ដើម្បីប្រើប្រភេទថ្មីម្តងទៀត។',
  },
}

const inputClass = 'w-full rounded-xl border border-[var(--shadow-border)] bg-[var(--shadow-bg-surface)] px-3 py-2.5 text-sm leading-relaxed text-[var(--shadow-text-primary)]'
const outlineClass = 'inline-flex items-center justify-center gap-2 rounded-xl border border-[var(--shadow-border)] px-3 py-2.5 text-sm font-semibold disabled:opacity-40'
const actionClass = 'inline-flex items-center justify-center gap-2 rounded-xl bg-[#171923] px-4 py-3 text-sm font-semibold text-white disabled:opacity-40'
const iconButton = 'inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[var(--shadow-text-secondary)] hover:bg-black/5 disabled:opacity-40'
const trimTo = (s,n) => Array.from(String(s ?? '')).slice(0,n).join('')
const getCopy = km => copy[km ? 'km' : 'en']

function Avatar({character}) {
  return <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[var(--shadow-bg-soft)] text-[var(--shadow-text-secondary)]">
    {character?.profile_url ? <OwnerCharacterImage imageRef={character.profile_url} media={character.profile_media} kind="profile" alt="" className="h-full w-full object-cover"/> : <UserRound size={22} strokeWidth={1.5} aria-hidden="true"/>}
  </div>
}

function errorText(error, t) {
  if (['PROFILE_RELATIONSHIP_DUPLICATE','PROFILE_RELATIONSHIP_DUPLICATE_ID'].includes(error?.code)) return t.duplicate
  if (error?.code === 'PROFILE_RELATIONSHIP_SELF_TARGET') return t.self
  if (error?.code === 'PROFILE_RELATIONSHIP_LIMIT') return t.limit
  return t.invalid
}

// Lightweight list in Add/Edit Character. The old notes stay in the existing
// relationships string and remain editable through the parent's existing field.
export function ProfileRelationshipsList({ rows, sourceId, km, disabled, onEdit, onChange, hint }) {
  const t = getCopy(km)
  const [page,setPage] = useState(1)
  const pageSize = 20
  const pages = Math.max(1, Math.ceil(rows.length / pageSize))
  const currentPage = Math.min(page, pages)
  const visibleRows = rows.slice((currentPage-1)*pageSize,currentPage*pageSize)
  const [error,setError] = useState('')
  function remove(id) {
    if (disabled || !window.confirm(t.confirmDelete)) return
    try { onChange(removeProfileRelationship(rows,id,{sourceId})); setError('') }
    catch (err) { setError(errorText(err,t)) }
  }
  return <section className="space-y-3">
    <div className="flex items-center justify-between gap-2">
      <div className="flex min-w-0 items-center gap-0.5">
        <h2 className="text-sm font-semibold">{t.heading}</h2>{hint}
      </div>
      <span className="shrink-0 text-xs tabular-nums text-[var(--shadow-text-secondary)]">{rows.length.toLocaleString()}</span>
    </div>
    {rows.length ? <div className="divide-y divide-[var(--shadow-border)] overflow-hidden rounded-2xl border border-[var(--shadow-border)] bg-[var(--shadow-bg-surface)]">
      {visibleRows.map(row=><div key={row.id} className="flex min-w-0 items-start gap-3 p-3">
        <Avatar/>
        <button type="button" className="min-w-0 flex-1 self-center text-left" disabled={disabled} onClick={()=>onEdit(row)}>
          <span className="block break-words text-sm font-semibold leading-relaxed">{row.target_name}</span>
          <span className="block break-words text-xs leading-relaxed text-[var(--shadow-text-secondary)]">{row.relationship_type}</span>
          {row.description && <span className="mt-1 line-clamp-2 block whitespace-pre-wrap break-words text-xs leading-relaxed text-[var(--shadow-text-secondary)]">{row.description}</span>}
        </button>
        {row.reverse_type && <ArrowLeftRight className="mt-2 shrink-0 text-[var(--shadow-text-secondary)]" size={16} aria-hidden="true"/>}
        <button type="button" className={iconButton} aria-label={t.edit+' '+row.target_name} disabled={disabled} onClick={()=>onEdit(row)}><Pencil size={17}/></button>
        <button type="button" className={iconButton} aria-label={t.delete+' '+row.target_name} disabled={disabled} onClick={()=>remove(row.id)}><Trash2 size={17}/></button>
      </div>)}
    </div> : <p className="rounded-xl border border-dashed border-[var(--shadow-border)] p-4 text-center text-sm text-[var(--shadow-text-secondary)]">{t.empty}</p>}
    {pages>1 && <div className="flex items-center justify-between gap-2 text-xs">
      <button type="button" disabled={disabled||currentPage===1} onClick={()=>setPage(currentPage-1)} className={outlineClass}>{t.prev}</button>
      <span>{currentPage} / {pages}</span>
      <button type="button" disabled={disabled||currentPage===pages} onClick={()=>setPage(currentPage+1)} className={outlineClass}>{t.next}</button>
    </div>}
    <button type="button" className={outlineClass+' w-full'} disabled={disabled||rows.length>=LIMIT.count} onClick={()=>onEdit(null)}><Plus size={18}/>{t.add}</button>
    {rows.length>=LIMIT.count && <p className="text-xs text-[var(--shadow-text-secondary)]">{t.limit}</p>}
    {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
  </section>
}

export default function ProfileRelationshipsEditor({ rows, entry, sourceId, sourceName, km, token, onApply, onBack }) {
  const t = getCopy(km)
  const [mode,setMode] = useState(entry && !entry.target_character_id ? 'manual' : 'existing')
  const [selected,setSelected] = useState(entry?.target_character_id ? {id:entry.target_character_id,name:entry.target_name} : null)
  const [name,setName] = useState(!entry?.target_character_id ? entry?.target_name || '' : '')
  const [type,setType] = useState(entry?.relationship_type || '')
  const [description,setDescription] = useState(entry?.description || '')
  const [reverse,setReverse] = useState(Boolean(entry?.reverse_type))
  const [reverseType,setReverseType] = useState(entry?.reverse_type || '')
  const [query,setQuery] = useState('')
  const [page,setPage] = useState(1)
  const [retry,setRetry] = useState(0)
  const [results,setResults] = useState({items:[],hasMore:false,loading:true,error:'',key:''})
  const [error,setError] = useState('')
  const [dirty,setDirty] = useState(false)
  const lock = useRef(false)
  const nameId = useId(), descId = useId()
  const searchTerm = query.trim()
  const selecting = mode === 'existing' && !selected
  const searchKey = JSON.stringify([searchTerm,page,retry])
  const currentResults = results.key === searchKey ? results : {items:[],hasMore:false,loading:true,error:''}

  useEffect(()=>{
    if (!selecting) return undefined
    const controller = new AbortController()
    setResults({items:[],hasMore:false,loading:true,error:'',key:searchKey})
    const timer = window.setTimeout(()=>{
      fetchAuthorCharacters({search:searchTerm,page,signal:controller.signal,token}).then(result=>{
        if(controller.signal.aborted || !isActiveReaderSession(token)) return
        const items = result.items.filter(item=>profileRelationshipId(item?.id) && String(item.id).toLowerCase()!==String(sourceId||'').toLowerCase() && typeof item.name==='string' && item.name.trim())
        setResults({items:[...new Map(items.map(item=>[item.id,item])).values()],hasMore:result.has_more===true,loading:false,error:'',key:searchKey})
      }).catch(err=>{
        if(!controller.signal.aborted) setResults({items:[],hasMore:false,loading:false,error:err?.message || t.invalid,key:searchKey})
      })
    },250)
    return ()=>{window.clearTimeout(timer);controller.abort()}
  },[selecting,searchTerm,page,searchKey,token,sourceId,t.invalid])

  function mark() {setDirty(true);setError('')}
  function switchMode(next) {
    if(next===mode)return
    mark();setMode(next);setSelected(null);setName('');setQuery('');setPage(1);setReverse(false);setReverseType('')
  }
  function pick(character) {
    mark();setSelected(character);setReverse(false);setReverseType('')
  }
  function back() {
    if(dirty&&!window.confirm(t.discard))return
    onBack()
  }
  function save(event) {
    event.preventDefault()
    if(lock.current)return
    if(!isActiveReaderSession(token)){setError(t.session);return}
    if((mode==='existing'&&!selected)||(mode==='manual'&&!name.trim())||!type.trim()||(reverse&&!reverseType.trim())){setError(t.required);return}
    lock.current=true
    try {
      const row = {
        id: entry?.id || globalThis.crypto.randomUUID(),
        target_character_id: mode==='existing' ? selected.id : null,
        target_name: mode==='existing' ? selected.name : name,
        relationship_type: type,
        description,
        reverse_type: mode==='existing'&&reverse ? reverseType : null,
      }
      onApply(upsertProfileRelationship(rows,row,{sourceId}))
    } catch(err) {setError(errorText(err,t))}
    finally {lock.current=false}
  }
  const valid = Boolean((mode==='existing' ? selected : name.trim()) && type.trim() && (!reverse || reverseType.trim()))
  return <section className="mx-auto w-full max-w-[640px] px-4 pb-8 text-[var(--shadow-text-primary)]">
    <header className="-ml-3 mb-3 flex min-h-14 items-center gap-2">
      <button type="button" aria-label={t.back} className={iconButton+' h-10 w-10'} onClick={back}><ChevronLeft size={26}/></button>
      <h1 className="text-xl font-bold">{entry?t.edit:t.add}</h1>
    </header>
    <form onSubmit={save} className="space-y-5">
      <div className="grid grid-cols-2 gap-2 rounded-xl bg-[var(--shadow-bg-soft)] p-1">
        {[['existing',t.select],['manual',t.manual]].map(([value,label])=><button key={value} type="button" aria-pressed={mode===value} onClick={()=>switchMode(value)} className={'rounded-lg px-2 py-2.5 text-xs font-semibold transition '+(mode===value?'bg-[var(--shadow-bg-surface)] shadow-sm text-[var(--shadow-text-primary)]':'text-[var(--shadow-text-secondary)]')}>{label}</button>)}
      </div>
      {mode==='manual' ? <div className="space-y-1.5"><label htmlFor={nameId} className="text-sm font-semibold">{t.name}</label><input id={nameId} value={name} onChange={e=>{mark();setName(trimTo(e.target.value,LIMIT.name))}} placeholder={t.namePlaceholder} autoComplete="off" className={inputClass}/></div>
        : selected ? <div className="flex items-center gap-3 rounded-xl border border-[var(--shadow-border)] p-3">
          <Avatar character={selected}/><div className="min-w-0 flex-1"><p className="break-words text-sm font-semibold">{selected.name}</p><p className="text-xs text-[var(--shadow-text-secondary)]">{t.selected}</p></div>
          <button type="button" className={outlineClass} onClick={()=>{mark();setSelected(null);setReverse(false);setReverseType('');setQuery('');setPage(1)}}>{t.change}</button>
        </div> : <div className="space-y-3">
          <div className="relative"><Search size={17} className="pointer-events-none absolute left-3 top-3.5 text-[var(--shadow-text-secondary)]"/><input className={inputClass+' pl-9 pr-10'} aria-label={t.search} placeholder={t.search} value={query} onChange={e=>{setQuery(trimTo(e.target.value,100));setPage(1)}}/>{query&&<button type="button" aria-label={km?'សម្អាតការស្វែងរក':'Clear search'} className="absolute right-2 top-2 rounded-full p-1.5" onClick={()=>{setQuery('');setPage(1)}}><X size={16}/></button>}</div>
          {currentResults.loading ? <p role="status" className="py-4 text-center text-sm text-[var(--shadow-text-secondary)]">{t.loading}</p> : currentResults.error ? <div role="alert" className="space-y-2 rounded-xl border border-red-200 p-3"><p className="break-words text-sm text-red-600">{currentResults.error}</p><button type="button" className={outlineClass} onClick={()=>setRetry(n=>n+1)}>{t.retry}</button></div> :
            <div className="divide-y divide-[var(--shadow-border)] rounded-xl border border-[var(--shadow-border)]">
              {currentResults.items.length ? currentResults.items.map(character=><button key={character.id} type="button" className="flex w-full items-center gap-3 p-3 text-left hover:bg-[var(--shadow-bg-soft)]" onClick={()=>pick(character)}><Avatar character={character}/><span className="min-w-0 flex-1 break-words text-sm font-semibold">{character.name}</span><ChevronRight size={18} aria-hidden="true"/></button>) : <p className="p-4 text-sm text-[var(--shadow-text-secondary)]">{t.noResults}</p>}
            </div>}
          {(page>1||currentResults.hasMore)&&<div className="flex items-center justify-between gap-2"><button type="button" disabled={page===1||currentResults.loading} onClick={()=>setPage(n=>n-1)} className={outlineClass}>{t.prev}</button><span className="text-xs">{page}</span><button type="button" disabled={!currentResults.hasMore||currentResults.loading} onClick={()=>setPage(n=>n+1)} className={outlineClass}>{t.next}</button></div>}
        </div>}
      <div className="space-y-2">
        <h2 className="text-sm font-semibold">{t.type}</h2>
        <p className="text-xs leading-relaxed text-[var(--shadow-text-secondary)]">{t.typeHelp}{sourceName ? ' ('+sourceName+')' : ''}</p>
        <RelationshipLabelPicker ariaLabel={t.type} token={token} value={type} onChange={v=>{mark();setType(v)}}/>
        <p className="text-xs leading-relaxed text-[var(--shadow-text-secondary)]">{t.customHint}</p>
      </div>
      <div className="space-y-1.5">
        <label htmlFor={descId} className="text-sm font-semibold">{t.desc}</label>
        <textarea id={descId} rows={4} value={description} onChange={e=>{mark();setDescription(trimTo(e.target.value,LIMIT.description))}} placeholder={t.descPlaceholder} className={inputClass}/>
        {Array.from(description).length>=LIMIT.description*0.9&&<p className="text-right text-xs text-[var(--shadow-text-secondary)]">{Array.from(description).length} / {LIMIT.description}</p>}
      </div>
      {mode==='existing'&&selected&&<div className="space-y-3 rounded-2xl border border-[var(--shadow-border)] p-3">
        <label className="flex items-start gap-2 text-sm font-semibold"><input type="checkbox" checked={reverse} onChange={e=>{mark();setReverse(e.target.checked);if(!e.target.checked)setReverseType('')}} className="mt-0.5 h-4 w-4 shrink-0 accent-[#F6B800]"/>{t.reverse}</label>
        <p className="text-xs leading-relaxed text-[var(--shadow-text-secondary)]">{t.reverseHelp}</p>
        {reverse&&<div className="space-y-1.5"><h3 className="text-sm font-semibold">{t.reverseType}</h3><RelationshipLabelPicker ariaLabel={t.reverseType} token={token} value={reverseType} onChange={v=>{mark();setReverseType(v)}}/></div>}
      </div>}
      {error&&<p role="alert" className="rounded-xl border border-red-200 p-3 text-sm text-red-600">{error}</p>}
      <button type="submit" disabled={!valid} className={actionClass+' w-full'}><Check size={18}/>{t.apply}</button>
      <p className="text-center text-xs leading-relaxed text-[var(--shadow-text-secondary)]">{t.saveNotice}</p>
    </form>
  </section>
}
