import {
  useEffect,
  useRef,
  useState,
} from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { addStoryLanguageParam, getStoryLanguageId } from '../utils/storyLanguage'
import { getHomeCacheKey, loadHomeCache, saveHomeCache } from '../utils/homeDataCache'
import { useDisplayTranslation } from '../utils/displayLanguage'
import { registerTranslationNamespace } from '../i18n/registerTranslations'
import { fetchDistributionPool } from '../services/smartDistribution/distributionApi.js'
import { rankDistributionPool } from '../services/smartDistribution/rankDistributionPool.js'
import { getDistributionScope } from '../services/smartDistribution/distributionScope.js'
import { bindStoryExposure } from '../services/smartDistribution/exposureBinding.js'
import {
  trackDistributionExposure,
  trackDistributionClick,
} from '../services/smartDistribution/distributionTrackingAdapter.js'

registerTranslationNamespace('youMightLikePage', {
  en: {
    loadFailed: 'Failed to load recommendations',
    goBack: 'Go back',
    title: 'You Might Like',
    refresh: 'Refresh',
    noRecommendations: 'No recommendations yet',
    untitledStory: 'Untitled Story',
    episodeCount: 'Ep {{count}}',
  },
  km: {
    loadFailed: 'មិនអាចផ្ទុករឿងណែនាំបានទេ',
    goBack: 'ត្រឡប់ក្រោយ',
    title: 'រឿងដែលអ្នកអាចចូលចិត្ត',
    refresh: 'ផ្ទុកឡើងវិញ',
    noRecommendations: 'មិនទាន់មានរឿងណែនាំទេ',
    untitledStory: 'រឿងគ្មានចំណងជើង',
    episodeCount: 'ភាគ {{count}}',
  },
  zh: {
    loadFailed: '无法加载推荐内容',
    goBack: '返回',
    title: '猜你喜欢',
    refresh: '刷新',
    noRecommendations: '暂无推荐内容',
    untitledStory: '无标题故事',
    episodeCount: '第 {{count}} 集',
  },
  ja: {
    loadFailed: 'おすすめを読み込めませんでした',
    goBack: '戻る',
    title: 'あなたへのおすすめ',
    refresh: '更新',
    noRecommendations: 'おすすめはまだありません',
    untitledStory: '無題のストーリー',
    episodeCount: '全 {{count}} 話',
  },
  ko: {
    loadFailed: '추천 작품을 불러오지 못했습니다',
    goBack: '뒤로 가기',
    title: '추천 작품',
    refresh: '새로고침',
    noRecommendations: '아직 추천 작품이 없습니다',
    untitledStory: '제목 없는 스토리',
    episodeCount: '총 {{count}}화',
  },
})

const API_BASE_URL =
  window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1'
    ? 'http://localhost:5000'
    : 'https://shadow-backend-kucw.onrender.com'

const YOU_MIGHT_LIKE_PAGE_CACHE_MAX_AGE_MS = 6 * 60 * 60 * 1000

function formatCompactNumber(value) {
  const number = Number(value || 0)
  if (!Number.isFinite(number)) return '0'
  if (number >= 1000000) return `${(number / 1000000).toFixed(number >= 10000000 ? 0 : 1)}M`
  if (number >= 1000) return `${(number / 1000).toFixed(number >= 10000 ? 0 : 1)}k`
  return String(number)
}

function normalizeStory(story, index = 0) {
  return {
    id: story.id,
    title: story.title || 'Untitled Story',
    cover: story.cover_url || `/assets/YouMightLike/YouMightLike ${Math.min(index + 1, 6)}.jpg`,
    likes: formatCompactNumber(story.total_likes),
    episodes: `Ep ${Number(story.total_episodes || 0)}`,
    isAdult: Boolean(story.is_adult),
  }
}

function getEpisodeCount(value) {
  const match = String(value || '').match(/\d+/)
  return match ? Number(match[0]) : 0
}

