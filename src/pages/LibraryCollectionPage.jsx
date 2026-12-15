import { useEffect, useMemo, useRef, useState } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import { BookOpen, ChevronLeft, Download, FolderOpen } from 'lucide-react'
import { registerTranslationNamespace } from '../i18n/registerTranslations'
import { useDisplayTranslation } from '../utils/displayLanguage'
import { getOfflineReaderAccountId } from '../utils/offlineReaderContent'
import { listOfflineEpisodes, loadOfflineEpisode } from '../utils/offlineReadingStorage'
import WebPdfReader from '../components/library/WebPdfReader'
import { getPurchasedPdfUpdateState, rememberPurchasedPdfVersion, readPurchasedPdfResponse } from '../utils/purchasedPdfUpdate'
import OfflinePdfSaveButton from '../components/library/OfflinePdfSaveButton'
import PurchasedPdfProtectionNotice from '../components/library/PurchasedPdfProtectionNotice'
import {
  loadPurchasedPdfPage,
  invalidatePurchasedPdfCache,
  purchasedPdfRemainingDays,
} from '../utils/purchasedPdfProtectionCache.js'
import {
  getActiveReaderToken,
  isActiveReaderSession,
} from '../utils/readerActiveAccount.js'
import { fetchPurchasedPdfDownload } from '../utils/privatePdfDirectDownload.js'

registerTranslationNamespace('libraryCollection', {
  en: {
    loadMore: 'Load more',
    back: 'Back to Library', backToDiscover: 'Back to Discover', purchased: 'Purchased', downloads: 'Downloads',
    purchasedSubtitle: 'Your purchased PDF and eBooks', downloadsSubtitle: 'Stories saved on this device',
    all: 'All', download: 'Download', readOnline: 'Read Online', both: 'Both',
    novel: 'Novel', manga: 'Manga', chatStory: 'Chat Story',
    noPurchases: 'No purchased books yet', noDownloads: 'No downloaded stories yet',
    loading: 'Loading your library…', signIn: 'Sign in to view your library.',
    failed: 'Unable to load your library.', fileNotReady: 'This file is not available yet.',
    episodes: '{{count}} episodes', openDownloads: 'Open offline downloads',
    read: 'Read online', downloadFile: 'Download file',
  },
  km: {
    loadMore: 'មើលបន្ថែម',
    back: 'ត្រឡប់ទៅ Library', backToDiscover: 'ត្រឡប់ទៅ Discover', purchased: 'បានទិញ', downloads: 'បានទាញយក',
    purchasedSubtitle: 'PDF និង eBook ដែលអ្នកបានទិញ', downloadsSubtitle: 'រឿងដែលបានរក្សាទុកលើឧបករណ៍នេះ',
    all: 'ទាំងអស់', download: 'ទាញយក', readOnline: 'អាន Online', both: 'ទាំងពីរ',
    novel: 'ប្រលោមលោក', manga: 'Manga', chatStory: 'Chat Story',
    noPurchases: 'មិនទាន់មានសៀវភៅដែលបានទិញ', noDownloads: 'មិនទាន់មានរឿងដែលបានទាញយក',
    loading: 'កំពុងផ្ទុក Library…', signIn: 'សូមចូលគណនីដើម្បីមើល Library។',
    failed: 'មិនអាចផ្ទុក Library បានទេ។', fileNotReady: 'ឯកសារនេះមិនទាន់អាចប្រើបានទេ។',
    episodes: '{{count}} ភាគ', openDownloads: 'បើកការទាញយក Offline',
    read: 'អាន Online', downloadFile: 'ទាញយកឯកសារ',
  },
  zh: {
    loadMore: '加载更多',
    back: '返回书库', backToDiscover: '返回发现', purchased: '已购买', downloads: '已下载',
    purchasedSubtitle: '您购买的 PDF 和电子书', downloadsSubtitle: '保存在此设备上的作品',
    all: '全部', download: '下载', readOnline: '在线阅读', both: '两者皆可',
    novel: '小说', manga: '漫画', chatStory: '聊天故事',
    noPurchases: '暂无已购图书', noDownloads: '暂无下载的作品',
    loading: '正在加载书库…', signIn: '请登录以查看书库。',
    failed: '无法加载书库。', fileNotReady: '文件尚未可用。',
    episodes: '{{count}} 章', openDownloads: '打开离线下载',
    read: '在线阅读', downloadFile: '下载文件',
  },
  ja: {
    loadMore: 'もっと見る',
    back: 'ライブラリに戻る', backToDiscover: 'Discoverに戻る', purchased: '購入済み', downloads: 'ダウンロード',
    purchasedSubtitle: '購入した PDF と電子書籍', downloadsSubtitle: 'この端末に保存した作品',
    all: 'すべて', download: 'ダウンロード', readOnline: 'オンラインで読む', both: '両方',
    novel: '小説', manga: 'マンガ', chatStory: 'チャットストーリー',
    noPurchases: '購入した書籍はありません', noDownloads: 'ダウンロードした作品はありません',
    loading: 'ライブラリを読み込み中…', signIn: 'ログインしてライブラリを表示してください。',
    failed: 'ライブラリを読み込めません。', fileNotReady: 'ファイルはまだ利用できません。',
    episodes: '{{count}} 話', openDownloads: 'オフラインダウンロードを開く',
    read: 'オンラインで読む', downloadFile: 'ファイルをダウンロード',
  },
  ko: {
    loadMore: '더 보기',
    back: '라이브러리로 돌아가기', backToDiscover: 'Discover로 돌아가기', purchased: '구매 내역', downloads: '다운로드',
    purchasedSubtitle: '구매한 PDF 및 전자책', downloadsSubtitle: '이 기기에 저장된 작품',
    all: '전체', download: '다운로드', readOnline: '온라인 읽기', both: '둘 다',
    novel: '소설', manga: '만화', chatStory: '채팅 스토리',
    noPurchases: '구매한 책이 없습니다', noDownloads: '다운로드한 작품이 없습니다',
    loading: '라이브러리 불러오는 중…', signIn: '라이브러리를 보려면 로그인하세요.',
    failed: '라이브러리를 불러올 수 없습니다.', fileNotReady: '파일을 아직 사용할 수 없습니다.',
    episodes: '{{count}} 화', openDownloads: '오프라인 다운로드 열기',
    read: '온라인 읽기', downloadFile: '파일 다운로드',
  },
})

