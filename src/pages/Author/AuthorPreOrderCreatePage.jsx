import { useEffect, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { ChevronLeft, ChevronRight, BookOpen, CalendarDays, ImagePlus, Plus, Trash2, UploadCloud, X } from 'lucide-react'
import { useAuthorPageFooterVisibility } from '../../components/AuthorPageFooterShell'
import ImageDropZone from '../../components/common/ImageDropZone'
import { useDisplayTranslation } from '../../utils/displayLanguage'
import {
  AUTHOR_PRE_ORDER_MAX_BOOKS, AUTHOR_PRE_ORDER_MAX_IMAGES, getPreOrderImageUrls, authorPreOrderText, emptyPreOrderBook, emptyPreOrderCampaign,
  formatKhDateTimeInput, validatePreOrderCampaign,
} from '../../utils/authorPreOrderRules'
import {
  fetchAuthorPreOrder, publishAuthorPreOrder, saveAuthorPreOrderDraft,
  uploadAuthorPreOrderImage, verifyAuthorPreOrderAccess,
} from '../../services/authorPreOrder.service'
import { createPreOrderBackGuard } from '../../utils/preOrderEditorBackGuard'
import PreOrderImageGallery from '../../components/author/preorder/PreOrderImageGallery'
import AuthorPreOrderDeliverySection from '../../components/author/preorder/AuthorPreOrderDeliverySection'
import ShadowAiAuthorRequirements from '../../components/shadow-ai/ShadowAiAuthorRequirements'
import {
  fetchAuthorPreOrderDeliveryCompanies,
  findUnavailablePreOrderDeliveryKeys,
} from '../../services/authorPreOrderDelivery.service'

const FIELD = 'w-full min-w-0 rounded-[12px] border border-[#dedede] bg-white px-3.5 py-3 text-[13px] text-[#202020] outline-none placeholder:text-[#a0a0a0] focus:border-[#b1b1b1]'
const CARD = 'rounded-[18px] border border-[#e9e9e9] bg-white p-4'

function Field({ label, value, onChange, type = 'text', placeholder = '', required = false, multiline = false, maxLength, min, step }) {
  return (
    <label className="block space-y-1.5">
      <span className="text-[12px] font-semibold text-[#272727]">{label} {required ? <span className="text-[#d53b32]">*</span> : null}</span>
      {multiline ? <textarea value={value ?? ''} onChange={event => onChange(event.target.value)} placeholder={placeholder} maxLength={maxLength} rows={3} className={`${FIELD} resize-y`} /> : (
        <input type={type} value={value ?? ''} onChange={event => onChange(event.target.value)} placeholder={placeholder} maxLength={maxLength} min={min} step={step} className={FIELD} />
      )}
    </label>
  )
}

function Section({ icon: Icon, title, children }) {
  return (
    <section className={CARD}>
      <h2 className="mb-4 flex items-center gap-2.5 text-[15px] font-bold text-[#181818]"><Icon size={20} className="text-[#494949]" />{title}</h2>
      <div className="space-y-4">{children}</div>
    </section>
  )
}

function Toggle({ checked, onChange, label }) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-2">
      <span className="text-[13px] font-semibold text-[#252525]">{label}</span>
      <input type="checkbox" checked={checked} onChange={event => onChange(event.target.checked)} className="h-4 w-4 accent-[#e2ae00]" />
    </label>
  )
}