function BookCard({ book, scope, cycleId }) {
  const { t } = useDisplayTranslation()
  const exposureRef = useRef(null)

  useEffect(() => {
    return bindStoryExposure(exposureRef.current, {
      scope,
      storyId: book.id,
      cycleId,
      onExposure: ({ storyId, exposureId }) => {
        trackDistributionExposure({
          storyId,
          exposureId,
          section: 'you_might_like',
        })
      },
    })
  }, [scope, book.id, cycleId])
  const title =
    book.title === 'Untitled Story' || !book.title
      ? t('youMightLikePage.untitledStory')
      : book.title
  const episodeCount = getEpisodeCount(book.episodes)

  return (
    <Link
  to={`/story/${book.id}`}
  state={{ sectionRank: 'you_might_like' }}
  className="group block"
  onClick={() => {
    try {
      trackDistributionClick({
        storyId: book.id,
        cycleId,
        section: 'you_might_like',
      })
    } catch {}
  }}
>
  <div
    ref={exposureRef}
    className="relative aspect-[2/3] overflow-hidden rounded-2xl bg-gray-100 shadow-sm dark:bg-[var(--shadow-bg-elevated)]"
  >
        <img
          src={book.cover}
          alt={title}
          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.04]"
          loading="lazy"
          onError={(event) => {
            event.currentTarget.src = '/assets/YouMightLike/YouMightLike 1.jpg'
          }}
        />
        {book.isAdult ? (
          <div className="absolute bottom-2 left-2 rounded-full bg-[#fff1f1] px-2.5 py-1 text-[10px] font-extrabold text-[#e5484d] dark:bg-red-400/15 dark:text-red-300">
            18+
          </div>
        ) : null}
      </div>

      <h3 className="mt-3 line-clamp-2 min-h-[42px] text-[15px] font-bold leading-[21px] tracking-tight text-neutral-900 dark:text-[var(--shadow-text-primary)]">
        {title}
      </h3>

      <div className="mt-2 flex items-center gap-3 text-[13px] text-gray-600 dark:text-[var(--shadow-text-secondary)]">
        <div className="flex items-center gap-1">
          <i className="fas fa-heart text-[12px] text-red-500" />
          <span className="font-medium">{book.likes}</span>
        </div>
        <div className="flex items-center gap-1">
          <i className="fas fa-list text-[12px]" />
          <span className="font-medium">
            {t('youMightLikePage.episodeCount', { count: episodeCount })}
          </span>
        </div>
      </div>
    </Link>
  )
}

function LoadingGrid() {
  return (
    <div className="grid grid-cols-3 gap-x-4 gap-y-6 lg:grid-cols-6">
      {Array.from({ length: 18 }).map((_, index) => (
        <div key={index}>
          <div className="aspect-[2/3] animate-pulse rounded-2xl bg-gray-100 dark:bg-[var(--shadow-bg-elevated)]" />
          <div className="mt-3 h-4 animate-pulse rounded-full bg-gray-100 dark:bg-[var(--shadow-bg-elevated)]" />
          <div className="mt-2 h-3 w-2/3 animate-pulse rounded-full bg-gray-100 dark:bg-[var(--shadow-bg-elevated)]" />
        </div>
      ))}
    </div>
  )
}

