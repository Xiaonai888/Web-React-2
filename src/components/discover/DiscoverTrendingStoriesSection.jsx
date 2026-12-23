import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { addStoryLanguageParam, getStoryLanguageId } from '../../utils/storyLanguage'
import { getHomeCacheKey, loadHomeCache, saveHomeCache } from '../../utils/homeDataCache'

const API_BASE_URL =
  import.meta.env.VITE_API_URL ||
  'https://shadow-backend-kucw.onrender.com'

const DISCOVER_TRENDING_CACHE_MAX_AGE_MS = 60 * 60 * 1000

function formatReads(value) {
  const number = Number(value || 0)

  if (number < 1000) return `${number} reads`

  return `${new Intl.NumberFormat(undefined, {
    notation: 'compact',
    maximumFractionDigits: 1,
  }).format(number)} reads`
}

function RankBadge({ rank }) {
  const rankBadgeClasses = {
    1: 'bg-[#FF3B30] text-white',
    2: 'bg-[#FF8C00] text-white',
    3: 'bg-[#FFD400] text-[#111827]',
    4: 'bg-[#8A2BE2] text-white',
    5: 'bg-[#A0A7B4] text-white',
  }

  return (
    <div
      className={`absolute right-1.5 top-0 flex h-[28px] w-[23px] items-center justify-center pb-[3px] text-[11px] font-bold shadow-[0_3px_7px_rgba(0,0,0,0.14)] ${
        rankBadgeClasses[rank] || rankBadgeClasses[5]
      }`}
      style={{
        clipPath:
          'polygon(0 0, 100% 0, 100% 82%, 50% 100%, 0 82%)',
      }}
    >
      {rank}
    </div>
  )
}

function normalizeStory(story) {
  return {
    id: story.id,
    title: story.title || 'Untitled Story',
    coverUrl: story.cover_url || '',
    genre: story.main_genre || '',
    totalViews: Number(story.total_views || 0),
    isAdult: Boolean(story.is_adult),
  }
}

function TrendingStorySkeleton() {
  return (
    <div className="w-[106px] shrink-0 sm:w-[112px]">
      <div className="aspect-[2/3] animate-pulse rounded-[8px] bg-gray-100" />
      <div className="mt-2 h-3.5 animate-pulse rounded-full bg-gray-100" />
      <div className="mt-2 h-3 w-2/3 animate-pulse rounded-full bg-gray-100" />
    </div>
  )
}

