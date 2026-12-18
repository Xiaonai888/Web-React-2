import { useEffect, useId, useRef, useState } from 'react'
import { ChevronLeft, Camera, X } from 'lucide-react'
import { CHARACTER_FIELDS, CHARACTER_POLICY, emptyCharacter } from '../../../utils/authorCharacterRules'
import { profileConsentEligibility, profileConsentChecked, profileConsentDecision, restoredConsentFields } from '../../../utils/authorCharacterSeoConsent.mjs'
import { prepareCharacterImage } from '../../../utils/authorCharacterMedia'
import { createCharacterSaveJob, enqueueCharacterJob, runCharacterSaveJob, readCharacterDraft, writeCharacterDraft, discardCharacterDraft } from '../../../utils/authorCharacterSaveQueue'
import { getDisplayLanguageId } from '../../../utils/displayLanguage'
import { isActiveReaderSession } from '../../../utils/readerActiveAccount' 
import { getAuthToken } from '../../../config/api'
import AuthorCharacterRelatedStory from './AuthorCharacterRelatedStory'
import OwnerCharacterImage from './OwnerCharacterImage'
import ImageDropZone from '../../common/ImageDropZone'
import CharacterHint, { hasCharacterHint } from './CharacterHint'
import ProfileRelationshipsEditor, { ProfileRelationshipsList } from './ProfileRelationshipsEditor'
import { normalizeProfileRelationships } from '../../../utils/authorCharacterProfileRelationships.mjs'

const asset = (url, media = null) => ({ url: url || '', media, file: null })
const inputClass = 'w-full rounded-xl border border-[var(--shadow-border)] bg-[var(--shadow-bg-surface)] px-3 py-2.5 text-sm text-[var(--shadow-text-primary)]'
// Count Unicode code points, consistently with backend Array.from and SQL char_length.
const longFields = new Set(['personality', 'biography', 'relationships', 'private_notes'])
const countCharacters = value => Array.from(value).length
const limitCharacters = (value, max) => Array.from(value).slice(0, max).join('')
function CharacterTextField({ field, max, value, disabled, text, onChange, hintProps }) {
  const inputId = useId()
  const [focused, setFocused] = useState(false)
  const composing = useRef(false)
  const long = longFields.has(field)
  const count = countCharacters(value)
  const showCounter = long && (focused || count >= max * 0.9)
  const counterColor = count >= max ? 'text-red-600' : count >= max * 0.9 ? 'text-amber-700' : 'text-[var(--shadow-text-secondary)]'
  const props = {
    id: inputId,
    className: inputClass,
    value,
    disabled,
    onFocus: () => setFocused(true),
    onBlur: e => { setFocused(false); composing.current = false; if (countCharacters(e.target.value) > max) onChange(limitCharacters(e.target.value, max)) },
    onCompositionStart: () => { composing.current = true },
    onCompositionEnd: e => { composing.current = false; onChange(limitCharacters(e.currentTarget.value, max)) },
    onChange: e => onChange(composing.current || e.nativeEvent.isComposing ? e.target.value : limitCharacters(e.target.value, max)),
  }
  return <div className="space-y-1">
    <div className="flex items-center justify-between gap-2 text-sm font-semibold">
      <div className="flex min-w-0 items-center gap-0.5">
        <label htmlFor={inputId} className="min-w-0 break-words">{text(field)}{field === 'name' && <span className="text-red-500"> *</span>}</label>
        {hintProps && hasCharacterHint(field) && <CharacterHint field={field} label={text(field)} {...hintProps}/>}
      </div>
      {showCounter && <span className={`shrink-0 text-xs font-normal tabular-nums ${counterColor}`}>{count.toLocaleString()} / {max.toLocaleString()}</span>}
    </div>
    {long ? <textarea {...props} rows={field === 'biography' ? 5 : 3}/> : <input {...props} required={field === 'name'}/>}
    {field === 'private_notes' && <span className="block text-xs opacity-70">{text('privateHint')}</span>}
  </div>
}

