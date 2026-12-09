import { useEffect, useRef, useState } from 'react'
import { ChevronLeft, Camera, X } from 'lucide-react'
import { CHARACTER_FIELDS, CHARACTER_POLICY, emptyCharacter } from '../../../utils/authorCharacterRules'
import { uploadCharacterImage } from '../../../utils/authorCharacterMedia'
import { saveAuthorCharacter } from '../../../services/authorCharacter.service'
import { getAuthToken } from '../../../config/api'
import AuthorCharacterRelatedStory from './AuthorCharacterRelatedStory'
import OwnerCharacterImage from './OwnerCharacterImage'
import ImageDropZone from '../../common/ImageDropZone'

const asset = (url, media = null) => ({ url: url || '', media, file: null })
const inputClass = 'w-full rounded-xl border border-[var(--shadow-border)] bg-[var(--shadow-bg-surface)] px-3 py-2.5 text-sm text-[var(--shadow-text-primary)]'
const steps = [
  ['PREPARE_IMAGE', 'Web · Compress WebP'],
  ['UPLOAD_INIT', 'Render · Upload INIT'],
  ['VALIDATE_URL', 'Web · Validate signed URL'],
  ['UPLOAD_PUT', 'Cloudflare · Direct PUT'],
  ['UPLOAD_FINALIZE', 'Render · Finalize response'],
  ['VERIFY_RESULT', 'Web · Verify private image grant'],
]
const progressStages = {
  'prepare-image': 'PREPARE_IMAGE',
  preparing: 'UPLOAD_INIT',
  'validate-destination': 'VALIDATE_URL',
  uploading: 'UPLOAD_PUT',
  finalizing: 'UPLOAD_FINALIZE',
  'verify-result': 'VERIFY_RESULT',
}
const backendStages = new Set(['INIT_AUTHOR','INIT_SIGN','FINALIZE_STORAGE','FINALIZE_VERIFY','FINALIZE_AUTHOR','FINALIZE_COPY','FINALIZE_SIGN_READ','FINALIZE_DATABASE'])
const safeCode = value => typeof value === 'string' && /^[A-Z][A-Z0-9_]{1,63}$/.test(value) ? value : ''
const statusText = { pending: 'PENDING', running: 'RUNNING', pass: 'PASS', fail: 'FAIL', skip: 'REUSED' }
const statusColor = { pending: 'opacity-60', running: 'text-amber-600', pass: 'text-emerald-600', fail: 'text-red-600', skip: 'opacity-60' }
const statusMark = { pending: '○', running: '…', pass: '✓', fail: '✕', skip: '–' }
const makeRow = (photo, stage, label, status = 'pending') => ({ photo, stage, label, status })
function initialTrace(profile, gallery) {
  const photos = [['PROFILE', profile], ...gallery.map((item, i) => [`GALLERY_${i + 1}`, item])]
  return [makeRow('CHARACTER', 'SETUP', 'Web · Prepare save request'), ...photos.flatMap(([photo, item]) => item.file ? steps.map(([stage, label]) => makeRow(photo, stage, label)) : [makeRow(photo, 'REUSE_IMAGE', 'Existing image reference', 'skip')]), makeRow('CHARACTER', 'SAVE_CHARACTER', 'Render / Supabase · Save character')]
}
function Diagnostics({ rows, detail }) {
  const [copyStatus, setCopyStatus] = useState('')
  useEffect(() => { setCopyStatus('') }, [rows, detail])
  if (!rows.length) return null
  const report = ['Character Upload Diagnostics v2', ...rows.map(r => `${r.photo} | ${r.stage} | ${statusText[r.status]}${r.status === 'running' && Number.isFinite(r.percent) ? ` ${r.percent}%` : ''}`), ...(detail ? [detail] : [])].join('\n')
  const copy = async () => {
    try { await navigator.clipboard.writeText(report); setCopyStatus('Copied') }
    catch { setCopyStatus('Copy unavailable — select the report below') }
  }
  return <section aria-label="Upload diagnostics" className="space-y-2 rounded-xl border border-[var(--shadow-border)] p-3 text-xs">
    <div className="flex items-center justify-between gap-2"><strong className="text-sm">Upload Diagnostics v2</strong><button type="button" className="underline" onClick={copy}>Copy report</button></div>
    {rows.map(r => <div key={`${r.photo}:${r.stage}`} className="flex items-start justify-between gap-2 border-b border-[var(--shadow-border)] py-1 last:border-0">
      <span className="min-w-0 break-words"><span className="font-semibold">{r.photo}</span> · {r.label}<span className="block opacity-60">{r.stage}</span></span>
      <span className={`shrink-0 font-semibold ${statusColor[r.status]}`}>{statusMark[r.status]} {statusText[r.status]}{r.status === 'running' && Number.isFinite(r.percent) ? ` ${r.percent}%` : ''}</span>
    </div>)}
    {detail && <p className="break-all font-mono text-red-600" role="alert">{detail}</p>}
    <p className="opacity-70">Finalize response is confirmed by the client; internal backend stages are identified when returned by the API. REUSED means no new upload was attempted.</p>
    {copyStatus && <p role="status">{copyStatus}</p>}
    {copyStatus.startsWith('Copy unavailable') && <textarea readOnly value={report} className="w-full rounded border p-2 font-mono" rows={6} />}
  </section>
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
export default function AuthorCharacterForm({ character, onBack, onSaved, text }) {
  const [draft, setDraft] = useState(() => ({ ...emptyCharacter(), ...character }))
  const [profile, setProfile] = useState(() => asset(character?.profile_url, character?.profile_media))
  const [gallery, setGallery] = useState(() => (character?.gallery_urls || []).slice(0, CHARACTER_POLICY.galleryLimit).map((url, i) => asset(url, character?.gallery_media?.[i])))
  const [busy, setBusy] = useState(false), [error, setError] = useState(''), [dirty, setDirty] = useState(false)
  const [trace, setTrace] = useState([]), [detail, setDetail] = useState('')
  const token = useRef(getAuthToken()), requestId = useRef(null), task = useRef(null), locked = useRef(false)
  useEffect(() => () => task.current?.abort(), [])
  const change = (key, value) => { setDirty(true); setDraft(old => ({ ...old, [key]: value })) }
  const select = (file, setter) => {
    if (!['image/jpeg','image/png','image/webp'].includes(file.type) || !file.size || file.size > 10 * 1024 * 1024) { setError('Choose a JPEG, PNG or WebP under 10 MB.'); return }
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
    setDetail('')
    const controller = new AbortController()
    task.current = controller
    let rows = initialTrace(profile, gallery)
    let photo = 'CHARACTER', stage = 'SETUP', uploading = true
    const emit = () => { if (!controller.signal.aborted) setTrace([...rows]) }
    const mark = (target, phase, status, percent) => {
      if (controller.signal.aborted) return
      rows = rows.map(r => r.photo === target && r.stage === phase ? { ...r, status, percent } : r)
      emit()
      if (status === 'pass' || status === 'fail') console.info('[CharacterUpload:v2]', target, phase, statusText[status])
    }
    emit()
    mark(photo, stage, 'running')
    const options = { signal: controller.signal, token: token.current }
    const uploadOne = async (item, kind, target) => {
      if (!item.file) return item.url
      photo = target
      stage = 'PREPARE_IMAGE'
      mark(photo, stage, 'running')
      const result = await uploadCharacterImage(item.file, kind, {
        ...options,
        onProgress: (percent, step) => {
          const next = progressStages[step]
          if (!next || controller.signal.aborted) return
          if (next !== stage) {
            // A later phase confirms the previous client phase returned successfully.
            // The shared uploader can report verify-result before its final checks,
            // so VERIFY_RESULT is never marked PASS by an event alone.
            mark(photo, stage, 'pass')
            stage = next
          }
          mark(photo, stage, 'running', stage === 'UPLOAD_PUT' && Number.isFinite(percent) ? Math.max(0, Math.min(99, Math.round(percent / 94 * 100))) : undefined)
        },
      })
      mark(photo, stage, 'pass')
      return result
    }
    try {
      if (!requestId.current) requestId.current = crypto.randomUUID()
      mark(photo, stage, 'pass')
      const profileUpload = profile.file ? await uploadOne(profile, 'profile', 'PROFILE') : null
      const profileUrl = profileUpload ? profileUpload.ref : profile.url
      if (profileUpload) setProfile(asset(profileUrl, profileUpload.media))
      const urls = []
      for (let i = 0; i < gallery.length; i++) {
        const item = gallery[i]
        const uploaded = item.file ? await uploadOne(item, 'gallery', `GALLERY_${i + 1}`) : null
        const url = uploaded ? uploaded.ref : item.url
        urls.push(url)
        if (uploaded) setGallery(old => old.map((value, index) => index === i ? asset(url, uploaded.media) : value))
      }
      uploading = false
      photo = 'CHARACTER'
      stage = 'SAVE_CHARACTER'
      mark(photo, stage, 'running')
      await saveAuthorCharacter({ ...draft, profile_url: profileUrl, gallery_urls: urls }, { ...options, id: character?.id, requestId: requestId.current })
      mark(photo, stage, 'pass')
    } catch (err) {
      if (!controller.signal.aborted) {
        mark(photo, stage, 'fail')
        const backendStage = backendStages.has(err?.stage) ? err.stage : ''
        const code = safeCode(err?.code) || `${stage}_FAILED`
        const status = Number(err?.status || err?.statusCode || 0)
        const http = status >= 100 && status <= 599 ? `HTTP ${status}` : 'NO_HTTP_STATUS'
        const report = [photo, stage, backendStage, code, http].filter(Boolean).join(' | ')
        console.error('[CharacterRegistration:v2]', report)
        setDetail(report)
        setError(`${text(uploading ? 'uploadFailed' : 'failed')} [${report}]`)
      }
      return
    } finally {
      locked.current = false
      if (!controller.signal.aborted) setBusy(false)
    }
    if (!controller.signal.aborted) onSaved()
  }
  return <section className="mx-auto w-full max-w-[640px] px-4 pb-8 text-[var(--shadow-text-primary)]">
    <header className="flex min-h-14 items-center gap-3"><button type="button" disabled={busy} aria-label={text('back')} onClick={() => { if (!dirty || window.confirm(text('discard'))) onBack() }}><ChevronLeft size={26} strokeWidth={2.2}/></button><h1 className="text-xl font-bold">{text(character ? 'edit' : 'add')}</h1></header>
    <form onSubmit={save} className="space-y-5">
      <div className="flex items-center gap-4"><Photo item={profile} label={text('profile')} profile disabled={busy} text={text} onChange={file => select(file, setProfile)} onRemove={() => {setProfile(asset(''));setDirty(true)}}/><div><p className="font-semibold">{text('profile')} <span className="text-red-500">*</span></p><p className="text-xs opacity-70">JPEG · PNG · WebP</p></div></div>
      <div><h2 className="font-semibold">{text('gallery')} ({gallery.length}/4)</h2><p className="mb-2 text-xs opacity-70">{text('galleryHint')}</p><div className="grid grid-cols-4 gap-2">{Array.from({length:4},(_,i) => <Photo key={i} item={gallery[i]} label={`${text('gallery')} ${i+1}`} text={text} disabled={busy} onChange={file => select(file, item => setGallery(old => i < old.length ? old.map((v,j)=>j===i?item:v) : [...old,item]))} onRemove={() => {setGallery(old=>old.filter((_,j)=>j!==i));setDirty(true)}} />)}</div></div>
      {Object.entries(CHARACTER_FIELDS).map(([key,max]) => <label key={key} className="block space-y-1"><span className="text-sm font-semibold">{text(key)}{key === 'name' && <span className="text-red-500"> *</span>}</span>{max>=300 ? <textarea className={inputClass} rows={key==='biography'?5:3} maxLength={max} value={draft[key] || ''} disabled={busy} onChange={e=>change(key,e.target.value)}/> : <input className={inputClass} required={key==='name'} maxLength={max} value={draft[key] || ''} disabled={busy} onChange={e=>change(key,e.target.value)}/>} {key==='private_notes' && <span className="block text-xs opacity-70">{text('privateHint')}</span>}</label>)}
      <AuthorCharacterRelatedStory value={draft.related_story_id} onChange={value => change('related_story_id', value)} disabled={busy} />
      <fieldset disabled={busy}>
      <legend className="mb-2 font-semibold">{text('visibility')}</legend><div className="grid grid-cols-2 gap-2">{['private','public'].map(v=><label key={v} className="flex items-center gap-2 rounded-xl border border-[var(--shadow-border)] p-3"><input type="radio" name="visibility" value={v} checked={draft.visibility===v} onChange={()=>change('visibility',v)}/>{text(v)}</label>)}</div></fieldset>
      <Diagnostics rows={trace} detail={detail} />
      {error && <p role="alert" className="rounded-xl border border-red-300 p-3 text-sm text-red-600">{error}</p>}
      <button type="submit" disabled={busy} className="w-full rounded-xl bg-[#171923] p-3 font-semibold text-white disabled:opacity-50">{text(busy?'saving':'save')}</button>
    </form>
  </section>
}
