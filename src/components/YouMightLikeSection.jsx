import { useEffect, useMemo, useRef, useState } from 'react'
import { bindStoryExposure } from '../services/smartDistribution/exposureBinding.js'
import {
  trackDistributionExposure,
  trackDistributionClick,
} from '../services/smartDistribution/distributionTrackingAdapter.js'
import { Link } from 'react-router-dom'
import { useDisplayTranslation } from '../utils/displayLanguage'
import { registerTranslationNamespace } from '../i18n/registerTranslations'
import {
  addStoryLanguageParam,
  getStoryLanguageId,
} from '../utils/storyLanguage'
import {
  getHomeCacheKey,
  loadHomeCache,
  saveHomeCache,
} from '../utils/homeDataCache'
import { fetchDistributionPool } from '../services/smartDistribution/distributionApi.js'
import { rankDistributionPool } from '../services/smartDistribution/rankDistributionPool.js'
import {
  createDistributionReservations,
} from '../services/smartDistribution/distributionReservations.js'
import { getActiveReaderToken, getReaderSessionIdentity } from '../utils/readerActiveAccount'

registerTranslationNamespace('youMightLikeSection', {
  en: {
    title: 'You Might Like',
    viewAll: 'View all You Might Like',
    untitledStory: 'Untitled Story',
    nameBook: 'Name Book',
    recommended: 'Recommended',
    loadMore: 'Load More',
    empty: 'No recommendations available right now.',
  },
  km: {
    title: 'រឿងដែលអ្នកអាចចូលចិត្ត',
    viewAll: 'មើលរឿងដែលអ្នកអាចចូលចិត្តទាំងអស់',
    untitledStory: 'រឿងគ្មានចំណងជើង',
    nameBook: 'សៀវភៅគ្មានឈ្មោះ',
    recommended: 'ណែនាំសម្រាប់អ្នក',
    loadMore: 'បង្ហាញបន្ថែម',
    empty: 'មិនទាន់មានរឿងណែនាំនៅឡើយទេ។',
  },
  zh: {
    title: '猜你喜欢',
    viewAll: '查看全部猜你喜欢',
    untitledStory: '无标题故事',
    nameBook: '未命名书籍',
    recommended: '推荐',
    loadMore: '加载更多',
    empty: '暂无推荐作品。',
  },
  ja: {
    title: 'あなたへのおすすめ',
    viewAll: 'おすすめをすべて見る',
    untitledStory: '無題のストーリー',
    nameBook: '無題の本',
    recommended: 'おすすめ',
    loadMore: 'もっと見る',
    empty: '現在おすすめ作品はありません。',
  },
  ko: {
    title: '추천 작품',
    viewAll: '추천 작품 모두 보기',
    untitledStory: '제목 없는 스토리',
    nameBook: '제목 없는 책',
    recommended: '추천',
    loadMore: '더 보기',
    empty: '현재 추천 작품이 없습니다.',
  },
})

const API_BASE_URL =
  window.location.hostname === 'localhost' ||
  window.location.hostname === '127.0.0.1'
    ? 'http://localhost:5000'
    : 'https://shadow-backend-kucw.onrender.com'

const YOU_MIGHT_LIKE_CACHE_MAX_AGE_MS = 6 * 60 * 60 * 1000
const YOU_MIGHT_LIKE_ROTATION_MS = 60 * 60 * 1000
const YOU_MIGHT_LIKE_POOL_SIZE = 100
const YOU_MIGHT_LIKE_DISPLAY_SIZE = 100
const PAGE_SIZE = 9
const AUTO_SHOW_MAX = 27
function getFallbackCover(index = 0) {
  return `/assets/YouMightLike/YouMightLike ${(index % 6) + 1}.jpg`
}

function getFirstDifferentTag(mainGenre, tags = []) {
  const genre = String(mainGenre || '').trim().toLowerCase()
  const normalizedTags = Array.isArray(tags) ? tags : []

  return (
    normalizedTags
      .map((tag) => String(tag || '').trim())
      .find((tag) => tag && tag.toLowerCase() !== genre) || ''
  )
}

function getTimestamp(value) {
  const time = value ? new Date(value).getTime() : 0
  return Number.isFinite(time) ? time : 0
}

function hashSeed(value) {
  const text = String(value || '')
  let hash = 2166136261

  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index)
    hash = Math.imul(hash, 16777619)
  }

  return hash >>> 0
}

