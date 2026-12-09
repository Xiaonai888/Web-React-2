import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, Camera, X } from 'lucide-react'
import { CHARACTER_FIELDS, CHARACTER_POLICY, emptyCharacter } from '../../../utils/authorCharacterRules'
import { uploadCharacterImage } from '../../../utils/authorCharacterMedia'
import { saveAuthorCharacter } from '../../../services/authorCharacter.service'
import { getAuthToken } from '../../../config/api'
import AuthorCharacterRelatedStory from './AuthorCharacterRelatedStory'
import OwnerCharacterImage from './OwnerCharacterImage'
import ImageDropZone from '../../common/ImageDropZone'

const asset = (url, media = null) => ({ url: url || '', media, file: null })
const inputClass = 'w-full rounded-xl border border-[var(--shadow-border)] bg-[var(--shadow-bg-surface)] px-3 py-2.5 text-sm text-[var(--shadow-text-primary)]'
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
  onFiles={files => {
    if (files[0]) onChange(files[0])
  }}
  onRejectedFiles={files => {
    const invalid = files.find(file =>
      !['image/jpeg', 'image/png', 'image/webp']
        .includes(file.type)
    )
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
export default function AuthorCharacterForm({ character, onBack, onSaved, text }) {
  const [draft, setDraft] = useState(() => ({ ...emptyCharacter(), ...character }))
  const [profile, setProfile] = useState(() => asset(character?.profile_url, character?.profile_media))
  const [gallery, setGallery] = useState(() => (character?.gallery_urls || []).slice(0, CHARACTER_POLICY.galleryLimit).map((url, i) => asset(url, character?.gallery_media?.[i])))
  const [busy, setBusy] = useState(false), [error, setError] = useState(''), [dirty, setDirty] = useState(false)
  const token = useRef(getAuthToken()), requestId = useRef(null), task = useRef(null), locked = useRef(false)
  useEffect(() => () => task.current?.abort(), [])
  const change = (key, value) => { setDirty(true); setDraft(old => ({ ...old, [key]: value })) }
  const select = (file, setter) => {
    if (!['image/jpeg','image/png','image/webp'].includes(file.type) || file.size > 10 * 1024 * 1024) { setError('Choose a JPEG, PNG or WebP under 10 MB.'); return }
    setError(''); setDirty(true); setter({ file, url: '' })
  }
  const save = async e => {
    e.preventDefault()
    if (locked.current) return

    if (!draft.name.trim() || (!profile.file && !profile.url)) {
      setError(text('required'))
      return
    }

    locked.current = true
    setBusy(true)
    setError('')

    const controller = new AbortController()
    task.current = controller

    let uploading = true
    let photo = 'PROFILE'
    let stage = 'PREPARE_IMAGE'

    const stages = {
      'prepare-image': 'PREPARE_IMAGE',
      preparing: 'UPLOAD_INIT',
      'validate-destination': 'VALIDATE_URL',
      uploading: 'UPLOAD_PUT',
      finalizing: 'UPLOAD_FINALIZE',
      'verify-result': 'VERIFY_RESULT',
      complete: 'VERIFY_RESULT',
    }

    const options = {
      signal: controller.signal,
      token: token.current,
      onProgress: (_, step) => {
        if (Object.hasOwn(stages, step)) {
          stage = stages[step]
        }
      },
    }

    try {
      if (!requestId.current) {
        requestId.current = crypto.randomUUID()
      }

      const profileUpload = profile.file
        ? await uploadCharacterImage(
            profile.file,
            'profile',
            options
          )
        : null

      const profileUrl = profileUpload
        ? profileUpload.ref
        : profile.url

      if (profileUpload) {
        setProfile(asset(profileUrl, profileUpload.media))
      }

      const urls = []

      for (let i = 0; i < gallery.length; i++) {
        photo = `GALLERY_${i + 1}`
        stage = 'PREPARE_IMAGE'

        const item = gallery[i]

        const uploaded = item.file
          ? await uploadCharacterImage(
              item.file,
              'gallery',
              options
            )
          : null

        const url = uploaded ? uploaded.ref : item.url
        urls.push(url)

        if (uploaded) {
          setGallery(old =>
            old.map((value, index) =>
              index === i
                ? asset(url, uploaded.media)
                : value
            )
          )
        }
      }

      uploading = false
      photo = 'CHARACTER'
      stage = 'SAVE_CHARACTER'

      await saveAuthorCharacter(
        {
          ...draft,
          profile_url: profileUrl,
          gallery_urls: urls,
        },
        {
          ...options,
          id: character?.id,
          requestId: requestId.current,
        }
      )

      if (!controller.signal.aborted) onSaved()

    } catch (err) {
      if (!controller.signal.aborted) {
        const safeCode = value =>
          typeof value === 'string' &&
          /^[A-Z][A-Z0-9_]{1,63}$/.test(value)
            ? value
            : ''

        const backendStages = [
          'INIT_AUTHOR',
          'INIT_SIGN',
          'FINALIZE_STORAGE',
          'FINALIZE_VERIFY',
          'FINALIZE_AUTHOR',
          'FINALIZE_COPY',
          'FINALIZE_SIGN_READ',
          'FINALIZE_DATABASE',
        ]

        const backendStage = backendStages.includes(err?.stage)
          ? err.stage
          : ''

        const code =
          safeCode(err?.code) || `${stage}_FAILED`

        const status = Number(
          err?.status || err?.statusCode || 0
        )

        const http =
          status >= 100 && status <= 599
            ? `HTTP ${status}`
            : 'NO_HTTP_STATUS'

        const detail = [
          photo,
          stage,
          backendStage,
          code,
          http,
        ].filter(Boolean).join(' | ')

        console.error('[CharacterRegistration]', detail)

        setError(
          `${text(uploading ? 'uploadFailed' : 'failed')} [${detail}]`
        )
      }
    } finally {
      locked.current = false
      if (!controller.signal.aborted) {
        setBusy(false)
      }
    }
  }
  return <section className="mx-auto w-full max-w-[640px] px-4 pb-8 text-[var(--shadow-text-primary)]">
    <header className="flex min-h-14 items-center gap-3"><button type="button" disabled={busy} aria-label={text('back')} onClick={() => { if (!dirty || window.confirm(text('discard'))) onBack() }}><ArrowLeft size={22}/></button><h1 className="text-xl font-bold">{text(character ? 'edit' : 'add')}</h1></header>
    <form onSubmit={save} className="space-y-5">
      <div className="flex items-center gap-4"><Photo item={profile} label={text('profile')} profile disabled={busy} text={text} onChange={file => select(file, setProfile)} onRemove={() => {setProfile(asset(''));setDirty(true)}}/><div><p className="font-semibold">{text('profile')} <span className="text-red-500">*</span></p><p className="text-xs opacity-70">JPEG · PNG · WebP</p></div></div>
      <div><h2 className="font-semibold">{text('gallery')} ({gallery.length}/4)</h2><p className="mb-2 text-xs opacity-70">{text('galleryHint')}</p><div className="grid grid-cols-4 gap-2">{Array.from({length:4},(_,i) => <Photo key={i} item={gallery[i]} label={`${text('gallery')} ${i+1}`} text={text} disabled={busy} onChange={file => select(file, item => setGallery(old => i < old.length ? old.map((v,j)=>j===i?item:v) : [...old,item]))} onRemove={() => {setGallery(old=>old.filter((_,j)=>j!==i));setDirty(true)}} />)}</div></div>
      {Object.entries(CHARACTER_FIELDS).map(([key,max]) => <label key={key} className="block space-y-1"><span className="text-sm font-semibold">{text(key)}{key === 'name' && <span className="text-red-500"> *</span>}</span>{max>=300 ? <textarea className={inputClass} rows={key==='biography'?5:3} maxLength={max} value={draft[key] || ''} disabled={busy} onChange={e=>change(key,e.target.value)}/> : <input className={inputClass} required={key==='name'} maxLength={max} value={draft[key] || ''} disabled={busy} onChange={e=>change(key,e.target.value)}/>} {key==='private_notes' && <span className="block text-xs opacity-70">{text('privateHint')}</span>}</label>)}
            <AuthorCharacterRelatedStory
        value={draft.related_story_id}
        onChange={value => change('related_story_id', value)}
        disabled={busy}
      />

      <fieldset disabled={busy}>
      <legend className="mb-2 font-semibold">{text('visibility')}</legend><div className="grid grid-cols-2 gap-2">{['private','public'].map(v=><label key={v} className="flex items-center gap-2 rounded-xl border border-[var(--shadow-border)] p-3"><input type="radio" name="visibility" value={v} checked={draft.visibility===v} onChange={()=>change('visibility',v)}/>{text(v)}</label>)}</div></fieldset>
      {error && <p role="alert" className="rounded-xl border border-red-300 p-3 text-sm text-red-600">{error}</p>}
      <button type="submit" disabled={busy} className="w-full rounded-xl bg-[#171923] p-3 font-semibold text-white disabled:opacity-50">{text(busy?'saving':'save')}</button>
    </form>
  </section>
}