export default function DiscoverTrendingStoriesSection() {
  const navigate = useNavigate()
  const [stories, setStories] = useState([])
  const [loading, setLoading] = useState(true)

 useEffect(() => {
  let alive = true

  async function loadTrendingStories() {
    const cacheKey = getHomeCacheKey({
      section: 'stories',
      language: getStoryLanguageId(),
      params: {
        discover_section: 'trending',
        sort: 'trending',
        limit: 10,
        schema: 1,
      },
    })

    const cached = await loadHomeCache(cacheKey, {
      maxAgeMs: DISCOVER_TRENDING_CACHE_MAX_AGE_MS,
      allowExpired: true,
    })

    const hasCachedStories = Array.isArray(cached?.data)

    if (hasCachedStories && alive) {
      setStories(cached.data)
      setLoading(false)
    }

    if (cached?.isFresh && hasCachedStories) {
      return
    }

    try {
      if (!hasCachedStories && alive) {
        setLoading(true)
      }

      const response = await fetch(
        addStoryLanguageParam(
                    `${API_BASE_URL}/api/public/stories?limit=10&sort=trending&view=compact`
        )
      )

      const data = await response.json().catch(() => ({}))

      if (!response.ok || data.ok === false) {
        throw new Error(
          data.message || 'Failed to load trending stories'
        )
      }

      const nextStories = (
        Array.isArray(data.stories) ? data.stories : []
      )
        .map(normalizeStory)
        .filter((story) => story.id)
        .slice(0, 10)

      if (!alive) return

      setStories(nextStories)

      await saveHomeCache(cacheKey, nextStories, {
        maxAgeMs: DISCOVER_TRENDING_CACHE_MAX_AGE_MS,
      })
    } catch {
      if (alive && !hasCachedStories) {
        setStories([])
      }
    } finally {
      if (alive) {
        setLoading(false)
      }
    }
  }

  loadTrendingStories()

  return () => {
    alive = false
  }
}, [])


  if (!loading && !stories.length) return null

  return (
    <article className="bg-white py-4 ring-1 ring-gray-100 sm:rounded-[12px]">
      <div className="mb-4 flex items-center justify-between gap-4 px-4">
        <div className="min-w-0">
          <div className="text-[17px] font-semibold text-[#111827]">
            Trending Stories
          </div>
          <div className="mt-1 text-[11px] font-normal text-gray-400">
            Most read stories on Shadow now
          </div>
        </div>

        <button
          type="button"
          onClick={() => navigate('/most-read-this-week')}
          className="shrink-0 text-[12px] font-semibold text-gray-500 active:scale-95"
        >
          More
        </button>
      </div>

      <div
  className="no-scrollbar flex cursor-grab select-none gap-3 overflow-x-auto px-4 pb-1 active:cursor-grabbing"
  onPointerDown={(e) => { if (e.pointerType === 'mouse') { e.currentTarget.dataset.x = e.clientX; e.currentTarget.dataset.left = e.currentTarget.scrollLeft; e.currentTarget.dataset.drag = '0' } }}
onPointerMove={(e) => { if (e.pointerType !== 'mouse' || e.buttons !== 1) return; const dx = e.clientX - Number(e.currentTarget.dataset.x); if (Math.abs(dx) > 5) { e.currentTarget.dataset.drag = '1'; if (!e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.setPointerCapture(e.pointerId) } e.currentTarget.scrollLeft = Number(e.currentTarget.dataset.left) - dx }}
  onPointerUp={(e) => { if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId) }}
  onClickCapture={(e) => { if (e.currentTarget.dataset.drag === '1') { e.preventDefault(); e.stopPropagation(); e.currentTarget.dataset.drag = '0' } }}
  onDragStart={(e) => e.preventDefault()}
>
        {loading
          ? Array.from({ length: 5 }).map((_, index) => (
              <TrendingStorySkeleton key={index} />
            ))
          : stories.map((story, index) => {
              const rank = index + 1

              return (
                <button
                  key={story.id}
data-story-id={story.id}
                  type="button"
                  onClick={() => navigate(`/story/${story.id}`)}
                  className="w-[106px] shrink-0 text-left active:scale-[0.98] sm:w-[112px]"
                >
                  <div className="relative aspect-[2/3] overflow-hidden rounded-[8px] bg-gradient-to-br from-[#111827] via-[#4c1d95] to-[#7c3aed]">
                    {story.coverUrl ? (
                      <img
                        src={story.coverUrl}
                        alt={story.title}
                        className="h-full w-full object-cover"
                        loading="lazy"
                        decoding="async"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-white/70">
                        <i className="fa-solid fa-book-open text-[24px]" />
                      </div>
                    )}

                    <RankBadge rank={rank} />

                    {story.isAdult ? (
                      <div className="absolute bottom-2 left-2 rounded-[5px] bg-white/90 px-1.5 py-1 text-[9px] font-bold text-red-500">
                        18+
                      </div>
                    ) : null}
                  </div>

                  <div className="mt-2 line-clamp-2 min-h-[32px] text-[12px] font-semibold leading-[16px] text-[#111827]">
                    {story.title}
                  </div>

                  <div className="mt-1 truncate text-[10px] font-normal text-gray-400">
                    {formatReads(story.totalViews)}
                  </div>

                  {story.genre ? (
                    <div className="mt-1 truncate text-[10px] font-normal text-gray-400">
                      {story.genre}
                    </div>
                  ) : null}
                </button>
              )
            })}
      </div>
    </article>
  )
}
