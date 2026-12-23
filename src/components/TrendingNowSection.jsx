import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useDisplayTranslation } from '../utils/displayLanguage'
import { registerTranslationNamespace } from '../i18n/registerTranslations'
import useStoryLanguageId from '../hooks/useStoryLanguageId'
import {
  getHomeCacheKey,
  loadHomeCache,
  saveHomeCache,
} from '../utils/homeDataCache'
import RecoverableImage from './common/RecoverableImage'


registerTranslationNamespace('trendingNowSection', {
  en: {
    title: 'Trending Now',
    trendingStory: 'Trending Story',
    untitledStory: 'Untitled Story',
    romance: 'Romance',
    fantasy: 'Fantasy',
  },
  km: {
    title: 'កំពុងពេញនិយម',
    trendingStory: 'រឿងកំពុងពេញនិយម',
    untitledStory: 'រឿងគ្មានចំណងជើង',
    romance: 'មនោសញ្ចេតនា',
    fantasy: 'រឿងស្រមើស្រមៃ',
  },
  zh: {
    title: '热门趋势',
    trendingStory: '热门故事',
    untitledStory: '无标题故事',
    romance: '爱情',
    fantasy: '奇幻',
  },
  ja: {
    title: 'トレンド',
    trendingStory: 'トレンド作品',
    untitledStory: '無題のストーリー',
    romance: 'ロマンス',
    fantasy: 'ファンタジー',
  },
  ko: {
    title: '인기 급상승',
    trendingStory: '인기 스토리',
    untitledStory: '제목 없는 스토리',
    romance: '로맨스',
    fantasy: '판타지',
  },
})

const API_BASE_URL =
  import.meta.env.VITE_API_URL ||
  (window.location.hostname === 'localhost' ||
  window.location.hostname === '127.0.0.1'
    ? 'http://localhost:5000'
    : 'https://shadow-backend-kucw.onrender.com')

const HOME_STORY_CACHE_MAX_AGE_MS = 6 * 60 * 60 * 1000

function getTrendingDay() {
  return new Date(Date.now() + 7 * 3600000)
    .toISOString()
    .slice(0, 10)
}

const STORY_LANGUAGE_LABELS = Object.freeze({
  km: 'Khmer',
  en: 'English',
  zh: 'Chinese',
  ja: 'Japanese',
  ko: 'Korean',
})

function normalizeStory(story, index = 0) {
  return {
    id: story.id,
    title: story.title || '',
    image:
      story.cover_url ||
      story.landscape_thumbnail_url ||
      `/assets/New Arrival/New Arrival ${Math.min(index + 1, 18)}.jpg`,
    genre: story.main_genre || '',
    isAdult: Boolean(story.is_adult),
  }
}

function TrendingBookCard({ book, onOpen, t }) {
  const displayTitle =
    book.title ||
    t(
      `trendingNowSection.${book.titleKey || 'untitledStory'}`
    )
  const displayGenre =
    book.genre ||
    (book.genreKey
      ? t(`trendingNowSection.${book.genreKey}`)
      : '')

  return (
    <button
  type="button"
  data-story-id={book.id}
  onClick={onOpen}
  className="group block w-full min-w-0 border-0 bg-transparent p-0 text-left"
>
      <div className="relative aspect-[2/3] overflow-hidden rounded-[8px] bg-[#202124] shadow-sm">
        <RecoverableImage
  publicCover
  fallbackSrc="/assets/New Arrival/New Arrival 1.jpg"
  src={book.image}
  alt={displayTitle}
  className="pointer-events-none h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.04]"
  loading="lazy"
  decoding="async"
  draggable="false"
  onError={(event) => {
    event.currentTarget.src = '/assets/New Arrival/New Arrival 1.jpg'
  }}
/>

        {book.isAdult ? (
          <div className="absolute bottom-2 left-2 rounded-full bg-[#e5484d] px-2.5 py-1 text-[10px] font-extrabold text-white">
            18+
          </div>
        ) : null}
      </div>

      <h3 className="mt-2 block w-full max-w-full overflow-hidden whitespace-nowrap text-ellipsis text-[14px] font-[640] leading-[20px] text-[var(--shadow-text-primary)]">
        {displayTitle}
      </h3>

      <div className="mt-1 min-h-[18px]">
        {displayGenre ? (
          <span className="inline-flex max-w-full truncate rounded-[4px] bg-[var(--shadow-bg-soft)] px-2 py-1 text-[10px] font-medium leading-none text-[var(--shadow-text-secondary)]">
            {displayGenre}
          </span>
        ) : null}
      </div>
    </button>
  )
}