function ImageField({ label, preview, hint, onChoose, onRemove, onRejectedFiles, disabled = false, chooseLabel, changeLabel, removeLabel }) {
  return (
    <div>
      <p className="mb-2 text-[12px] font-semibold text-[#333]">{label}</p>
      <ImageDropZone
        accept="image/*"
        disabled={disabled}
        className="rounded-[14px]"
        onFiles={files => { if (!disabled && files[0]) onChoose(files[0]) }}
        onRejectedFiles={onRejectedFiles}
      >
        <label className="flex cursor-pointer flex-col items-center justify-center overflow-hidden rounded-[14px] border border-dashed border-[#cdcdcd] bg-[#fafafa] p-3 text-center">
          {preview ? <img src={preview} alt={label} className="max-h-[240px] w-full object-contain" /> : <div className="flex min-h-[136px] flex-col items-center justify-center gap-2 text-[#888]"><ImagePlus size={32} /><span className="text-[12px]">{label}</span></div>}
          <span className="mt-3 flex items-center gap-2 rounded-full border border-[#ddd] bg-white px-4 py-2 text-[12px] font-semibold text-[#333]"><UploadCloud size={15} />{preview ? changeLabel : chooseLabel}</span>
          <input type="file" accept="image/*" disabled={disabled} className="sr-only" onChange={event => { const file = event.target.files?.[0]; if (!disabled && file) onChoose(file); event.target.value = '' }} />
        </label>
      </ImageDropZone>
      {hint ? <p className="mt-1.5 text-[11px] leading-5 text-[#878787]">{hint}</p> : null}
      {preview ? <button type="button" disabled={disabled} onClick={onRemove} className="mt-2 flex items-center gap-1 text-[11px] text-[#777]"><X size={13} />{removeLabel}</button> : null}
    </div>
  )
}

const EDITOR_COPY = {
  en: { gallery: 'Campaign images', limit: 'Choose or drop up to 10 images', full: 'Maximum 10 images per campaign.', bookInfo: 'Book Information', done: 'Done', cover: 'Main cover', moveFirst: 'Set as main cover', invalidImage: 'Choose images up to 5 MB each.' },
  km: { gallery: 'រូបភាពកម្មវិធីកក់', limit: 'ជ្រើស ឬទម្លាក់រូបភាពរហូតដល់ ១០ រូប', full: 'អាចដាក់រូបភាពអតិបរមា ១០ រូប។', bookInfo: 'ព័ត៌មានសៀវភៅ', done: 'រួចរាល់', cover: 'ក្របមេ', moveFirst: 'កំណត់ជាក្របមេ', invalidImage: 'សូមជ្រើសរូបភាពមិនលើស 5 MB ក្នុងមួយរូប។' },
}

function CampaignGallery({ images, onChoose, onRemove, onMakeMain, onRejected, disabled, copy }) {
  const remaining = AUTHOR_PRE_ORDER_MAX_IMAGES - images.length
  const unavailable = disabled || remaining <= 0
  return (
    <section className={CARD}>
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="text-[15px] font-bold">{copy.gallery}</h2>
        <span className="text-[12px] text-[#777]">{images.length} / {AUTHOR_PRE_ORDER_MAX_IMAGES}</span>
      </div>
      <ImageDropZone multiple maxFiles={Math.max(1, remaining)} accept="image/*" disabled={unavailable} onFiles={onChoose} onRejectedFiles={onRejected} className="rounded-[14px]">
        <label className={`flex min-h-[140px] flex-col items-center justify-center gap-2 rounded-[14px] border border-dashed border-[#ccc] bg-[#fafafa] p-4 text-center text-[12px] text-[#555] ${unavailable ? 'opacity-50' : 'cursor-pointer'}`}>
          <ImagePlus size={30} />
          {remaining > 0 ? copy.limit : copy.full}
          <input type="file" accept="image/*" multiple disabled={unavailable} className="sr-only" onChange={event => { const files = Array.from(event.target.files || []); event.target.value = ''; if (files.length) onChoose(files) }} />
        </label>
      </ImageDropZone>
      {images.length ? <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-5">
        {images.map((url, index) => <div key={url} className="min-w-0 rounded-xl border border-[#e7e7e7] p-1">
          <div className="relative aspect-[3/4] overflow-hidden rounded-lg bg-[#f7f7f7]">
            <img src={url} alt={`${copy.gallery} ${index + 1}`} className="h-full w-full object-contain" />
            <button type="button" disabled={disabled} onClick={() => onRemove(url)} aria-label={`${index + 1}: Remove`} className="absolute right-1 top-1 flex h-7 w-7 items-center justify-center rounded-full bg-black/60 text-white"><X size={14} /></button>
          </div>
          {index === 0 ? <p className="py-1 text-center text-[10px] font-semibold">{copy.cover}</p> : <button type="button" disabled={disabled} onClick={() => onMakeMain(url)} className="w-full py-1 text-[10px] text-[#555] underline">{copy.moveFirst}</button>}
        </div>)}
      </div> : null}
    </section>
  )
}