export default function YouMightLikePage() {
  const navigate = useNavigate()
  const { t } = useDisplayTranslation()
  const [books, setBooks] = useState([])
  const [loading, setLoading] = useState(true)
  const [message, setMessage] = useState('')
  const [scope] = useState(getDistributionScope)
  const [language, setLanguage] = useState(getStoryLanguageId)
  const [loadedLanguage, setLoadedLanguage] = useState(null)
  const [cycleId, setCycleId] = useState(() =>
    String(Math.floor(Date.now() / 3600000))
  )
  const requestVersionRef = useRef(0)
  const pendingRequestRef = useRef(null)

  async function fetchBooks({ force = false } = {}) {
    const requestLanguage = getStoryLanguageId()
    if (pendingRequestRef.current?.language === requestLanguage) return

    const requestVersion = ++requestVersionRef.current
    pendingRequestRef.current = { language: requestLanguage, version: requestVersion }
    const isCurrent = () =>
      requestVersionRef.current === requestVersion &&
      getStoryLanguageId() === requestLanguage

    let hasCachedBooks = false
    function applyPool(rows) {
      if (!isCurrent()) return
      setBooks(rankDistributionPool(rows, { scope, limit: 48 }).map(normalizeStory))
      setLoadedLanguage(requestLanguage)
      setCycleId(String(Math.floor(Date.now() / 3600000)))
    }

    try {
      setLoading(true)
      setMessage('')
      const cacheKey = getHomeCacheKey({
        section: 'stories',
        language: requestLanguage,
        params: {
          page: 'you-might-like',
          sort: 'popular',
          limit: 72,
          schema: 4,
        },
      })
      let cached = null
      try {
        cached = await loadHomeCache(cacheKey, {
          maxAgeMs: YOU_MIGHT_LIKE_PAGE_CACHE_MAX_AGE_MS,
          allowExpired: true,
        })
      } catch (error) {
        console.warn('YouMightLikePage cache read error:', error)
      }
      if (!isCurrent()) return
      hasCachedBooks = Array.isArray(cached?.data) && cached.data.length > 0
      if (hasCachedBooks) {
        applyPool(cached.data)
        setLoading(false)
      }
      if (!force && cached?.isFresh && hasCachedBooks) return

      const rows = await fetchDistributionPool({ storyType: '', limit: 72 })
      if (!isCurrent()) return
      const nextPool = rows.filter((story) => Boolean(story?.id))
      applyPool(nextPool)
      try {
        await saveHomeCache(cacheKey, nextPool, {
          maxAgeMs: YOU_MIGHT_LIKE_PAGE_CACHE_MAX_AGE_MS,
        })
      } catch (error) {
        console.warn('YouMightLikePage cache write error:', error)
      }
    } catch (error) {
      if (!isCurrent()) return
      console.error('YouMightLikePage fetch error:', error)
      if (!hasCachedBooks) {
        setBooks([])
        setLoadedLanguage(requestLanguage)
      }
      setMessage(error?.message || t('youMightLikePage.loadFailed'))
    } finally {
      if (pendingRequestRef.current?.version === requestVersion) {
        pendingRequestRef.current = null
      }
      if (isCurrent()) setLoading(false)
    }
  }

  useEffect(() => {
    const updateLanguage = () => setLanguage(getStoryLanguageId())
    window.addEventListener('shadow:story-language-initialized', updateLanguage)
    return () => window.removeEventListener('shadow:story-language-initialized', updateLanguage)
  }, [])

  useEffect(() => {
    setBooks([])
    setLoadedLanguage(null)
    setLoading(true)
    void fetchBooks()
    return () => {
      requestVersionRef.current += 1
      pendingRequestRef.current = null
    }
  }, [language])

  return (
    <div className="app-page min-h-screen bg-white pb-24 dark:bg-[var(--shadow-bg-page)]">
      <header className="sticky top-0 z-40 border-b border-gray-100 bg-white shadow-sm dark:border-[var(--shadow-border)] dark:bg-[var(--shadow-nav-bg)] dark:shadow-none">
        <div className="flex h-14 items-center gap-3 px-4">
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="flex h-9 w-9 items-center justify-center rounded-full transition-colors hover:bg-gray-100 dark:hover:bg-[var(--shadow-bg-hover)]"
            aria-label={t('youMightLikePage.goBack')}
          >
            <i className="fas fa-chevron-left text-[18px] text-gray-700 dark:text-[var(--shadow-text-primary)]" />
          </button>

          <div className="flex min-w-0 flex-1 items-center gap-2">
            <span className="text-[20px] lg:text-[21px]">🙂</span>
            <h1 className="line-clamp-1 text-[18px] font-extrabold tracking-tight text-neutral-900 dark:text-[var(--shadow-text-primary)] lg:text-[19px]">
              {t('youMightLikePage.title')}
            </h1>
          </div>

          <button
            type="button"
            onClick={() => fetchBooks({ force: true })}
            className="flex h-9 w-9 items-center justify-center rounded-full text-gray-700 transition-colors hover:bg-gray-100 dark:text-[var(--shadow-text-primary)] dark:hover:bg-[var(--shadow-bg-hover)]"
            aria-label={t('youMightLikePage.refresh')}
          >
            <i className="fa-solid fa-rotate-right text-[15px]" />
          </button>
        </div>
      </header>

      <main className="px-4 pt-4 sm:px-5 lg:px-6">
        {message ? (
          <div className="mb-4 rounded-2xl bg-red-50 px-4 py-3 text-[13px] font-medium text-red-600 dark:bg-red-400/10 dark:text-red-300">
            {message}
          </div>
        ) : null}

        {loading || loadedLanguage !== language ? (
          <LoadingGrid />
        ) : books.length ? (
          <div className="grid grid-cols-3 gap-x-4 gap-y-6 lg:grid-cols-6">
            {books.map((book) => (
              <BookCard key={book.id} book={book} scope={scope} cycleId={cycleId} />
            ))}
          </div>
        ) : (
          <div className="rounded-2xl bg-gray-50 px-5 py-12 text-center dark:bg-[var(--shadow-bg-surface)] dark:ring-1 dark:ring-[var(--shadow-border)]">
            <div className="text-[16px] font-bold text-neutral-900 dark:text-[var(--shadow-text-primary)]">
              {t('youMightLikePage.noRecommendations')}
            </div>
            <button
              type="button"
              onClick={() => fetchBooks({ force: true })}
              className="mt-4 rounded-full bg-neutral-950 px-5 py-2.5 text-[13px] font-bold text-white dark:bg-white dark:text-[#111827]"
            >
              {t('youMightLikePage.refresh')}
            </button>
          </div>
        )}
      </main>
    </div>
  )
}