function LoadingGrid() {
  return (
    <section className="px-3 pb-2 pt-0 md:px-4 md:pt-0">
      <div className="flex items-center gap-2">
        <span className="text-[24px] leading-none text-[#FF6A00]"><i className="fa-solid fa-fire" aria-hidden="true" /></span>
        <div className="h-6 w-36 animate-pulse rounded-full bg-[var(--shadow-bg-soft)]" />
      </div>

      <div className="mt-4 grid grid-cols-3 gap-x-2 gap-y-4 md:flex md:gap-3 md:overflow-hidden">
        {Array.from({ length: 9 }).map((_, index) => (
          <div
            key={index}
            className="min-w-0 md:w-[calc((100%_-_60px)/6)] md:shrink-0"
          >
            <div className="aspect-[2/3] animate-pulse rounded-[8px] bg-[var(--shadow-bg-soft)]" />
            <div className="mt-2 h-4 animate-pulse rounded-full bg-[var(--shadow-bg-soft)]" />
            <div className="mt-2 h-3 w-2/3 animate-pulse rounded-full bg-[var(--shadow-bg-soft)]" />
          </div>
        ))}
      </div>
    </section>
  )
}

export default function TrendingNowSection({
  storyType = '',
}) {
  const { t } = useDisplayTranslation()
  const navigate = useNavigate()
  const scrollRef = useRef(null)
  const isDraggingRef = useRef(false)
  const dragMovedRef = useRef(false)
  const startXRef = useRef(0)
  const scrollLeftRef = useRef(0)

  const storyLanguageId = useStoryLanguageId()
  const [stories, setStories] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadedScope, setLoadedScope] = useState('')

  const normalizedStoryType = String(storyType || '')
    .trim()
    .toLowerCase()
  const [rotationDay, setRotationDay] = useState(getTrendingDay)

  useEffect(() => {
    const syncDay = () => setRotationDay(getTrendingDay())
    const offset = 7 * 3600000
    const dayMs = 86400000
    const nextMidnight =
      (Math.floor((Date.now() + offset) / dayMs) + 1) *
      dayMs - offset

    const timer = setTimeout(
      syncDay,
      Math.max(1000, nextMidnight - Date.now() + 1000)
    )

    window.addEventListener('focus', syncDay)
    document.addEventListener('visibilitychange', syncDay)

    return () => {
      clearTimeout(timer)
      window.removeEventListener('focus', syncDay)
      document.removeEventListener('visibilitychange', syncDay)
    }
  }, [rotationDay])

  const resultScope = `${storyLanguageId}:${normalizedStoryType || 'all'}:${rotationDay}`

  useEffect(() => {
    let ignore = false
    const controller = new AbortController()
    const scope = resultScope

    async function loadTrendingStories() {
      setLoading(true)
      setStories([])
      setLoadedScope('')

      const cacheKey = getHomeCacheKey({
        section: 'stories',
        language: storyLanguageId,
        params: {
          home_section: 'trending',
          sort: 'trending_daily',
          limit: 9,
          story_type: normalizedStoryType || 'all',
          schema: 3,
        },
      })

      let hasCachedStories = false

      try {
        const cached = await loadHomeCache(cacheKey, {
          maxAgeMs: HOME_STORY_CACHE_MAX_AGE_MS,
          allowExpired: true,
        }).catch(() => null)

        if (ignore || controller.signal.aborted) return

        hasCachedStories =
          cached?.isFresh === true &&
          cached?.data?.rotation_day === rotationDay &&
          Array.isArray(cached?.data?.stories)

        if (hasCachedStories) {
          setStories(cached.data.stories)
          setLoadedScope(scope)
          setLoading(false)
        }

        if (cached?.isFresh && hasCachedStories) return

        const params = new URLSearchParams({
          limit: '9',
          sort: 'trending_daily',
          language: STORY_LANGUAGE_LABELS[storyLanguageId] || 'Khmer',
        })
        if (normalizedStoryType) {
          params.set('story_type', normalizedStoryType)
        }

        const response = await fetch(
          `${API_BASE_URL}/api/public/stories?${params.toString()}`,
          { signal: controller.signal, cache: 'no-store' }
        )
        const data = await response.json().catch(() => ({}))

        if (!response.ok || data.ok === false) {
          throw new Error(data.message || 'Failed to load trending stories')
        }

        if (data.rotation_day !== rotationDay) {
          throw new Error('Invalid Trending rotation day')
        }

        const selectedLanguage = (STORY_LANGUAGE_LABELS[storyLanguageId] || 'Khmer').toLowerCase()
        const nextStories = (Array.isArray(data.stories) ? data.stories : [])
          .filter((story) => {
            const language = String(story?.story_language || '').trim().toLowerCase()
            const type = String(story?.story_type || '').trim().toLowerCase()
            return (
              (language === selectedLanguage || language === storyLanguageId) &&
              (!normalizedStoryType || type === normalizedStoryType)
            )
          })
          .map(normalizeStory)
          .slice(0, 9)

        if (ignore || controller.signal.aborted) return

        setStories(nextStories)
        setLoadedScope(scope)
        await saveHomeCache(cacheKey, {
          rotation_day: rotationDay,
          stories: nextStories,
        }, {
          maxAgeMs: HOME_STORY_CACHE_MAX_AGE_MS,
        }).catch(() => {})
      } catch (error) {
        if (ignore || controller.signal.aborted || error?.name === 'AbortError') return
        console.error('TrendingNowSection fetch error:', error)
        if (!hasCachedStories) {
          setStories([])
          setLoadedScope(scope)
        }
      } finally {
        if (!ignore && !controller.signal.aborted) {
          setLoading(false)
        }
      }
    }

    loadTrendingStories()

    return () => {
      ignore = true
      controller.abort()
    }
  }, [normalizedStoryType, storyLanguageId, rotationDay])

  const handleMouseDown = (event) => {
    const container = scrollRef.current

    if (!container || window.innerWidth < 768) {
      return
    }

    isDraggingRef.current = true
    dragMovedRef.current = false
    startXRef.current =
      event.pageX - container.offsetLeft
    scrollLeftRef.current = container.scrollLeft
  }

  const handleMouseMove = (event) => {
    const container = scrollRef.current

    if (!container || !isDraggingRef.current) {
      return
    }

    event.preventDefault()

    const x = event.pageX - container.offsetLeft
    const walk = x - startXRef.current

    if (Math.abs(walk) > 4) {
      dragMovedRef.current = true
    }

    container.scrollLeft =
      scrollLeftRef.current - walk * 1.4
  }

  const stopMouseDrag = () => {
    isDraggingRef.current = false
  }

  const handleBookOpen = (bookId) => {
  if (dragMovedRef.current) {
    dragMovedRef.current = false
    return
  }

  navigate(`/story/${bookId}`, {
  state: { sectionRank: 'trending_now' },
})
}

  if (loading || loadedScope !== resultScope) {
    return <LoadingGrid />
  }

  const books = stories

  if (!books.length) {
    return null
  }

  return (
    <section className="px-3 pb-2 pt-0 md:px-4 md:pt-0">
      <div className="flex items-center gap-2">
        <span className="text-[24px] leading-none text-[#FF6A00]">
  <i className="fa-solid fa-fire" aria-hidden="true" />
</span>

        <h2 className="text-[18px] font-extrabold tracking-tight text-[var(--shadow-text-primary)] lg:text-[19px]">
          {t('trendingNowSection.title')}
        </h2>
      </div>

      <div
        ref={scrollRef}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={stopMouseDrag}
        onMouseLeave={stopMouseDrag}
        className="scrollbar-none mt-4 grid grid-cols-3 gap-x-2 gap-y-4 md:flex md:cursor-grab md:gap-3 md:overflow-x-auto md:select-none md:active:cursor-grabbing"
        style={{
          scrollbarWidth: 'none',
          msOverflowStyle: 'none',
        }}
      >
        {books.map((book) => (
          <div
            key={book.id}
            className="min-w-0 md:w-[calc((100%_-_60px)/6)] md:shrink-0"
          >
            <TrendingBookCard
              book={book}
              onOpen={() =>
                handleBookOpen(book.id)
              }
              t={t}
            />
          </div>
        ))}
      </div>
    </section>
  )
}