function Photo({ item, label, onChange, onRemove, disabled, profile, text }) {
  const [preview, setPreview] = useState('')
  useEffect(() => {
    if (!item?.file) { setPreview(''); return undefined }
    const url = URL.createObjectURL(item.file); setPreview(url)
    return () => URL.revokeObjectURL(url)
  }, [item?.file, item?.url])
  return <ImageDropZone
    className="relative min-w-0 rounded-xl"
    disabled={disabled}
    multiple={false}
    maxFiles={1}
    accept="image/jpeg,image/png,image/webp"
    onFiles={files => { if (files[0]) onChange(files[0]) }}
    onRejectedFiles={files => {
      const invalid = files.find(file => !['image/jpeg', 'image/png', 'image/webp'].includes(file.type))
      if (invalid) onChange(invalid)
    }}
  >
    <label className={`relative flex cursor-pointer flex-col items-center justify-center overflow-hidden rounded-xl border border-dashed border-[var(--shadow-border)] bg-[var(--shadow-bg-soft)] ${profile ? 'aspect-square w-28' : 'aspect-[3/4] w-full'}`}>
      {item?.file ? <img src={preview || undefined} alt={label} className={`h-full w-full ${profile ? 'object-cover' : 'object-contain'}`} /> : item?.url ? <OwnerCharacterImage imageRef={item.url} media={item.media} kind={profile ? 'profile' : 'gallery'} alt={label} className={`h-full w-full ${profile ? 'object-cover' : 'object-contain'}`} /> : <><Camera size={20} /><span className="mt-1 px-1 text-center text-[10px]">{text('upload')}</span></>}
      <input type="file" accept="image/jpeg,image/png,image/webp" disabled={disabled} aria-label={label} className="sr-only" onChange={e => { const file = e.target.files?.[0]; e.target.value = ''; if (file) onChange(file) }} />
    </label>
    {(item?.file || item?.url) && <button type="button" disabled={disabled} onClick={onRemove} aria-label={text('remove')} className="absolute right-1 top-1 rounded-full bg-black/70 p-1 text-white"><X size={15}/></button>}
  </ImageDropZone>
}
// Keep V2 behind an explicit server capability until the structured payload is
// supported end-to-end. Old deployments continue using the existing textarea.
export default function AuthorCharacterForm({ character, onBack, onSaved, onQueued, text, profileRelationshipsEnabled = false }) {
  const [activeHint, setActiveHint] = useState(null)
  const [relationshipEditor, setRelationshipEditor] = useState(null)
  const [legacyNotesOpened, setLegacyNotesOpened] = useState(Boolean(character?.relationships))
  const relationshipScroll = useRef(0)
  const [draft, setDraft] = useState(() => ({ ...emptyCharacter(), ...character, ...(profileRelationshipsEnabled && !character?.id ? { profile_relationships: [] } : {}) }))
  const [profile, setProfile] = useState(() => asset(character?.profile_url, character?.profile_media))
  const [gallery, setGallery] = useState(() => (character?.gallery_urls || []).slice(0, CHARACTER_POLICY.galleryLimit).map((url, i) => asset(url, character?.gallery_media?.[i])))
  const [busy,setBusy]=useState(false), [error,setError]=useState(''), [dirty,setDirty]=useState(false)
  const [ready,setReady]=useState(false), [backup,setBackup]=useState(''), [memoryRetry,setMemoryRetry]=useState(false)
  const token=useRef(getAuthToken()).current, target=character?.id || null
  const locked=useRef(false), mounted=useRef(false), task=useRef(null), prepare=useRef(null), prepareChain=useRef(Promise.resolve()), writeChain=useRef(Promise.resolve()), memoryJob=useRef(null)
  const km=['km','kh'].includes(String(getDisplayLanguageId()).toLowerCase().split(/[-_]/)[0])
  const hintProps = {km, activeHint, setActiveHint}
  const words=km ? { draft:'បានរក្សាព្រាងក្នុងឧបករណ៍', noBackup:'មិនអាចរក្សាព្រាងក្នុងឧបករណ៍បានទេ។ កុំបិទទំព័រមុនពេលរក្សាទុកជោគជ័យ។', leave:'ចាកចេញ និងរក្សាព្រាងនៅក្នុងឧបករណ៍?', discard:'លុបព្រាង', pending:'ការរក្សាទុកនេះកំពុងដំណើរការរួចហើយ។', retry:'រក្សាទុកម្តងទៀត' } : { draft:'Draft saved on this device', noBackup:'Local backup is unavailable. Keep this page open until saving finishes.', leave:'Leave and keep your local draft?', discard:'Discard draft', pending:'This character already has a pending save.', retry:'Retry save' }
  const alive=()=>mounted.current && isActiveReaderSession(token)
  useEffect(()=>{
    let closed=false
    mounted.current=true
    prepare.current=new AbortController()
    readCharacterDraft(token,target).then(saved=>{
      if(closed || !isActiveReaderSession(token) || !saved)return
      const image=i=>({ url:i.url || '', file:i.file || null, prepared:!!i.prepared, media:null })
      setDraft(current => ({
  ...saved.fields,
  ...restoredConsentFields(saved.fields, character),
  ...(saved.fields.profile_relationships === undefined && Array.isArray(current.profile_relationships) ? {profile_relationships:current.profile_relationships} : {}),
  story_title: saved.fields.story_title ?? current.story_title ?? ''
}))
setProfile(image(saved.images[0]))
setGallery(saved.images.slice(1).map(image))
setDirty(true)
setBackup('saved')
    }).catch(()=>{if(!closed && isActiveReaderSession(token))setBackup('unavailable')}).finally(()=>{if(!closed && isActiveReaderSession(token))setReady(true)})
    return()=>{closed=true;mounted.current=false;prepare.current?.abort();task.current?.abort()}
  },[token,target])
  const persist=()=>{
    const next=writeChain.current.catch(()=>{}).then(()=>writeCharacterDraft(token,target,draft,profile,gallery))
    writeChain.current=next
    return next
  }
  useEffect(()=>{
    if(!ready || !dirty || busy || memoryRetry || locked.current)return
    // Serialize backups so an older edit cannot overwrite a newer one.
    const timer=setTimeout(()=>{if(!locked.current)persist().then(()=>{if(alive())setBackup('saved')}).catch(()=>{if(alive())setBackup('unavailable')})},300)
    return()=>clearTimeout(timer)
  },[ready,dirty,busy,memoryRetry,draft,profile,gallery])
  const change=(key,value)=>{
    setDirty(true)
    setDraft(old=>({
      ...old,[key]:value,
      ...(key==='visibility' && value==='private'?{seo_profile_consent:false,seo_profile_expected_updated_at:undefined}:{}),
      ...(key==='profile_relationships'?{
        profile_relationships_changed:true,
        profile_relationships_expected_updated_at:old.profile_relationships_changed
          ? old.profile_relationships_expected_updated_at
          : character?.updated_at,
      }:{}),
    }))
  }
  const select=(file,kind,index=0)=>{
    if(!['image/jpeg','image/png','image/webp'].includes(file.type) || !file.size || file.size>10*1024*1024){setError(text('uploadFailed'));return}
    setError('');setDirty(true)
    const item={file,url:'',prepared:false}
    if(kind==='profile'){setProfile(item);setDraft(old=>({...old,seo_profile_consent:false,seo_profile_expected_updated_at:undefined}))}
    else setGallery(old=>index<old.length?old.map((v,j)=>j===index?item:v):[...old,item])
    if(!prepare.current || prepare.current.signal.aborted)prepare.current=new AbortController()
    const signal=prepare.current.signal
    // Prepare on device while the author fills out the form. Save never waits for this queue.
    prepareChain.current=prepareChain.current.catch(()=>{}).then(async()=>{
      if(signal.aborted || !alive() || locked.current)return
      const optimized=await prepareCharacterImage(file,kind,signal)
      if(signal.aborted || !alive() || locked.current)return
      const replace=v=>v.file===file?{...v,file:optimized,prepared:true}:v
      if(kind==='profile')setProfile(replace);else setGallery(old=>old.map(replace))
    }).catch(()=>{ /* original file is preserved for the existing optimizer at save time */ })
  }
  const leave=async(discard=false)=>{
    if(locked.current)return
    if(memoryRetry){if(!window.confirm(words.noBackup+' '+text('discard')))return;onBack();return}
    if(!dirty){onBack();return}
    if(backup==='unavailable' && !discard){if(window.confirm(words.noBackup+' '+text('discard')))onBack();return}
    if(!window.confirm(discard?text('discard'):words.leave))return
    locked.current=true;setBusy(true);prepare.current?.abort()
    try{
      await writeChain.current.catch(()=>{})
      if(discard)await discardCharacterDraft(token,target)
      else await persist()
      if(alive())onBack()
    }catch{if(alive()){setBackup('unavailable');setError(text('failed'))}}
    finally{locked.current=false;if(alive())setBusy(false)}
  }
  const save=async e=>{
    e.preventDefault()
    if(locked.current || !ready)return
    if(!memoryJob.current && (!draft.name.trim() || (!profile.file && !profile.url))){setError(text('required'));return}
    if(!memoryJob.current){
      if(profileRelationshipsEnabled && draft.profile_relationships_changed === true) {
        try{normalizeProfileRelationships(draft.profile_relationships,{sourceId:target})}
        catch(err){setError(err?.code || text('failed'));return}
      }
      const invalid=Object.entries(CHARACTER_FIELDS).find(([key,max])=>countCharacters(String(draft[key] || ''))>max)
      if(invalid){setError(`${text(invalid[0])}: ${invalid[1].toLocaleString()} max`);return}
    }
    locked.current=true;setBusy(true);setError('');prepare.current?.abort()
    const controller=new AbortController();task.current=controller
    try{
      const job=memoryJob.current || createCharacterSaveJob(token,target,draft,profile,gallery)
      // Wait only for the local write already in flight, not for compression or upload.
      if(!memoryJob.current){
        await writeChain.current.catch(()=>{})
        try{
          await enqueueCharacterJob(token,job)
          if(alive() && !controller.signal.aborted)onQueued ? onQueued() : onBack()
          return
        }catch(err){
          if(err?.code==='CHARACTER_SAVE_ALREADY_PENDING'){if(alive())setError(words.pending);return}
          if(!alive() || controller.signal.aborted || err?.status===401)throw err
          // A blocked/full IndexedDB must not prevent a normal foreground save.
          // Keep the same job in memory; do not announce background save or close early.
          memoryJob.current=job;setMemoryRetry(true);setBackup('unavailable')
        }
      }
      await runCharacterSaveJob(job,token,controller.signal)
      memoryJob.current=null
      await discardCharacterDraft(token,target).catch(()=>{})
      if(alive() && !controller.signal.aborted)onSaved()
    }catch{if(alive() && !controller.signal.aborted)setError(text('failed'))}
    finally{locked.current=false;if(alive() && !controller.signal.aborted)setBusy(false)}
  }
  const formDisabled=busy || !ready || memoryRetry
  const seoChecked=profileConsentChecked(draft,profile,character)
  const seoEligibility=profileConsentEligibility(draft,profile,character)
  const seoCanEnable=seoEligibility.canEnable
  const seoSupported=!character?.id || typeof character.seo_profile_enabled==='boolean'
  const seoReasons = [
    ...(!ready ? ['FORM_LOADING'] : []),
    ...(busy ? ['FORM_SAVING'] : []),
    ...(memoryRetry ? ['FORM_RETRY_PENDING'] : []),
    ...(!seoChecked ? seoEligibility.reasons : []),
    ...(!seoSupported && seoChecked ? ['CHARACTER_SEO_METADATA_MISSING'] : []),
  ]
  const seoMessages = km ? {
    PUBLIC_VISIBILITY_REQUIRED: 'ត្រូវជ្រើស Public ជាមុន។',
    PROFILE_PHOTO_MISSING: 'សូមជ្រើសរូប Profile ជាមុន (មិនមែន Gallery)។',
    PROFILE_REFERENCE_UNSUPPORTED: 'រូប Profile ចាស់នេះមិនគាំទ្រការផ្សព្វផ្សាយ។ សូមជ្រើសរូប Profile ថ្មី។',
    CHARACTER_SEO_METADATA_MISSING: 'ទិន្នន័យ SEO របស់តួអង្គមិនទាន់មាន។ សូមបិទ និងបើកតួអង្គម្តងទៀត។',
    CHARACTER_TIMESTAMP_INVALID: 'ទិន្នន័យកំណែតួអង្គមិនត្រឹមត្រូវ។ សូមបិទ និងបើកតួអង្គម្តងទៀត។',
    FORM_LOADING: 'កំពុងផ្ទុកព្រាង។ សូមរង់ចាំ។',
    FORM_SAVING: 'កំពុងរក្សាទុក។ សូមរង់ចាំ។',
    FORM_RETRY_PENDING: 'សូមបញ្ចប់ការរក្សាទុកដែលនៅសល់ជាមុន។',
  } : {
    PUBLIC_VISIBILITY_REQUIRED: 'Select Public first.',
    PROFILE_PHOTO_MISSING: 'Select a Profile Photo first (not a gallery image).',
    PROFILE_REFERENCE_UNSUPPORTED: 'This existing profile photo does not support discovery. Please replace the profile photo.',
    CHARACTER_SEO_METADATA_MISSING: 'The character’s SEO data is unavailable. Close and reopen this character.',
    CHARACTER_TIMESTAMP_INVALID: 'The character version is missing or invalid. Close and reopen this character.',
    FORM_LOADING: 'Loading the draft. Please wait.',
    FORM_SAVING: 'Saving the character. Please wait.',
    FORM_RETRY_PENDING: 'Complete the pending save first.',
  }
  // The relationship editor is a separate full-screen form view. The parent
  // remains mounted, so character fields, selected images and draft are retained.
  const relationshipV2Ready = profileRelationshipsEnabled && Array.isArray(draft.profile_relationships)
  const openRelationshipEditor = entry => {
    if(formDisabled || !relationshipV2Ready)return
    relationshipScroll.current = window.scrollY
    setActiveHint(null)
    setRelationshipEditor({entry})
    window.requestAnimationFrame(()=>window.scrollTo(0,0))
  }
  const closeRelationshipEditor = () => {
    setRelationshipEditor(null)
    window.requestAnimationFrame(()=>window.scrollTo(0,relationshipScroll.current))
  }
  const legacyRelationshipsText = km ? 'កំណត់ត្រាទំនាក់ទំនងចាស់' : 'Existing relationship notes'
  if(relationshipEditor && relationshipV2Ready) return <ProfileRelationshipsEditor
    rows={draft.profile_relationships} entry={relationshipEditor.entry}
    sourceId={target} sourceName={draft.name} km={km} token={token}
    onBack={closeRelationshipEditor}
    onApply={rows=>{change('profile_relationships',rows);closeRelationshipEditor()}}
  />
  return <section className="mx-auto w-full max-w-[640px] px-4 pb-8 text-[var(--shadow-text-primary)]">
    <header className="-ml-3 flex min-h-14 items-center gap-2">
  <button
    type="button"
    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[#21183D] transition hover:bg-[#F6F3FA] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#7945E7] disabled:opacity-50"
    disabled={busy}
    aria-label={text('back')}
    onClick={() => void leave()}
  >
    <ChevronLeft size={26} strokeWidth={2.2}/>
  </button>

  <h1 className="text-xl font-bold">
    {text(character ? 'edit' : 'add')}
  </h1>
</header>
    <form onSubmit={save} className="space-y-5">
      <div className="flex items-center gap-4"><Photo item={profile} label={text('profile')} profile disabled={formDisabled} text={text} onChange={file => select(file, 'profile')} onRemove={() => {setProfile(asset(''));setDraft(old=>({...old,seo_profile_consent:false,seo_profile_expected_updated_at:undefined}));setDirty(true)}}/><div><div className="flex items-center gap-0.5"><p className="font-semibold">{text('profile')} <span className="text-red-500">*</span></p><CharacterHint field="profile" label={text('profile')} {...hintProps}/></div><p className="text-xs opacity-70">JPEG · PNG · WebP</p></div></div>
      <div><div className="flex items-center gap-0.5"><h2 className="font-semibold">{text('gallery')} ({gallery.length}/4)</h2><CharacterHint field="gallery" label={text('gallery')} {...hintProps}/></div><p className="mb-2 text-xs opacity-70">{text('galleryHint')}</p><div className="grid grid-cols-4 gap-2">{Array.from({length:4},(_,i) => <Photo key={i} item={gallery[i]} label={`${text('gallery')} ${i+1}`} text={text} disabled={formDisabled} onChange={file => select(file, 'gallery', i)} onRemove={() => {setGallery(old=>old.filter((_,j)=>j!==i));setDirty(true)}} />)}</div></div>
      {Object.entries(CHARACTER_FIELDS)
  .filter(([key]) => key !== 'story_title')
  .map(([key, max]) => key === 'relationships' && relationshipV2Ready ? (
    <div key={key} className="space-y-3">
      <ProfileRelationshipsList rows={draft.profile_relationships} sourceId={target} km={km} disabled={formDisabled} onEdit={openRelationshipEditor} onChange={rows=>change('profile_relationships',rows)}
        hint={<CharacterHint field="relationships" label={text('relationships')} {...hintProps}/>}/>
      {(legacyNotesOpened || String(draft.relationships || '').length > 0) && <div className="rounded-xl border border-[var(--shadow-border)] p-3">
        <CharacterTextField field={key} max={max} value={draft[key] || ''} disabled={formDisabled}
          text={field=>field===key?legacyRelationshipsText:text(field)} onChange={value=>change(key,value)}/>
        <p className="mt-1 text-xs leading-relaxed text-[var(--shadow-text-secondary)]">{km?'កំណត់ត្រាចាស់ត្រូវបានរក្សាទុកដាច់ដោយឡែក។':'Your original relationship notes are preserved separately.'}</p>
      </div>}
    </div>
  ) : (
    <CharacterTextField
      key={key}
      field={key}
      max={max}
      value={draft[key] || ''}
      disabled={formDisabled}
      text={text}
      hintProps={hintProps}
      onChange={value => change(key, value)}
    />
  ))}

<AuthorCharacterRelatedStory
  value={draft.related_story_id}
  disabled={formDisabled}
  onChange={(value, selectedTitle) => {
    setDirty(true)

    setDraft(old => ({
      ...old,
      related_story_id: value,
      story_title:
        !String(old.story_title || '').trim() &&
        value &&
        typeof selectedTitle === 'string'
          ? limitCharacters(selectedTitle.trim(), 200)
          : old.story_title || ''
    }))
  }}
>
  <CharacterTextField
    field="story_title"
    max={CHARACTER_FIELDS.story_title}
    value={draft.story_title || ''}
    disabled={formDisabled}
    text={text}
    hintProps={hintProps}
    onChange={value => change('story_title', value)}
  />
</AuthorCharacterRelatedStory>
      <fieldset disabled={formDisabled}>
      <legend className="mb-2 font-semibold"><span className="flex items-center gap-0.5">{text('visibility')}<CharacterHint field="visibility" label={text('visibility')} {...hintProps}/></span></legend><div className="grid grid-cols-2 gap-2">{['private','public'].map(v=><label key={v} className="flex items-center gap-2 rounded-xl border border-[var(--shadow-border)] p-3"><input
  type="radio"
  name="visibility"
  value={v}
  checked={draft.visibility === v}
  onChange={() => change('visibility', v)}
  className="h-3 w-3 shrink-0 cursor-pointer appearance-none rounded-full border border-gray-400 bg-transparent shadow-none checked:border-[#171923] checked:bg-[#F6B800] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
 />{text(v)}</label>)}</div></fieldset>
      {draft.visibility==='public' && <div className="rounded-xl border border-[var(--shadow-border)] p-3 space-y-2">
        <label className="flex items-start gap-3 text-sm">
          <input type="checkbox" className="mt-1 h-4 w-4 shrink-0 accent-[#F6B800]" checked={seoSupported && seoChecked} disabled={formDisabled || !seoSupported || (!seoChecked && !seoCanEnable)} onChange={e=>{const decision=profileConsentDecision(e.target.checked,draft,profile,character);if(Object.keys(decision).length){setDraft(old=>({...old,...decision}));setDirty(true)}}}/>
          <span>{km?'អនុញ្ញាតឱ្យផ្សព្វផ្សាយរូប Profile នៅ Google':'Allow profile photo in Google discovery'}</span>
        </label>
        <p className="text-xs text-[var(--shadow-text-secondary)]">{km?'រូបនេះអាចមើល និងចម្លងដោយមនុស្សទូទៅ។ រូប Gallery និងព័ត៌មានលម្អិតនៅតែការពារ។ ការផ្សាយ និងដកចេញអាចចំណាយពេល។':'This photo may be viewed or copied publicly. Gallery and full details stay protected. Publishing and removal may take time.'}</p>
        {seoReasons.length > 0 ? <div role="status" className="space-y-2 rounded-lg bg-[var(--shadow-bg-soft)] p-3 text-xs leading-relaxed text-[var(--shadow-text-secondary)]">
          {seoReasons.map(code => <div key={code}>
            <p className="break-words">{seoMessages[code]}</p>
            <code className="mt-0.5 block break-all text-[10px] opacity-70">{code}</code>
          </div>)}
        </div> : !seoChecked && <p className="text-xs leading-relaxed text-[var(--shadow-text-secondary)]">{km?'អាចជ្រើសរើសនៅទីនេះ មុនពេល Save Character។':'You can select this before saving the character.'}</p>}
      </div>}
      {backup === 'saved' && dirty && !memoryRetry && <div className="flex items-center justify-between gap-2 text-xs text-[var(--shadow-text-secondary)]"><span>{words.draft}</span><button type="button" disabled={busy} className="underline" onClick={()=>void leave(true)}>{words.discard}</button></div>}
      {backup === 'unavailable' && <p role="status" className="text-xs text-amber-700">{words.noBackup}</p>}
      {error && <p role="alert" className="rounded-xl border border-red-300 p-3 text-sm text-red-600">{error}</p>}
      <button type="submit" disabled={busy || !ready} className="w-full rounded-xl bg-[#171923] p-3 font-semibold text-white disabled:opacity-50">{busy?text('saving'):memoryRetry?words.retry:text('save')}</button>
    </form>
  </section>
}