const API_BASE_URL = import.meta.env.VITE_API_URL ||
  (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1'
    ? 'http://localhost:5000' : 'https://shadow-backend-kucw.onrender.com')

const purchaseFilters = ['all', 'download', 'readOnline', 'both']
const downloadFilters = ['all', 'novel', 'manga', 'chatStory']

function accessType(value) {
  const text = String(value || '').toLowerCase().replace(/[_-]/g, ' ')
  if (!text) return 'readOnline'
  if (/\b(?:no|not|without)\s+download\b|\bread\s+only\b|\bonline\s+only\b/.test(text)) return 'readOnline'
  if (text.includes('read') && text.includes('download')) return 'both'
  if (text.includes('download')) return 'download'
  return 'readOnline'
}

function storyCategory(value) {
  const type = String(value || '').toLowerCase().replace(/[- ]/g, '_')
  return type.includes('chat') ? 'chatStory' : type.includes('manga') || type.includes('comic') || type.includes('manhwa') ? 'manga' : 'novel'
}

function Cover({ title, cover, children }) {
  return (
    <div className="relative aspect-[2/3] overflow-hidden rounded-2xl bg-[var(--shadow-bg-soft)] shadow-sm">
      {cover ? <img src={cover} alt={title} loading="lazy" className="h-full w-full object-cover" onError={(event) => { event.currentTarget.style.display = 'none' }} /> :
        <div className="flex h-full items-center justify-center text-[var(--shadow-text-tertiary)]"><BookOpen size={28} /></div>}
      {children}
    </div>
  )
}