function createSeededRandom(seedValue) {
  let seed = hashSeed(seedValue)

  return () => {
    seed += 0x6d2b79f5
    let value = seed
    value = Math.imul(value ^ (value >>> 15), value | 1)
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61)
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296
  }
}

function shuffleWithSeed(items, seedValue) {
  const result = [...items]
  const random = createSeededRandom(seedValue)

  for (let index = result.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(random() * (index + 1))
    const current = result[index]
    result[index] = result[swapIndex]
    result[swapIndex] = current
  }

  return result
}

function getRotationSlot() {
  return Math.floor(Date.now() / YOU_MIGHT_LIKE_ROTATION_MS)
}

const fallbackBooks = Array.from({ length: PAGE_SIZE }).map((_, index) => ({
  id: 900 + index,
  title: '',
  titleKey: 'nameBook',
  cover: getFallbackCover(index),
  genre: '',
  genreKey: 'recommended',
  firstTag: '',
  totalViews: 0,
  totalLikes: 0,
  createdAt: 0,
  updatedAt: 0,
  storyStatus: 'New',
}))

function normalizeStory(story, index = 0) {
  return {
    id: story.id,
    title: story.title || '',
    cover: story.cover_url || getFallbackCover(index),
    genre: String(story.main_genre || '').trim(),
    firstTag: getFirstDifferentTag(story.main_genre, story.tags),
    totalViews: Number(story.total_views || 0),
    totalLikes: Number(story.total_likes || 0),
    createdAt: getTimestamp(story.created_at),
    updatedAt: getTimestamp(story.updated_at),
    storyStatus: String(story.story_status || '').trim(),
  }
}

function buildHourlySelection(pool, rotationSlot, storyType = '') {
  if (!Array.isArray(pool) || !pool.length) return []

  const uniquePool = []
  const seenIds = new Set()

  for (const story of pool) {
    const id = String(story?.id || '')
    if (!id || seenIds.has(id)) continue
    seenIds.add(id)
    uniquePool.push(story)
  }

  if (uniquePool.length <= YOU_MIGHT_LIKE_DISPLAY_SIZE) {
    return shuffleWithSeed(
      uniquePool,
      `${rotationSlot}-${storyType}-small`
    )
  }

  const updatedCandidates = [...uniquePool]
    .sort((a, b) => b.updatedAt - a.updatedAt)
    .slice(0, 24)

  const popularCandidates = [...uniquePool]
    .sort((a, b) => {
      if (b.totalLikes !== a.totalLikes) {
        return b.totalLikes - a.totalLikes
      }

      if (b.totalViews !== a.totalViews) {
        return b.totalViews - a.totalViews
      }

      return b.updatedAt - a.updatedAt
    })
    .slice(0, 24)

  const newCandidates = [...uniquePool]
    .sort((a, b) => b.createdAt - a.createdAt)
    .slice(0, 24)

  const hiddenCandidates = [...uniquePool]
    .sort((a, b) => {
      if (a.totalViews !== b.totalViews) {
        return a.totalViews - b.totalViews
      }

      if (b.totalLikes !== a.totalLikes) {
        return b.totalLikes - a.totalLikes
      }

      return b.updatedAt - a.updatedAt
    })
    .slice(0, 24)

  const completedCandidates = uniquePool.filter(
    (story) =>
      String(story.storyStatus || '').trim().toLowerCase() ===
      'completed'
  )

  const picked = []
  const pickedIds = new Set()

  function addFrom(candidates, count, label) {
    const available = candidates.filter(
      (story) => !pickedIds.has(String(story.id))
    )

    const shuffled = shuffleWithSeed(
      available,
      `${rotationSlot}-${storyType}-${label}`
    )

    for (const story of shuffled.slice(0, count)) {
      picked.push(story)
      pickedIds.add(String(story.id))
    }
  }

  addFrom(updatedCandidates, 4, 'updated')
  addFrom(popularCandidates, 3, 'popular')
  addFrom(newCandidates, 2, 'new')
  addFrom(hiddenCandidates, 2, 'hidden')
  addFrom(completedCandidates, 1, 'completed')

  if (picked.length < YOU_MIGHT_LIKE_DISPLAY_SIZE) {
    addFrom(
      uniquePool,
      YOU_MIGHT_LIKE_DISPLAY_SIZE - picked.length,
      'fallback'
    )
  }

  return shuffleWithSeed(
    picked.slice(0, YOU_MIGHT_LIKE_DISPLAY_SIZE),
    `${rotationSlot}-${storyType}-final`
  )
}
let temporaryDistributionScope = ''