function EditionFields({ label, value, onChange, text }) {
  return (
    <div className="rounded-[13px] bg-[#f7f7f7] p-3">
      <Toggle checked={Boolean(value.enabled)} onChange={enabled => onChange({ ...value, enabled })} label={label} />
      {value.enabled ? (
        <div className="mt-3 grid grid-cols-2 gap-3">
          <Field label={text('price')} type="number" min="0.01" step="0.01" required value={value.price_usd} onChange={price_usd => onChange({ ...value, price_usd })} placeholder="0.00" />
          <Field label={text('quota')} type="number" min="1" step="1" required value={value.quota} onChange={quota => onChange({ ...value, quota })} placeholder="0" />
        </div>
      ) : null}
    </div>
  )
}

function normalizeLoadedCampaign(data) {
  const base = emptyPreOrderCampaign()
  const books = Array.isArray(data?.books) ? data.books.map(book => ({
    ...emptyPreOrderBook(),
    ...book,
    editions: {
      standard: { enabled: true, price_usd: '', quota: '', ...book.editions?.standard },
      limited: { enabled: false, price_usd: '', quota: '', ...book.editions?.limited },
    },
  })) : base.books
  return {
    ...base, ...data, books: books.length ? books : base.books,
    image_urls: getPreOrderImageUrls(data),
    banner_url: getPreOrderImageUrls(data)[0] || '',
    open_at: formatKhDateTimeInput(data?.open_at),
    close_at: formatKhDateTimeInput(data?.close_at),
    expected_ship_at: formatKhDateTimeInput(data?.expected_ship_at),
    delivery_company_keys: Array.isArray(data?.delivery_company_keys) ? data.delivery_company_keys : base.delivery_company_keys,
  }
}