function PurchaseCard({ item, t, token, onRead }) {
  const rule = accessType(item.access_rule)
  const canDownload = rule === 'download' || rule === 'both'
  const rawUrl = String(item.pdf_file_url || '').trim()
  const url = !item.pdf_removed_at && item.pdf_is_private !== true && /^https?:\/\//i.test(rawUrl) ? rawUrl : ''
  const id = String(item.product_id || '')
  const title = item.title || item.pdf_file_name || 'PDF'
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const accountId = getOfflineReaderAccountId()
const update = getPurchasedPdfUpdateState({
  accountId,
  productId: id,
  latestVersion: item.pdf_version,
  canDownload,
})
  const iconClass = 'absolute right-1.5 z-10 flex h-8 w-8 items-center justify-center rounded-full bg-[var(--shadow-bg-elevated)] text-[var(--shadow-text-primary)] shadow-sm disabled:opacity-50'

  async function downloadPrivatePdf() {
    if (busy || !id || !canDownload || !isActiveReaderSession(token)) return
    if (purchasedPdfRemainingDays(item) === 0) {
      setError(t('purchasedPdfProtection.expired'))
      return
    }
    setBusy(true)
    setError('')
    try {
      const response = await fetchPurchasedPdfDownload(
  `${API_BASE_URL}/api/author-store/downloads/${encodeURIComponent(id)}/pdf?mode=download`,
  {
    token,
    isCurrent: () => isActiveReaderSession(token),
  }
)
      if (!response.ok) {
        if (response.status === 410) invalidatePurchasedPdfCache(token)
        const body = await response.json().catch(() => ({}))
        throw new Error(body.message || t('libraryCollection.fileNotReady'))
      }
      const { blob: pdf, version } = await readPurchasedPdfResponse(response)
      if (!isActiveReaderSession(token)) return
      if (!pdf.type.toLowerCase().startsWith('application/pdf') || !pdf.size) throw new Error(t('libraryCollection.fileNotReady'))
      const blobUrl = URL.createObjectURL(pdf)
      const anchor = document.createElement('a')
      anchor.href = blobUrl
      anchor.download = String(item.pdf_file_name || `${title}.pdf`).split(/[\\/]/).pop()
      document.body.appendChild(anchor)
      anchor.click()
anchor.remove()
rememberPurchasedPdfVersion(accountId, id, version)
      window.setTimeout(() => URL.revokeObjectURL(blobUrl), 30000)
    } catch (reason) {
      setError(reason?.message || t('libraryCollection.fileNotReady'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <article className="min-w-0">
      <Cover title={title} cover={item.cover_url}>
        {id ? <button type="button" onClick={() => onRead(id)} aria-label={`${t('libraryCollection.read')}: ${title}`} title={t('libraryCollection.read')} className={`${iconClass} top-1.5`}><BookOpen size={16} /></button> : null}
        {canDownload && url ? <a href={url} download={item.pdf_file_name || `${title}.pdf`} target="_blank" rel="noreferrer" aria-label={`${t('libraryCollection.downloadFile')}: ${title}`} title={t('libraryCollection.downloadFile')} className={`${iconClass} bottom-1.5`}><Download size={16} /></a> : null}
        {canDownload && !url && id ? <button type="button" disabled={busy} onClick={downloadPrivatePdf} aria-label={`${t('libraryCollection.downloadFile')}: ${title}`} title={t('libraryCollection.downloadFile')} className={`${iconClass} bottom-1.5`}><Download size={16} /></button> : null}
      </Cover>
      <h2 className="mt-2 line-clamp-2 text-[12px] font-bold text-[var(--shadow-text-primary)]">{title}</h2>
      <p className="mt-1 text-[10px] text-[var(--shadow-text-secondary)]">{canDownload ? 'PDF' : 'eBook'}</p>
      <PurchasedPdfProtectionNotice item={item} />
      {update.updateAvailable && (
  <div className="mt-1 text-[10px] font-bold text-[#16a34a]">
    Update Available · V{update.latestVersion}
    {item.pdf_update_note && (
      <p className="mt-1 break-words font-normal text-[var(--shadow-text-secondary)]">
        {item.pdf_update_note}
      </p>
    )}
  </div>
)}
{canDownload && id && (
  <div className="mt-2">
    <OfflinePdfSaveButton pdfId={id} latestVersion={item.pdf_version} />
  </div>
)}
      {!url && !id ? <p className="mt-1 text-[10px] text-[var(--shadow-warning)]">{t('libraryCollection.fileNotReady')}</p> : null}
      {error ? <p role="alert" className="mt-1 break-words text-[10px] text-[var(--shadow-warning)]">{error}</p> : null}
    </article>
  )
}

function DownloadCard({ item, t, onOpen }) {
  return (
    <button type="button" onClick={onOpen} className="min-w-0 text-left">
      <Cover title={item.title} cover={item.cover}>
        <span className="absolute bottom-1.5 right-1.5 flex h-8 w-8 items-center justify-center rounded-full bg-[var(--shadow-bg-elevated)] text-[var(--shadow-text-primary)] shadow-sm"><BookOpen size={16} /></span>
      </Cover>
      <h2 className="mt-2 line-clamp-2 text-[12px] font-bold text-[var(--shadow-text-primary)]">{item.title}</h2>
      <p className="mt-1 text-[10px] text-[var(--shadow-text-secondary)]">{t(`libraryCollection.${item.type}`)} · {t('libraryCollection.episodes', { count: item.episodes })}</p>
    </button>
  )
}

export default function LibraryCollectionPage() {
  const { section } = useParams()
  const navigate = useNavigate()
  const location = useLocation()
  const { t } = useDisplayTranslation()
  const purchased = section === 'purchased'
  const params = new URLSearchParams(location.search)
  const source = params.get('source') === 'me' ? 'source=me&' : ''
  const readId = purchased ? params.get('read') : ''
  const [filter, setFilter] = useState('all')
  const [items, setItems] = useState([])
  const [nextCursor, setNextCursor] = useState(null)
  const [hasMore, setHasMore] = useState(false)
  const [loadingMore, setLoadingMore] = useState(false)
  const [moreError, setMoreError] = useState('')
  const pageGeneration = useRef(0)
  const morePending = useRef(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [reader, setReader] = useState({ loading: false, blob: null, url: '', title: '', error: '' })
  const token = getActiveReaderToken()
  const accountId = getOfflineReaderAccountId()

  useEffect(() => {
    let active = true
    pageGeneration.current += 1
    morePending.current = false
    setFilter('all')
    setItems([])
    setNextCursor(null)
    setHasMore(false)
    setLoadingMore(false)
    setMoreError('')
    setLoading(true)
    setError('')

    async function load() {
      try {
        if (!token || !accountId) {
          if (active) setError(t('libraryCollection.signIn'))
          return
        }
        if (purchased) {
          const data = await loadPurchasedPdfPage({
            apiBaseUrl: API_BASE_URL,
            accountId,
            token,
          })
          if (active && isActiveReaderSession(token)) {
            setItems(data.downloads)
            setNextCursor(data.next_cursor || null)
            setHasMore(data.has_more === true)
          }
        } else {
          const metadata = await listOfflineEpisodes({ accountId })
          const map = new Map()
          for (const entry of metadata) {
            if (!map.has(entry.storyId)) map.set(entry.storyId, [])
            map.get(entry.storyId).push(entry)
          }
          const groups = await Promise.all([...map.entries()].map(async ([storyId, episodes]) => {
            const record = await loadOfflineEpisode({ accountId, storyId, episodeId: episodes[0].episodeId })
            const story = record?.payload?.story || {}
            return {
              id: storyId, title: story.title || storyId, cover: story.cover_url || story.image_url || '',
              type: storyCategory(record?.storyType || episodes[0].storyType), episodes: episodes.length,
              savedAt: episodes[0].savedAt,
            }
          }))
          if (active) setItems(groups.sort((a, b) => b.savedAt - a.savedAt))
        }
      } catch (reason) {
        if (active && reason.name !== 'AbortError') setError(reason.message || t('libraryCollection.failed'))
      } finally {
        if (active) setLoading(false)
      }
    }
    load()
    return () => {
      active = false
      pageGeneration.current += 1
      morePending.current = false
    }
  }, [section, purchased, token, accountId])

  useEffect(() => {
    if (!purchased || !readId || loading) return undefined
    const controller = new AbortController()
    let active = true
    const item = items.find(entry => String(entry.product_id) === String(readId)) || {}
    setReader({ loading: true, blob: null, url: '', title: item?.title || '', error: '' })
    if (!token || !accountId || !isActiveReaderSession(token)) {
      setReader({ loading: false, blob: null, url: '', title: '', error: t('libraryCollection.fileNotReady') })
      return undefined
    }

    async function openPdf() {
      try {
        const sourceUrl = String(item.pdf_file_url || '').trim()
        if (/^https?:\/\//i.test(sourceUrl) && item.pdf_is_private !== true && !item.pdf_removed_at) {
          if (active) setReader({ loading: false, blob: null, url: sourceUrl, title: item.title || 'PDF', error: '' })
          return
        }
        const response = await fetch(`${API_BASE_URL}/api/author-store/downloads/${encodeURIComponent(readId)}/pdf?mode=read`, {
          headers: { Authorization: `Bearer ${token}` }, cache: 'no-store', signal: controller.signal,
        })
        if (!response.ok) {
          if (response.status === 410) invalidatePurchasedPdfCache(token)
          const body = await response.json().catch(() => ({}))
          throw new Error(body.message || t('libraryCollection.fileNotReady'))
        }
        const pdf = await response.blob()
        if (!pdf.size || !pdf.type.toLowerCase().startsWith('application/pdf')) throw new Error(t('libraryCollection.fileNotReady'))
        if (active && isActiveReaderSession(token)) setReader({ loading: false, blob: pdf, url: '', title: item.title || 'PDF', error: '' })
      } catch (reason) {
        if (active && reason.name !== 'AbortError') setReader({ loading: false, blob: null, url: '', title: item.title || '', error: reason.message || t('libraryCollection.fileNotReady') })
      }
    }

    void openPdf()
    return () => {
      active = false
      controller.abort()
    }
  }, [purchased, readId, loading, items, token, accountId])

  async function loadMorePurchases() {
    if (!purchased || loading || !hasMore || !nextCursor ||
        morePending.current || !isActiveReaderSession(token)) return

    const generation = pageGeneration.current
    morePending.current = true
    setLoadingMore(true)
    setMoreError('')

    try {
      const data = await loadPurchasedPdfPage({
        apiBaseUrl: API_BASE_URL,
        accountId,
        token,
        cursor: nextCursor,
      })
      if (generation !== pageGeneration.current || !isActiveReaderSession(token)) return

      setItems(previous => {
        const map = new Map(previous.map(item => [String(item.product_id), item]))
        for (const item of data.downloads) map.set(String(item.product_id), item)
        return [...map.values()].filter(item => purchasedPdfRemainingDays(item) !== 0)
      })
      setNextCursor(data.next_cursor || null)
      setHasMore(data.has_more === true)
    } catch (reason) {
      if (generation === pageGeneration.current && reason?.name !== 'AbortError') {
        setMoreError(reason?.message || t('libraryCollection.failed'))
      }
    } finally {
      if (generation === pageGeneration.current) {
        morePending.current = false
        setLoadingMore(false)
      }
    }
  }

  const filtered = useMemo(() => {
    const visible = purchased
      ? items.filter(item => purchasedPdfRemainingDays(item) !== 0)
      : items
    if (filter === 'all') return visible
    return visible.filter(item => purchased ? accessType(item.access_rule) === filter : item.type === filter)
  }, [filter, items, purchased])
  const filters = purchased ? purchaseFilters : downloadFilters

  return (
    <div className="app-page min-h-screen pb-[88px]">
      <header className="app-nav sticky top-0 z-40 border-b border-[var(--shadow-border)]">
        <div className="flex h-14 items-center gap-3 px-4">
          <button type="button" onClick={() => navigate(readId ? `/library/collection/purchased${source ? `?${source.slice(0, -1)}` : ''}` : `/library?tab=downloads${source ? '&source=me' : ''}`)} aria-label={t('libraryCollection.back')} className="flex h-9 w-9 shrink-0 items-center justify-center text-[var(--shadow-text-primary)]"><ChevronLeft size={20} /></button>
          <h1 className="min-w-0 text-[16px] font-bold text-[var(--shadow-text-primary)]">{t(`libraryCollection.${purchased ? 'purchased' : 'downloads'}`)}</h1>
        </div>
      </header>
      <main className="mx-auto w-full max-w-[900px] px-4 pb-8 pt-5 sm:px-5">
        {readId ? (
          <section className="flex flex-col gap-3">
            <h2 className="text-[16px] font-bold text-[var(--shadow-text-primary)]">{reader.title || t('libraryCollection.purchased')}</h2>
            <PurchasedPdfProtectionNotice item={items.find(entry => String(entry.product_id) === String(readId))} />
            {reader.loading ? <p role="status" className="text-sm text-[var(--shadow-text-secondary)]">{t('libraryCollection.loading')}</p> : reader.error ? <p role="alert" className="text-sm text-[var(--shadow-warning)]">{reader.error}</p> : reader.blob || reader.url ? <WebPdfReader blob={reader.blob} url={reader.url} title={reader.title || 'PDF'} /> : null}
          </section>
        ) : <>
        <p className="text-[12px] text-[var(--shadow-text-secondary)]">{t(`libraryCollection.${purchased ? 'purchasedSubtitle' : 'downloadsSubtitle'}`)}</p>
        <div className="no-scrollbar mt-4 flex gap-2 overflow-x-auto pb-2">
          {filters.map((key) => <button key={key} type="button" onClick={() => setFilter(key)} aria-pressed={filter === key} className="shrink-0 rounded-full border px-4 py-2 text-[12px] font-semibold" style={{ background: filter === key ? 'var(--shadow-text-primary)' : 'var(--shadow-bg-soft)', color: filter === key ? 'var(--shadow-bg-page)' : 'var(--shadow-text-secondary)', borderColor: filter === key ? 'var(--shadow-text-primary)' : 'var(--shadow-border)' }}>{t(`libraryCollection.${key}`)}</button>)}
        </div>
        {loading ? <p role="status" className="mt-7 text-center text-sm text-[var(--shadow-text-secondary)]">{t('libraryCollection.loading')}</p> : error ? <p role="alert" className="mt-6 rounded-xl border border-[var(--shadow-border)] bg-[var(--shadow-bg-elevated)] p-5 text-sm text-[var(--shadow-text-secondary)]">{error}</p> : filtered.length ?
          <div className="mt-4 grid grid-cols-3 gap-x-3 gap-y-6 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6">
            {filtered.map((item) => purchased ? <PurchaseCard key={item.id} item={item} t={t} token={token} onRead={(id) => navigate(`/library/collection/purchased?${source}read=${encodeURIComponent(id)}`)} /> : <DownloadCard key={item.id} item={item} t={t} onOpen={() => navigate(`/library/manage/offline-downloads?storyId=${encodeURIComponent(item.id)}`)} />)}
          </div> : <div className="mt-5 flex flex-col items-center rounded-3xl border border-[var(--shadow-border)] bg-[var(--shadow-bg-elevated)] px-5 py-10 text-center text-[var(--shadow-text-secondary)]"><FolderOpen size={28} /><p className="mt-3 text-sm font-semibold">{t(`libraryCollection.${purchased ? 'noPurchases' : 'noDownloads'}`)}</p></div>}
        </>}
        {purchased && !readId && !loading && !error && hasMore && (
          <div className="mt-6 flex flex-col items-center gap-2">
            {moreError && <p role="alert" className="text-xs text-red-600">{moreError}</p>}
            <button
              type="button"
              onClick={loadMorePurchases}
              disabled={loadingMore}
              className="rounded-full border border-[var(--shadow-border)] px-6 py-2 text-sm text-[var(--shadow-text-primary)] disabled:opacity-50"
            >
              {loadingMore ? t('libraryCollection.loading') : t('libraryCollection.loadMore')}
            </button>
          </div>
        )}
      </main>
    </div>
  )
}

export function DiscoverPdfReaderPage() {
  const { productId } = useParams()
  const navigate = useNavigate()
  const location = useLocation()
  const { t } = useDisplayTranslation()
  const title = typeof location.state?.title === 'string' && location.state.title.trim()
    ? location.state.title.trim()
    : 'PDF'
  const token = getActiveReaderToken()
  const [reader, setReader] = useState({ loading: true, blob: null, error: '' })

  useEffect(() => {
    const controller = new AbortController()
    let active = true
    setReader({ loading: true, blob: null, error: '' })

    if (!productId || !token) {
      setReader({ loading: false, blob: null, error: token ? 'fileNotReady' : 'signIn' })
      return () => { controller.abort() }
    }

    async function openPdf() {
      try {
        const response = await fetch(`${API_BASE_URL}/api/author-store/downloads/${encodeURIComponent(productId)}/pdf?mode=read`, {
          headers: { Authorization: `Bearer ${token}` },
          cache: 'no-store',
          signal: controller.signal,
        })
        if (!response.ok) throw new Error('fileNotReady')
        const pdf = await response.blob()
        if (!pdf.size || !pdf.type.toLowerCase().startsWith('application/pdf')) throw new Error('fileNotReady')
        if (active) setReader({ loading: false, blob: pdf, error: '' })
      } catch (reason) {
        if (active && reason.name !== 'AbortError') {
          setReader({ loading: false, blob: null, error: 'fileNotReady' })
        }
      }
    }

    void openPdf()
    return () => {
      active = false
      controller.abort()
    }
  }, [productId, token])

  return (
    <div className="app-page min-h-screen pb-[88px]">
      <header className="app-nav sticky top-0 z-40 border-b border-[var(--shadow-border)]">
        <div className="flex h-14 items-center gap-3 px-4">
          <button
            type="button"
            onClick={() => navigate('/discover', { replace: true })}
            aria-label={t('libraryCollection.backToDiscover')}
            className="flex h-9 w-9 shrink-0 items-center justify-center text-[var(--shadow-text-primary)]"
          >
            <ChevronLeft size={20} />
          </button>
          <h1 className="min-w-0 flex-1 truncate text-[16px] font-bold text-[var(--shadow-text-primary)]">{title}</h1>
        </div>
      </header>
      <main className="mx-auto w-full max-w-[900px] px-4 pb-8 pt-5 sm:px-5">
        {reader.loading ? (
          <p role="status" className="text-sm text-[var(--shadow-text-secondary)]">{t('libraryCollection.loading')}</p>
        ) : reader.error ? (
          <p role="alert" className="text-sm text-[var(--shadow-warning)]">{t(`libraryCollection.${reader.error}`)}</p>
        ) : reader.blob ? (
          <WebPdfReader blob={reader.blob} title={title} />
        ) : null}
      </main>
    </div>
  )
}