function getDistributionScope() {
  try {
    const key = 'shadow_anonymous_visitor_id'
    let id = localStorage.getItem(key)

    if (!id) {
      id = `visitor-${globalThis.crypto?.randomUUID?.() ||
        `${Date.now()}-${Math.random().toString(36).slice(2)}`}`

      localStorage.setItem(key, id)
    }

    return id
  } catch {
    if (!temporaryDistributionScope) {
      temporaryDistributionScope = `visitor-${Date.now()}-${Math.random()}`
    }

    return temporaryDistributionScope
  }
}

function BookCard({ book, t, scope, cycleId }) {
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
  const displayTitle =
    book.title ||
    t(
      `youMightLikeSection.${book.titleKey || 'untitledStory'}`
    )
  const fallbackGenre = book.genreKey
    ? t(`youMightLikeSection.${book.genreKey}`)
    : t('youMightLikeSection.recommended')
  const displayMeta =
    [book.genre, book.firstTag].filter(Boolean).join(' / ') ||
    fallbackGenre

  return (
      <Link
      to={`/story/${book.id}`}
      state={{ sectionRank: 'you_might_like' }}
      onClick={() => {
        trackDistributionClick({
          storyId: book.id,
          cycleId,
          section: 'you_might_like',
        })
      }}
      className="group block min-w-0"
    >
      <div
  ref={exposureRef}
  className="overflow-hidden rounded-[8px] bg-[var(--shadow-bg-soft)] shadow-sm"
>
        <div className="relative aspect-[2/3] overflow-hidden rounded-[8px]">
          <img
            src={book.cover}
            alt={displayTitle}
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.04]"
            loading="lazy"
            decoding="async"
            onError={(event) => {
              event.currentTarget.src =
                '/assets/YouMightLike/YouMightLike 1.jpg'
            }}
          />
        </div>
      </div>

      <div className="pt-2.5 sm:pt-3">
        <h3 className="block w-full max-w-full overflow-hidden text-ellipsis whitespace-nowrap text-[14px] font-[640] leading-[20px] text-[var(--shadow-text-primary)]">
          {displayTitle}
        </h3>

        <p className="mt-1 min-h-[17px] truncate text-[11.5px] font-normal text-[var(--shadow-text-tertiary)]">
          {displayMeta}
        </p>
      </div>
    </Link>
  )
}