export default function AuthorPreOrderCreatePage() {
  useAuthorPageFooterVisibility(false)
  const navigate = useNavigate()
  const { campaignId } = useParams()
  const { language } = useDisplayTranslation()
  const text = key => authorPreOrderText(language, key)
  const [campaign, setCampaign] = useState(emptyPreOrderCampaign)
  const [recordId, setRecordId] = useState(campaignId || '')
  const [savedInstruction, setSavedInstruction] = useState(null)
  const [access, setAccess] = useState('checking')
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [busy, setBusy] = useState(false)
  const [retry, setRetry] = useState(0)
  const [imagePreviews, setImagePreviews] = useState({})
  const [editingBookId, setEditingBookId] = useState('')
  const saveLock = useRef(false)
  const dirtyRef = useRef(false)
  const backGuard = useRef(null)
  const bookOpenRef = useRef(false)
  bookOpenRef.current = Boolean(editingBookId)
  const [leaveOpen, setLeaveOpen] = useState(false)
  const leaveCopy = language === 'km'
    ? { title: 'រក្សាទុកការកែប្រែ?', help: 'អ្នកមានព័ត៌មានមិនទាន់រក្សាទុក។', save: 'រក្សាទុកព្រាង', discard: 'បោះបង់', cancel: 'បន្តកែ' }
    : { title: 'Save your changes?', help: 'You have unsaved changes.', save: 'Save Draft', discard: 'Discard', cancel: 'Cancel' }
  const copy = EDITOR_COPY[language] || EDITOR_COPY.en
  const fileRef = useRef(new Map())
  const urlRef = useRef(new Map())

  useEffect(() => {
    let mounted = true
    setAccess('checking')
    verifyAuthorPreOrderAccess().then(async () => {
      if (!campaignId) return null
      return fetchAuthorPreOrder(campaignId)
    }).then(data => {
      if (!mounted) return
      if (data) setCampaign(normalizeLoadedCampaign(data))
      dirtyRef.current = false
      setLeaveOpen(false)
setSavedInstruction(data ? String(data.buyer_note_instruction || '') : null)
      setAccess('allowed')
    }).catch(err => {
      if (!mounted) return
      setError(err.message || text('verifyFailed'))
      setAccess('denied')
    })
    return () => { mounted = false }
  }, [campaignId, retry])

  useEffect(() => () => {
    for (const url of urlRef.current.values()) URL.revokeObjectURL(url)
    urlRef.current.clear()
  }, [])

  useEffect(() => {
    const warn = event => {
      if (!dirtyRef.current && !saveLock.current) return
      event.preventDefault()
      event.returnValue = ''
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [])

  useEffect(() => {
    const guard = createPreOrderBackGuard(window, ({ arm }) => {
      if (saveLock.current) { arm(); return }
      if (bookOpenRef.current) {
        bookOpenRef.current = false
        setEditingBookId('')
        if (dirtyRef.current) arm()
        return
      }
      if (dirtyRef.current) { arm(); setLeaveOpen(true) }
    })
    backGuard.current = guard
    return () => { guard.dispose(); backGuard.current = null }
  }, [])

  function markDirty() {
    dirtyRef.current = true
    backGuard.current?.arm()
  }

  function openBook(id) {
    bookOpenRef.current = true
    backGuard.current?.arm()
    setEditingBookId(id)
  }

  function closeBook() {
    bookOpenRef.current = false
    setEditingBookId('')
    if (!dirtyRef.current) backGuard.current?.release()
  }

  function afterGuard(callback) {
    if (backGuard.current) backGuard.current.release(callback)
    else callback()
  }

  function requestLeave() {
    if (saveLock.current) return
    if (dirtyRef.current) setLeaveOpen(true)
    else afterGuard(() => navigate('/author/page/pre-order'))
  }

  function discardAndLeave() {
    if (saveLock.current) return
    dirtyRef.current = false
    setLeaveOpen(false)
    afterGuard(() => navigate('/author/page/pre-order', { replace: true }))
  }

  function patch(data) {
    if (saveLock.current) return
    markDirty()
    setCampaign(current => ({ ...current, ...data }))
    setError('')
    setSuccess('')
  }

  function updateBook(clientId, changes) {
    if (saveLock.current) return
    markDirty()
    setCampaign(current => ({ ...current, books: current.books.map(book => book.client_id === clientId ? { ...book, ...changes } : book) }))
    setError('')
  }

  function setGallery(images) {
    patch({ image_urls: images, banner_url: images[0] || '' })
  }

  function chooseGalleryImages(files) {
    if (saveLock.current || busy) return
    const images = getPreOrderImageUrls(campaign)
    let rejected = false
    for (const file of files) {
      if (images.length >= AUTHOR_PRE_ORDER_MAX_IMAGES || !String(file?.type || '').startsWith('image/') || !file.size || file.size > 5 * 1024 * 1024) {
        rejected = true
        continue
      }
      const preview = URL.createObjectURL(file)
      const key = `gallery:${preview}`
      fileRef.current.set(key, file)
      urlRef.current.set(key, preview)
      images.push(preview)
    }
    if (images.length !== getPreOrderImageUrls(campaign).length) setGallery(images)
    if (rejected) setError(`${copy.limit}. ${copy.invalidImage}`)
  }

  function removeGalleryImage(url) {
    if (saveLock.current || busy) return
    const key = `gallery:${url}`
    if (urlRef.current.has(key)) URL.revokeObjectURL(urlRef.current.get(key))
    urlRef.current.delete(key)
    fileRef.current.delete(key)
    setGallery(getPreOrderImageUrls(campaign).filter(item => item !== url))
  }

  function makeMainImage(url) {
    if (saveLock.current || busy) return
    setGallery([url, ...getPreOrderImageUrls(campaign).filter(item => item !== url)])
  }

  function chooseImage(key, file) {
    if (saveLock.current || busy) return
    const type = String(file?.type || '')
    if (!type.startsWith('image/') || file.size > 5 * 1024 * 1024) {
      setError(text('uploadFailed'))
      return
    }
    const previous = urlRef.current.get(key)
    if (previous) URL.revokeObjectURL(previous)
    const preview = URL.createObjectURL(file)
    urlRef.current.set(key, preview)
    fileRef.current.set(key, file)
    markDirty()
    setImagePreviews(current => ({ ...current, [key]: preview }))
    setError('')
  }

  function removeImage(key) {
    if (saveLock.current || busy) return
    const previous = urlRef.current.get(key)
    if (previous) URL.revokeObjectURL(previous)
    urlRef.current.delete(key)
    fileRef.current.delete(key)
    markDirty()
    setImagePreviews(current => { const next = { ...current }; delete next[key]; return next })
    setCampaign(current => ({ ...current, books: current.books.map(book => book.client_id === key ? { ...book, cover_url: '' } : book) }))
  }

  async function uploadPendingImages(current) {
    let result = { ...current, books: current.books.map(book => ({ ...book })) }
    const files = [...fileRef.current.entries()]
    for (const [key, file] of files) {
      const gallery = key.startsWith('gallery:')
      const preview = gallery ? key.slice('gallery:'.length) : ''
      const url = await uploadAuthorPreOrderImage(file, { slot: gallery ? 'banner' : 'book' })
      if (gallery) {
        const replace = value => {
          const images = [...new Set(getPreOrderImageUrls(value).map(item => item === preview ? url : item))]
          return { ...value, image_urls: images, banner_url: images[0] || '' }
        }
        result = replace(result)
        setCampaign(replace)
      } else {
        result.books = result.books.map(book => book.client_id === key ? { ...book, cover_url: url } : book)
        setCampaign(previous => ({ ...previous, books: previous.books.map(book => book.client_id === key ? { ...book, cover_url: url } : book) }))
      }
      fileRef.current.delete(key)
    }
    return result
  }

  async function save(publish = false, leaveAfterSave = false) {
    if (saveLock.current || busy || access !== 'allowed') return
    setError('')
    setSuccess('')
    if (publish) {
      const invalid = validatePreOrderCampaign(campaign)
      if (invalid) {
        setError(text(invalid))
        return
      }
      if (!getPreOrderImageUrls(campaign).length) {
        setError(text('uploadCover'))
        return
      }
    }
    saveLock.current = true
    backGuard.current?.arm()
    setBusy(true)
    try {
      const selectedKeys = Array.isArray(campaign.delivery_company_keys)
        ? [...new Set(campaign.delivery_company_keys)]
        : []
      if (selectedKeys.length) {
        const companies = await fetchAuthorPreOrderDeliveryCompanies()
        const missingKeys = findUnavailablePreOrderDeliveryKeys(selectedKeys, companies)
        if (missingKeys.length) {
          const explanation = language === 'km'
            ? 'ក្រុមហ៊ុនដឹកជញ្ជូនដែលបានជ្រើសមិនមាន ឬលែងសកម្ម។ សូមផ្ទុកបញ្ជីឡើងវិញហើយជ្រើសម្ដងទៀត'
            : 'Some selected delivery companies are no longer active. Refresh the list and select again'
          throw new Error(`${explanation}: ${missingKeys.join(', ')}`)
        }
      }
      const ready = await uploadPendingImages(campaign)
      const saved = await saveAuthorPreOrderDraft(ready, { id: recordId })
      dirtyRef.current = false
      setRecordId(saved.id)
      setSavedInstruction(String(saved.buyer_note_instruction || ''))
      setCampaign(current => ({ ...current, id: saved.id }))
      for (const url of urlRef.current.values()) URL.revokeObjectURL(url)
      urlRef.current.clear()
      setImagePreviews({})
      if (publish) {
        await publishAuthorPreOrder(saved.id)
        setSuccess(text('published'))
        afterGuard(() => navigate('/author/page/pre-order', { replace: true }))
      } else if (leaveAfterSave) {
        setLeaveOpen(false)
        afterGuard(() => navigate('/author/page/pre-order', { replace: true }))
      } else {
        setSuccess(text('draftSaved'))
        afterGuard(() => { if (!recordId) navigate(`/author/page/pre-order/${encodeURIComponent(saved.id)}/edit`, { replace: true }) })
      }
    } catch (err) {
      setError(err.message || (err.code === 'PRE_ORDER_NOT_READY' ? text('noBackend') : text(publish ? 'publishFailed' : 'saveFailed')))
      if (!dirtyRef.current) backGuard.current?.release()
    } finally {
      saveLock.current = false
      setBusy(false)
    }
  }

  const setEdition = (book, edition, next) => updateBook(book.client_id, { editions: { ...book.editions, [edition]: next } })
  const editingBook = campaign.books.find(book => book.client_id === editingBookId)
  const images = getPreOrderImageUrls(campaign)
  const firstBook = campaign.books[0]
  const primaryPrice = firstBook?.editions?.standard?.enabled ? firstBook.editions.standard.price_usd : firstBook?.editions?.limited?.price_usd

  // Full-page book editor, sharing the campaign state. Done returns to the
  // same unsaved campaign; it does not create another database record.
  if (access === 'allowed' && editingBook) return (
    <main className="min-h-[100dvh] bg-white pb-8 text-[#171717]">
      <div className="mx-auto max-w-[720px] space-y-4 px-4 pt-3 sm:px-6">
        <header className="flex h-12 items-center gap-3">
          <button type="button" onClick={closeBook} aria-label={text('back')} className="flex h-10 w-9 items-center justify-center"><ChevronLeft size={24} /></button>
          <h1 className="flex-1 text-[19px] font-bold">{copy.bookInfo}</h1>
          <button type="button" onClick={closeBook} className="rounded-xl bg-[#ffcc28] px-4 py-2 text-[13px] font-bold">{copy.done}</button>
        </header>
        <Section icon={BookOpen} title={`${text('book')} ${campaign.books.indexOf(editingBook) + 1}`}>
          <ImageField disabled={busy} onRejectedFiles={() => setError(text('uploadFailed'))} label={text('uploadBookCover')} hint={text('uploadHint')} preview={imagePreviews[editingBook.client_id] || editingBook.cover_url} onChoose={file => chooseImage(editingBook.client_id, file)} onRemove={() => removeImage(editingBook.client_id)} chooseLabel={text('chooseFile')} changeLabel={text('changeImage')} removeLabel={text('removeImage')} />
          <Field label={text('bookTitle')} required value={editingBook.title} onChange={title => updateBook(editingBook.client_id, { title })} maxLength={180} />
          <Field label={text('shortDescription')} multiline value={editingBook.description} onChange={description => updateBook(editingBook.client_id, { description })} maxLength={500} />
          <Field label={text('genre')} value={editingBook.genre} onChange={genre => updateBook(editingBook.client_id, { genre })} maxLength={160} />
          <Field label={text('authorNote')} multiline value={editingBook.author_note} onChange={author_note => updateBook(editingBook.client_id, { author_note })} maxLength={500} />
          <p className="text-[12px] font-bold">{text('editions')}</p>
          <EditionFields label={text('standard')} value={editingBook.editions.standard} onChange={next => setEdition(editingBook, 'standard', next)} text={text} />
          <EditionFields label={text('limited')} value={editingBook.editions.limited} onChange={next => setEdition(editingBook, 'limited', next)} text={text} />
        </Section>
        {error ? <p role="alert" className="rounded-xl bg-[#fff0ed] px-4 py-3 text-[12px] text-[#943325]">{error}</p> : null}
      </div>
    </main>
  )

  return (
    <main className="min-h-[100dvh] bg-white pb-[calc(102px+env(safe-area-inset-bottom))] text-[#171717]">
      <div className="mx-auto max-w-[720px] px-4 pt-3 sm:px-6">
        <header className="mb-4 flex h-12 items-center gap-3">
          <button type="button" disabled={busy} onClick={requestLeave} aria-label={text('back')} className="flex h-10 w-9 items-center justify-center rounded-full hover:bg-[#f4f4f4]"><ChevronLeft size={24} /></button>
          <h1 className="min-w-0 flex-1 truncate text-[19px] font-bold">{campaignId ? text('editTitle') : text('createTitle')}</h1>
        </header>
        {access === 'checking' ? <p className="py-16 text-center text-[13px] text-[#777]">{text('loading')}</p> : access === 'denied' ? (
          <div className="rounded-xl bg-[#f6f6f6] p-5 text-center text-[13px] text-[#555]">
            <p>{error || text('accessDenied')}</p>
            <button type="button" className="mt-3 rounded-full border border-[#ccc] px-4 py-2" onClick={() => { setRetry(value => value + 1); setError('') }}>{text('retry')}</button>
          </div>
        ) : (
          <fieldset disabled={busy} className="min-w-0 space-y-4">
            <CampaignGallery images={images} onChoose={chooseGalleryImages} onRemove={removeGalleryImage} onMakeMain={makeMainImage} disabled={busy} copy={copy} onRejected={() => setError(copy.invalidImage)} />
            <Section icon={BookOpen} title={text('information')}>
              <Field label={text('campaignTitle')} required value={campaign.title} onChange={title => patch({ title })} placeholder={text('campaignTitleHint')} maxLength={160} />
              <Field label={text('shortDescription')} required multiline value={campaign.description} onChange={description => patch({ description })} placeholder={text('descriptionHint')} maxLength={500} />
              <Field label={text('genre')} required value={campaign.genre} onChange={genre => patch({ genre })} placeholder={text('genresHint')} maxLength={160} />
              <Field label={`${text('authorNote')} (${text('optional')})`} multiline value={campaign.author_note} onChange={author_note => patch({ author_note })} placeholder={text('authorNoteHint')} maxLength={500} />
            </Section>
            <Section icon={CalendarDays} title={text('schedule')}>
              <Field label={text('openDate')} required type="datetime-local" value={campaign.open_at} onChange={open_at => patch({ open_at })} />
              <Field label={text('closeDate')} required type="datetime-local" value={campaign.close_at} onChange={close_at => patch({ close_at })} />
              <Field label={text('releaseDate')} required type="datetime-local" value={campaign.expected_ship_at} onChange={expected_ship_at => patch({ expected_ship_at })} />
            </Section>
            <Section icon={BookOpen} title={copy.bookInfo}>
              {campaign.books.map((book, index) => (
                <div key={book.client_id} className="flex items-center gap-2 rounded-[14px] border border-[#e7e7e7] p-2">
                  <button type="button" disabled={busy} onClick={() => { setError(''); openBook(book.client_id) }} className="flex min-w-0 flex-1 items-center gap-3 text-left">
                    <div className="flex h-16 w-12 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-[#f5f5f5]">
                      {imagePreviews[book.client_id] || book.cover_url ? <img src={imagePreviews[book.client_id] || book.cover_url} alt="" className="h-full w-full object-contain" /> : <BookOpen size={20} className="text-[#888]" />}
                    </div>
                    <div className="min-w-0 flex-1"><p className="truncate text-[13px] font-bold">{book.title || `${text('book')} ${index + 1}`}</p><p className="truncate text-[11px] text-[#777]">{book.genre || copy.bookInfo}</p></div>
                    <ChevronRight size={18} className="shrink-0 text-[#777]" />
                  </button>
                  {campaign.books.length > 1 ? <button type="button" disabled={busy} aria-label={text('removeBook')} onClick={() => { removeImage(book.client_id); setCampaign(current => ({ ...current, books: current.books.filter(item => item.client_id !== book.client_id) })); setSuccess('') }} className="p-2 text-[#777]"><Trash2 size={17} /></button> : null}
                </div>
              ))}
              {campaign.books.length < AUTHOR_PRE_ORDER_MAX_BOOKS ? (
                <button type="button" disabled={busy} onClick={() => { const book = emptyPreOrderBook(); patch({ books: [...campaign.books, book] }); openBook(book.client_id) }} className="flex w-full items-center justify-center gap-2 rounded-[12px] border border-dashed border-[#c9c9c9] py-3 text-[12px] font-semibold"><Plus size={16} />{text('addBook')}</button>
              ) : null}
            </Section>
            <Section icon={BookOpen} title={text('signature')}>
              <Toggle label={text('signedCopies')} checked={campaign.signature_enabled} onChange={signature_enabled => patch({ signature_enabled })} />
              {campaign.signature_enabled ? <>
                <Field label={text('signatureFee')} type="number" min="0" step="0.01" value={campaign.signature_fee_usd} onChange={signature_fee_usd => patch({ signature_fee_usd })} />
                <Field label={text('signatureNote')} multiline value={campaign.signature_note} onChange={signature_note => patch({ signature_note })} placeholder={text('signHint')} maxLength={200} />
              </> : null}
            </Section>
            <Section icon={UploadCloud} title={text('delivery')}>
              <AuthorPreOrderDeliverySection
                selectedKeys={campaign.delivery_company_keys}
                onChange={delivery_company_keys => patch({ delivery_company_keys })}
                disabled={busy}
              />
              <Field label={`${text('deliveryNote')} (${text('optional')})`} multiline value={campaign.delivery_note} onChange={delivery_note => patch({ delivery_note })} placeholder={text('deliveryHint')} maxLength={300} />
              <Field label={`${text('buyerNote')} (${text('optional')})`} multiline value={campaign.buyer_note_instruction} onChange={buyer_note_instruction => patch({ buyer_note_instruction })} placeholder={text('buyerHint')} maxLength={300} />
            <ShadowAiAuthorRequirements campaignId={recordId} instruction={campaign.buyer_note_instruction} savedInstruction={savedInstruction} disabled={busy || !recordId} />
            </Section>
            <Section icon={BookOpen} title={text('preview')}>
              {images.length ? <PreOrderImageGallery campaign={campaign} language={language} allowLocalPreview /> : <div className="flex h-[100px] items-center justify-center rounded-xl bg-[#f7f7f7] text-[12px] text-[#999]">{text('emptyPreview')}</div>}
              <p className="text-[15px] font-bold">{campaign.title || text('campaignTitle')}</p>
              <p className="whitespace-pre-wrap text-[12px] text-[#717171]">{campaign.description}</p>
              <div className="flex items-center justify-between rounded-xl bg-[#f6f6f6] px-3 py-3 text-[12px]">
                <span>{campaign.books.length} {campaign.books.length === 1 ? text('book') : text('books')}</span>
                <span className="font-bold">{primaryPrice ? `$${Number(primaryPrice).toFixed(2)}` : '—'}</span>
              </div>
            </Section>
            {error ? <p role="alert" className="rounded-xl bg-[#fff0ed] px-4 py-3 text-[12px] text-[#943325]">{error}</p> : null}
            {success ? <p role="status" className="rounded-xl bg-[#f1f7f1] px-4 py-3 text-[12px] text-[#306834]">{success}</p> : null}
          </fieldset>
        )}
      </div>
      {leaveOpen ? <div className="fixed inset-0 z-[7000] flex items-center justify-center bg-black/45 p-4">
        <section role="dialog" aria-modal="true" aria-labelledby="preorder-leave-title" className="w-full max-w-[380px] rounded-2xl bg-white p-5 shadow-xl">
          <h2 id="preorder-leave-title" className="text-[17px] font-bold">{leaveCopy.title}</h2>
          <p className="mt-2 text-[13px] text-[#666]">{leaveCopy.help}</p>
          {error ? <p role="alert" className="mt-3 break-words text-[12px] text-red-700">{error}</p> : null}
          <div className="mt-5 space-y-2">
            <button type="button" disabled={busy} onClick={() => save(false, true)} className="w-full rounded-xl bg-[#ffcc28] py-3 text-[13px] font-bold disabled:opacity-50">{busy ? text('saving') : leaveCopy.save}</button>
            <button type="button" disabled={busy} onClick={discardAndLeave} className="w-full rounded-xl border border-[#ddd] py-3 text-[13px] font-semibold text-red-700 disabled:opacity-50">{leaveCopy.discard}</button>
            <button type="button" disabled={busy} onClick={() => setLeaveOpen(false)} className="w-full rounded-xl border border-[#ddd] py-3 text-[13px] font-semibold disabled:opacity-50">{leaveCopy.cancel}</button>
          </div>
        </section>
      </div> : null}
      {access === 'allowed' ? <div className="fixed inset-x-0 bottom-0 z-30 border-t border-[#ebebeb] bg-white px-4 py-3 pb-[calc(12px+env(safe-area-inset-bottom))]">
        <div className="mx-auto flex max-w-[688px] gap-3">
          <button type="button" disabled={busy} onClick={() => save(false)} className="min-w-0 flex-1 rounded-[13px] border border-[#dadada] bg-[#f7f7f7] px-3 py-3 text-[13px] font-bold text-[#222] disabled:opacity-50">{busy ? text('saving') : text('saveDraft')}</button>
          <button type="button" disabled={busy} onClick={() => save(true)} className="min-w-0 flex-1 rounded-[13px] bg-[#ffcc28] px-3 py-3 text-[13px] font-bold text-[#161616] disabled:opacity-50">{busy ? text('saving') : text('publish')}</button>
        </div>
      </div> : null}
    </main>
  )
}