function LoadingGrid({ t }) {
  return (
    <section className="px-4 sm:px-5 lg:px-6">
      <div className="mx-auto max-w-7xl">
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="text-[20px] lg:text-[21px]">
  <i className="fa-solid fa-face-smile text-[#F59E0B]" aria-hidden="true" />
</span>
            <h2 className="text-[18px] font-extrabold tracking-tight text-[var(--shadow-text-primary)] lg:text-[19px]">
              {t('youMightLikeSection.title')}
            </h2>
          </div>

          <Link
            to="/you-might-like"
            className="flex h-8 w-8 items-center justify-end rounded-full transition-colors hover:bg-[var(--shadow-bg-hover)]"
            aria-label={t('youMightLikeSection.viewAll')}
          >
            <i className="fas fa-chevron-right text-[15px] text-[var(--shadow-text-secondary)] lg:text-[16px]" />
          </Link>
        </div>

        <div className="grid grid-cols-2 gap-x-3 gap-y-5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 lg:gap-x-3 lg:gap-y-6">
          {Array.from({ length: PAGE_SIZE }).map((_, index) => (
            <div key={index}>
              <div className="aspect-[2/3] animate-pulse rounded-[8px] bg-[var(--shadow-bg-soft)]" />
              <div className="mt-3 h-4 animate-pulse rounded-full bg-[var(--shadow-bg-soft)]" />
              <div className="mt-2 h-3 w-2/3 animate-pulse rounded-full bg-[var(--shadow-bg-soft)]" />
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

const EMPTY_RESERVED_STORY_IDS = Object.freeze([])

export default function YouMightLikeSection({
  storyType = '',
  reservedStoryIds = EMPTY_RESERVED_STORY_IDS,
}) {
  const { t } = useDisplayTranslation()
  const [realBooks, setRealBooks] = useState([])
  const [loading, setLoading] = useState(true)
  const [rotationSlot, setRotationSlot] = useState(getRotationSlot)
  const [scope] = useState(getDistributionScope)
  const [language, setLanguage] = useState(getStoryLanguageId)
  const [loadedScope, setLoadedScope] = useState(null)
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE)
  const loadMoreRef = useRef(null)

const checkReaderLogin = () =>
  Boolean(getReaderSessionIdentity(getActiveReaderToken()))

const [isLoggedIn, setIsLoggedIn] = useState(checkReaderLogin)

useEffect(() => {
  const syncLogin = () => {
    const loggedIn = checkReaderLogin()
    setIsLoggedIn(loggedIn)

    if (!loggedIn) {
      setVisibleCount(count => Math.min(count, AUTO_SHOW_MAX))
    }
  }

  window.addEventListener('storage', syncLogin)
  window.addEventListener('focus', syncLogin)

  const timer = window.setInterval(syncLogin, 2000)

  return () => {
    window.removeEventListener('storage', syncLogin)
    window.removeEventListener('focus', syncLogin)
    window.clearInterval(timer)
  }
}, [])

const displayLimit = isLoggedIn ? 100 : 27

  const normalizedStoryType = String(storyType || '')
    .trim()
    .toLowerCase()

  useEffect(() => {
    const intervalId = window.setInterval(() => {
      setRotationSlot(getRotationSlot())
    }, 60 * 1000)

    return () => {
      window.clearInterval(intervalId)
    }
  }, [])

  useEffect(() => {
    const updateLanguage = () => setLanguage(getStoryLanguageId())
    window.addEventListener('shadow:story-language-initialized', updateLanguage)
    return () => window.removeEventListener('shadow:story-language-initialized', updateLanguage)
  }, [])

  const poolScope = JSON.stringify([language, normalizedStoryType])

  useEffect(() => {
    let ignore = false
    setRealBooks([])
    setLoading(true)

    async function loadYouMightLike() {
      const cacheKey = getHomeCacheKey({
        section: 'stories',
        language,
        params: {
          home_section: 'you-might-like',
          sort: 'updated',
          limit: YOU_MIGHT_LIKE_POOL_SIZE,
          story_type: normalizedStoryType || 'all',
          schema: 6,
        },
      })

      const cached = await loadHomeCache(cacheKey, {
        maxAgeMs: YOU_MIGHT_LIKE_CACHE_MAX_AGE_MS,
        allowExpired: true,
      }).catch(() => null)

      const hasCachedBooks =
        Array.isArray(cached?.data) && cached.data.length > 0

      if (hasCachedBooks && !ignore) {
        setRealBooks(cached.data)
        setLoadedScope(poolScope)
        setLoading(false)
      }

      if (cached?.isFresh && hasCachedBooks) {
        return
      }

      try {
        if (!hasCachedBooks && !ignore) {
          setLoading(true)
        }

        const storyTypeQuery = normalizedStoryType
          ? `&story_type=${encodeURIComponent(normalizedStoryType)}`
          : ''

       const data = {
  stories: await fetchDistributionPool({
    storyType: normalizedStoryType,
    limit: YOU_MIGHT_LIKE_POOL_SIZE,
  }),
}

        const nextBooks = (data.stories || [])
          .filter(
            (story) =>
              !normalizedStoryType ||
              String(story?.story_type || '')
                .trim()
                .toLowerCase() === normalizedStoryType
          )
          .filter(
            (story) =>
              !normalizedStoryType ||
              Boolean(String(story?.cover_url || '').trim())
          )

        if (ignore) return

        if (!nextBooks.length && hasCachedBooks) return
        setRealBooks(nextBooks)
        setLoadedScope(poolScope)

        await saveHomeCache(cacheKey, nextBooks, {
          maxAgeMs: YOU_MIGHT_LIKE_CACHE_MAX_AGE_MS,
        })
      } catch (error) {
        console.error(
          'YouMightLikeSection fetch error:',
          error
        )

        if (!ignore && !hasCachedBooks) {
          setRealBooks([])
        }
      } finally {
        if (!ignore) {
          setLoading(false)
        }
      }
    }

    loadYouMightLike()

    return () => {
      ignore = true
    }
  }, [normalizedStoryType, language, poolScope])

  const books = useMemo(() => {
  if (
    loadedScope !== poolScope ||
    !realBooks.length
  ) return []

  const reservations = createDistributionReservations(
    reservedStoryIds
  )

  const availableBooks = realBooks.filter((story) => {
    const id = String(
      story?.id ?? story?.story_id ?? ''
    )

    return id && !reservations.ids.has(id)
  })

  if (!availableBooks.length) return []

  try {
    return rankDistributionPool(availableBooks, {
      scope,
      reserved: new Set(reservations.ids),
      limit: YOU_MIGHT_LIKE_DISPLAY_SIZE,
    }).slice(0, YOU_MIGHT_LIKE_DISPLAY_SIZE).map(normalizeStory)
  } catch (error) {
    console.error(
      'YouMightLikeSection ranking error:',
      error
    )

    const fallback = buildHourlySelection(
      availableBooks.map(normalizeStory),
      rotationSlot,
      normalizedStoryType
    )

    return reservations.reserve(
      fallback,
      YOU_MIGHT_LIKE_DISPLAY_SIZE
    )
  }
}, [
  scope,
  loadedScope,
  poolScope,
  normalizedStoryType,
  realBooks,
  rotationSlot,
  reservedStoryIds,
])

  useEffect(() => {
    setVisibleCount(PAGE_SIZE)
  }, [poolScope])

  useEffect(() => {
    const target = loadMoreRef.current
    if (!target || loading || visibleCount >= AUTO_SHOW_MAX ||
        visibleCount >= books.length || typeof IntersectionObserver === 'undefined') return
    let active = true
    const observer = new IntersectionObserver(([entry]) => {
      if (!active || !entry?.isIntersecting) return
      active = false
      observer.disconnect()
      setVisibleCount(count => Math.min(count + PAGE_SIZE, AUTO_SHOW_MAX, books.length))
    }, { rootMargin: '150px' })
    observer.observe(target)
    return () => { active = false; observer.disconnect() }
  }, [visibleCount, books.length, loading, poolScope])

  if (loading || (realBooks.length > 0 && loadedScope !== poolScope)) {
    return <LoadingGrid t={t} />
  }

  return (
    <section className="px-4 sm:px-5 lg:px-6">
      <div className="mx-auto max-w-7xl">
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="text-[20px] lg:text-[21px]">
  <i className="fa-solid fa-face-smile text-[#F59E0B]" aria-hidden="true" />
</span>

            <h2 className="text-[18px] font-extrabold tracking-tight text-[var(--shadow-text-primary)] lg:text-[19px]">
              {t('youMightLikeSection.title')}
            </h2>
          </div>

          <Link
            to="/you-might-like"
            className="flex h-8 w-8 items-center justify-end rounded-full transition-colors hover:bg-[var(--shadow-bg-soft)]"
            aria-label={t('youMightLikeSection.viewAll')}
          >
            <i className="fas fa-chevron-right text-[15px] text-[var(--shadow-text-secondary)] lg:text-[16px]" />
          </Link>
        </div>

        <div className="grid grid-cols-2 gap-x-3 gap-y-5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 lg:gap-x-3 lg:gap-y-6">
          {books.slice(0, Math.min(visibleCount, displayLimit)).map((book) => (
            <BookCard
              key={book.id}
              book={book}
              t={t}
              scope={scope}
              cycleId={String(rotationSlot)}
            />
          ))}
        </div>
        {!books.length && (
          <p className="py-5 text-center text-sm text-[var(--shadow-text-secondary)]">
            {t('youMightLikeSection.empty')}
          </p>
        )}
        {visibleCount < Math.min(books.length, displayLimit) && (
          <div ref={loadMoreRef} className="mt-6 flex justify-center">
            {(isLoggedIn && (visibleCount >= AUTO_SHOW_MAX || typeof IntersectionObserver === 'undefined')) ? (
              <button type="button"
                onClick={() => {
  if (!checkReaderLogin()) return

  setVisibleCount(count =>
    Math.min(count + PAGE_SIZE, books.length, 100)
  )
}}
                className="rounded-lg border border-[var(--shadow-border)] px-6 py-2 text-sm text-[var(--shadow-text-primary)]">
                {t('youMightLikeSection.loadMore')}
              </button>
            ) : <div className="h-2" aria-hidden="true" />}
          </div>
        )}
      </div>
    </section>
  )
}
