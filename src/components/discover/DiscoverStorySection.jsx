import {
  CircleCheck,
  CircleMinus,
  CirclePlus,
  Link2,
  Repeat2,
  Share2,
  TriangleAlert,
  VolumeX,
} from 'lucide-react'


import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import {
  useNavigate,
} from 'react-router-dom'
import {
  getHomeCacheKey,
  loadHomeCache,
  saveHomeCache,
} from '../../utils/homeDataCache'
import {
  createReaderAuthorMessageRequest,
  createReaderReaderMessageRequest,
  sendChatMessage,
} from '../../services/chatApi'
import {
  REACTIONS,
  getReactionMeta,
} from '../social/reactions/reactionConfig'
import { normalizeStoryTextSticker, getStoryStickerTypography, getStoryStickerAppearance } from '../stories/StoryTextEditor'

const API_BASE_URL =
  window.location.hostname ===
    'localhost' ||
  window.location.hostname ===
    '127.0.0.1'
    ? 'http://localhost:5000'
    : 'https://shadow-backend-kucw.onrender.com'

const DISCOVER_STORY_CACHE_MAX_AGE_MS =
  5 * 60 * 1000

const discoverStoryInflightRequests =
  new Map()

function getDiscoverStoryCacheScope(token) {
  if (!token) return 'anon'

  let hash = 2166136261

  for (
    let index = 0;
    index < token.length;
    index += 1
  ) {
    hash ^= token.charCodeAt(index)
    hash = Math.imul(hash, 16777619)
  }

  return `reader-${(hash >>> 0).toString(36)}`
}

function getDiscoverStoryCacheKey(token) {
  return getHomeCacheKey({
    section: 'discover-story-feed',
    scope:
      getDiscoverStoryCacheScope(token),
    params: {
      limit: 20,
      schema: 1,
    },
  })
}

function removeExpiredStoryGroups(
  groups
) {
  const now = Date.now()

  return (Array.isArray(groups)
    ? groups
    : []
  )
    .map((group) => {
      const stories = (
        Array.isArray(group?.stories)
          ? group.stories
          : []
      ).filter((story) => {
        const expiresAt = new Date(
          story?.expires_at || 0
        ).getTime()

        return (
          !expiresAt ||
          !Number.isFinite(expiresAt) ||
          expiresAt > now
        )
      })

      if (!stories.length) {
        return null
      }

      return {
        ...group,
        stories,
        has_unseen: stories.some(
          (story) => !story.has_viewed
        ),
      }
    })
    .filter(Boolean)
}

async function runDiscoverStoryRequest(
  key,
  request
) {
  if (
    discoverStoryInflightRequests.has(key)
  ) {
    return discoverStoryInflightRequests.get(
      key
    )
  }

  const promise =
    Promise.resolve().then(request)

  discoverStoryInflightRequests.set(
    key,
    promise
  )

  try {
    return await promise
  } finally {
    if (
      discoverStoryInflightRequests.get(
        key
      ) === promise
    ) {
      discoverStoryInflightRequests.delete(
        key
      )
    }
  }
}

const CREATE_STORY_ITEM = {
  id: 'create',
  name: 'Create story',
  label: 'Create story',
  avatar: '+',
  type: 'create',
  image:
    'linear-gradient(160deg, #1f2937 0%, #93c5fd 100%)',
}

function getAuthToken() {
  return (
    localStorage.getItem(
      'shadow_reader_token'
    ) ||
    sessionStorage.getItem(
      'shadow_reader_token'
    ) ||
    ''
  )
}


function readStoryChoices(token) {
  const empty = { interested: [], hidden: [], muted: [], mutedInfo: {} }
  try {
    const key = `discover-story-choices:${getDiscoverStoryCacheScope(token)}`
    const saved = JSON.parse(localStorage.getItem(key) || '{}')
    const now = Date.now()
    const storedHidden = Array.isArray(saved.hidden) ? saved.hidden : []
    const hidden = storedHidden
      .map((item) => typeof item === 'string'
        ? { id: item, expires_at: new Date(now + 24 * 60 * 60 * 1000).toISOString() }
        : item)
      .filter((item) => (
        item &&
        typeof item.id === 'string' &&
        item.id.trim() &&
        Number.isFinite(Date.parse(item.expires_at)) &&
        Date.parse(item.expires_at) > now
      ))
      .slice(-500)

    if (JSON.stringify(storedHidden) !== JSON.stringify(hidden)) {
      localStorage.setItem(key, JSON.stringify({ ...saved, hidden }))
    }

    return {
      interested: Array.isArray(saved.interested) ? saved.interested : [],
      hidden,
      muted: Array.isArray(saved.muted) ? saved.muted : [],
      mutedInfo: saved.mutedInfo && typeof saved.mutedInfo === 'object' && !Array.isArray(saved.mutedInfo)
        ? saved.mutedInfo
        : {},
    }
  } catch {
    return empty
  }
}


function getInitial(value) {
  return String(value || 'S')
    .trim()
    .slice(0, 1)
    .toUpperCase()
}

function formatStoryTime(value) {
  const timestamp =
    new Date(value || 0).getTime()

  if (!timestamp) return 'Just now'

  const difference = Math.max(
    0,
    Date.now() - timestamp
  )
  const minutes = Math.floor(
    difference / 60000
  )
  const hours = Math.floor(
    minutes / 60
  )

  if (minutes < 1) return 'Just now'
  if (minutes < 60) {
    return `${minutes}m`
  }
  if (hours < 24) {
    return `${hours}h`
  }

  return 'Today'
}

function getLatestStory(group) {
  return [...(group?.stories || [])]
    .sort(
      (left, right) =>
        new Date(
          right.created_at || 0
        ).getTime() -
        new Date(
          left.created_at || 0
        ).getTime()
    )[0] || null
}

function StaticStoryCard({
  item,
  onClick,
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="relative h-[168px] w-[102px] shrink-0 overflow-hidden rounded-[8px] bg-white text-left transition-transform active:scale-[0.98] sm:h-[170px] sm:w-[104px]"
      aria-label={item.name}
    >
      <div
        className="absolute inset-0"
        style={{
          background: item.image,
        }}
      />

      <div className="absolute inset-0 bg-gradient-to-b from-black/5 via-black/5 to-black/65" />

      <div className="absolute left-2 top-2 flex h-9 w-9 items-center justify-center rounded-full border-[3px] border-white bg-[#111827] text-[14px] font-black text-white">
        {item.avatar}
      </div>

      <div className="absolute left-1/2 top-[63px] flex h-9 w-9 -translate-x-1/2 items-center justify-center rounded-full border-[3px] border-white bg-[#1677ff] text-[24px] font-black leading-none text-white sm:top-[64px]">
        +
      </div>

      <div className="absolute bottom-3 left-3 right-3">
        <div className="line-clamp-2 text-[13px] font-normal leading-[16px] text-white drop-shadow">
          {item.label}
        </div>
      </div>
    </button>
  )
}

function StoryCard({
  group,
  onClick,
}) {
  const creator =
    group.creator || {}
  const latestStory =
    getLatestStory(group)
  const isVideo =
    latestStory?.media_type ===
    'video'

  const ringClass =
    group.has_unseen
      ? 'ring-2 ring-inset ring-[#8b5cf6]'
      : 'ring-1 ring-inset ring-[#cbd5e1]'

  return (
    <button
      type="button"
      onClick={onClick}
      className={`relative h-[168px] w-[102px] shrink-0 overflow-hidden rounded-[8px] bg-[#111827] text-left transition-transform active:scale-[0.98] sm:h-[170px] sm:w-[104px] ${ringClass}`}
      aria-label={`View ${creator.name || 'creator'} story`}
    >
      {latestStory?.media_url ? (
        isVideo ? (
          <video
            src={
              latestStory.media_url
            }
            muted
            playsInline
            preload="metadata"
            className="absolute inset-0 h-full w-full object-cover"
          />
        ) : (
          <img
            src={
              latestStory.media_url
            }
            alt={latestStory?.alt_text || ''}
            loading="lazy"
            className="absolute inset-0 h-full w-full object-cover"
          />
        )
      ) : (
        <div className="absolute inset-0 bg-gradient-to-br from-[#111827] via-[#4c1d95] to-[#db2777]" />
      )}

      <div className="absolute inset-0 bg-gradient-to-b from-black/15 via-black/5 to-black/80" />

      <div className="absolute left-2 top-2 h-9 w-9 overflow-hidden rounded-full border-[3px] border-white bg-[#111827]">
        {creator.avatar_url ? (
          <img
            src={creator.avatar_url}
            alt={creator.name || ''}
            className="h-full w-full object-cover"
          />
        ) : (
          <span className="flex h-full w-full items-center justify-center text-[13px] font-black text-white">
            {getInitial(
              creator.name
            )}
          </span>
        )}
      </div>

      {creator.type === 'author' ? (
        <div className="absolute right-2 top-3 rounded-full bg-[#f6b800] px-2 py-0.5 text-[8px] font-black text-[#111827] shadow-sm">
          AUTHOR
        </div>
      ) : null}

      {group.stories?.length > 1 ? (
        <div className="absolute right-2 top-8 rounded-full bg-black/55 px-2 py-0.5 text-[9px] font-black text-white backdrop-blur">
          {group.stories.length}
        </div>
      ) : null}

      {isVideo ? (
        <div className="absolute left-1/2 top-1/2 flex h-10 w-10 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-black/45 text-white backdrop-blur">
          <i className="fa-solid fa-play ml-0.5 text-[13px]" />
        </div>
      ) : null}

      <div className="absolute bottom-3 left-3 right-3">
        <div className="line-clamp-2 text-[13px] font-normal leading-[16px] text-white drop-shadow">
          {group.is_owner
            ? 'Your story'
            : creator.name ||
              'Story'}
        </div>

        <div className="mt-1 truncate text-[10px] font-normal text-white/75">
          {formatStoryTime(
            latestStory?.created_at
          )}
        </div>
      </div>
    </button>
  )
}

function ViewerAvatar({ creator }) {
  return (
    <div className="h-10 w-10 overflow-hidden rounded-full border-2 border-white/80 bg-[#111827]">
      {creator?.avatar_url ? (
        <img
          src={creator.avatar_url}
          alt={creator.name || ''}
          className="h-full w-full object-cover"
        />
      ) : (
        <span className="flex h-full w-full items-center justify-center text-[13px] font-black text-white">
          {getInitial(
            creator?.name
          )}
        </span>
      )}
    </div>
  )
}

function StoryReactionIcon({
  reaction,
  reactionType,
  count,
  busy,
  onReact,
}) {
  const selected = reactionType === reaction.type

  return (
    <button
      type="button"
      disabled={busy}
      aria-label={`${reaction.label}, ${count} reactions`}
      aria-pressed={selected}
      onClick={() => onReact(reaction.type)}
      onContextMenu={(event) => event.preventDefault()}
      className={`flex h-12 w-12 shrink-0 touch-manipulation items-center justify-center border-0 bg-transparent p-0 transition-opacity duration-150 disabled:opacity-50 ${selected ? 'opacity-100 brightness-110' : 'opacity-80 hover:opacity-100'}`}
    >
      <img
        src={reaction.src}
        alt=""
        draggable="false"
        className="h-[42px] w-[42px] select-none object-contain"
      />
    </button>
  )
}

function useStoryMenuDrag(open, onClose) {
  const startRef = useRef(null)
  const distanceRef = useRef(0)
  const blockClickRef = useRef(false)
  const [dragY, setDragY] = useState(0)

  useEffect(() => {
    if (!open) {
      startRef.current = null
      distanceRef.current = 0
      blockClickRef.current = false
      setDragY(0)
    }
  }, [open])

  function onTouchStart(event) {
    if (event.touches.length !== 1) return
    startRef.current = {
      x: event.touches[0].clientX,
      y: event.touches[0].clientY,
    }
    distanceRef.current = 0
    blockClickRef.current = false
  }

  function onTouchMove(event) {
    if (!startRef.current || event.touches.length !== 1) return
    const deltaY = event.touches[0].clientY - startRef.current.y
    const deltaX = event.touches[0].clientX - startRef.current.x
    if (deltaY <= 0 || deltaY <= Math.abs(deltaX) * 1.2 || event.currentTarget.scrollTop > 0) return
    distanceRef.current = Math.min(260, deltaY)
    if (distanceRef.current > 12) {
      blockClickRef.current = true
      if (event.cancelable) event.preventDefault()
    }
    setDragY(distanceRef.current)
  }

  function onTouchEnd() {
    const shouldClose = distanceRef.current >= 90
    startRef.current = null
    distanceRef.current = 0
    setDragY(0)
    if (shouldClose) onClose()
  }

  function onTouchCancel() {
    startRef.current = null
    distanceRef.current = 0
    blockClickRef.current = false
    setDragY(0)
  }

  function onClickCapture(event) {
    if (!blockClickRef.current) return
    blockClickRef.current = false
    event.preventDefault()
    event.stopPropagation()
  }

  return {
    onTouchStart,
    onTouchMove,
    onTouchEnd,
    onTouchCancel,
    onClickCapture,
    style: {
      transform: `translateY(${dragY}px)`,
      transition: startRef.current ? 'none' : 'transform 180ms ease-out',
    },
  }
}

function OwnerStoryMenu({
  open,
  isAuthor,
  onClose,
  onCopyLink,
  onDelete,
}) {
  const dragHandlers = useStoryMenuDrag(open, onClose)
  if (!open) return null

  return (
    <div className="fixed inset-0 z-[200090]">
      <button
        type="button"
        onClick={onClose}
        className="absolute inset-0 bg-black/45"
        aria-label="Close story options"
      />

      <section
        {...dragHandlers}
        role="dialog"
        aria-modal="true"
        aria-label="Your story options"
        className="absolute bottom-0 left-0 right-0 mx-auto max-h-[88dvh] w-full max-w-[520px] overflow-y-auto overscroll-contain rounded-t-[24px] bg-white px-3 pb-[max(20px,env(safe-area-inset-bottom))] pt-3 shadow-2xl"
      >
        <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-[#9ca3af]" />

        {isAuthor ? (
          <button
            type="button"
            disabled
            className="flex w-full items-center gap-3 rounded-[14px] px-3 py-3 text-left text-[#111827] opacity-55"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#fff4cc] text-[#a36b00]">
              <i className="fa-solid fa-bolt text-[14px]" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[13px] font-semibold">
                Boost Story
              </span>
              <span className="block text-[10px] text-[#667085]">
                Coming soon
              </span>
            </span>
          </button>
        ) : null}

        <button
          type="button"
          disabled
          className="flex w-full items-center gap-3 rounded-[14px] px-3 py-3 text-left text-[#111827] opacity-55"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#f2f4f7] text-[#344054]">
            <i className="fa-solid fa-lock text-[13px]" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[13px] font-semibold">
              Edit Story Privacy
            </span>
            <span className="block text-[10px] text-[#667085]">
              Coming soon
            </span>
          </span>
        </button>

        <button
          type="button"
          onClick={onCopyLink}
          className="flex w-full items-center gap-3 rounded-[14px] px-3 py-3 text-left text-[#111827] active:bg-[#f2f4f7]"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#eef4ff] text-[#155eef]">
            <i className="fa-solid fa-link text-[13px]" />
          </span>
          <span className="text-[13px] font-semibold">
            Copy Story Link
          </span>
        </button>

        <button
          type="button"
          onClick={onDelete}
          className="flex w-full items-center gap-3 rounded-[14px] px-3 py-3 text-left text-[#d92d20] active:bg-[#fff1f1]"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#fff1f1] text-[#d92d20]">
            <i className="fa-regular fa-trash-can text-[14px]" />
          </span>
          <span className="text-[13px] font-semibold">
            Delete Story
          </span>
        </button>
      </section>
    </div>
  )
}



function ViewerStoryMenu({
  open,
  creatorName,
  interested,
  onClose,
  onInterested,
  onNotInterested,
  onShare,
  onMute,
  onReport,
  onCopyLink,
  onCreate,
}) {
  const dragHandlers = useStoryMenuDrag(open, onClose)

  if (!open) return null

  const sections = [
    [
      {
        key: 'interested',
        icon: interested ? CircleCheck : CirclePlus,
        title: 'Interested',
        description: 'Show more stories from this creator.',
        action: onInterested,
      },
      {
        key: 'not-interested',
        icon: CircleMinus,
        title: 'Not interested',
        description: 'Show fewer stories like this.',
        action: onNotInterested,
      },
    ],
    [
      {
        key: 'share',
        icon: Share2,
        title: 'Share this story',
        action: onShare,
      },
      {
        key: 'mute',
        icon: VolumeX,
        title: `Mute ${creatorName || 'this creator'}'s stories`,
        description: 'Stop seeing their stories in Discover.',
        action: onMute,
      },
      {
        key: 'report',
        icon: TriangleAlert,
        title: 'Find Support or Report',
        action: onReport,
      },
      {
        key: 'copy',
        icon: Link2,
        title: 'Copy link to share this story',
        description: 'Stories are available for 24 hours.',
        action: onCopyLink,
      },
      {
        key: 'create',
        icon: CirclePlus,
        title: 'Create a story',
        action: onCreate,
      },
    ],
  ]

  return (
    <div className="fixed inset-0 z-[200090]">
      <button
        type="button"
        onClick={onClose}
        className="absolute inset-0 bg-black/50"
        aria-label="Close story options"
      />

      <section
        role="dialog"
        aria-modal="true"
        aria-label="Story options"
        className="absolute inset-x-0 bottom-0 mx-auto max-h-[88dvh] w-full max-w-[520px] overflow-y-auto overscroll-contain rounded-t-[24px] bg-[#f3f4f7] px-3 pb-[max(18px,env(safe-area-inset-bottom))] pt-2 text-[#292d33] shadow-2xl dark:bg-[#202128] dark:text-[#f3f4f6]"
        {...dragHandlers}
      >
        <div className="mx-auto mb-3 h-[5px] w-12 rounded-full bg-[#a0a4ad]" />

        <div className="space-y-3">
          {sections.map((items, sectionIndex) => (
            <div
              key={sectionIndex}
              className="overflow-hidden rounded-[17px] bg-white px-1 py-1 dark:bg-[#30313a]"
            >
              {items.map((item) => {
                const Icon = item.icon

                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={item.action}
                    className="flex min-h-[60px] w-full items-center gap-3 rounded-[13px] px-3 py-2.5 text-left active:bg-black/5 dark:active:bg-white/10"
                  >
                    <span className="flex w-9 shrink-0 items-center justify-center text-[#292d33] dark:text-[#e5e7eb]">
                      <Icon size={25} strokeWidth={1.9} aria-hidden="true" />
                    </span>

                    <span className="min-w-0 flex-1">
                      <span className="block text-[16px] font-normal leading-6 tracking-normal">
                        {item.title}
                      </span>

                      {item.description ? (
                        <span className="mt-0.5 block text-[13px] font-normal leading-[19px] text-[#737983] dark:text-[#b9bec8]">
                          {item.description}
                        </span>
                      ) : null}
                    </span>
                  </button>
                )
              })}
            </div>
          ))}
        </div>
      </section>
    </div>
  )
}



function MutedStoriesSheet({ open, creators, onClose, onUnmute }) {
  const dragHandlers = useStoryMenuDrag(open, onClose)

  if (!open) return null

  return (
    <div className="fixed inset-0 z-[200090]">
      <button
        type="button"
        aria-label="Close muted stories"
        onClick={onClose}
        className="absolute inset-0 bg-black/50"
      />
      <section
        role="dialog"
        aria-modal="true"
        aria-label="Manage muted stories"
        className="absolute inset-x-0 bottom-0 mx-auto max-h-[85dvh] w-full max-w-[520px] overflow-y-auto overscroll-contain rounded-t-[24px] bg-white px-4 pb-[max(20px,env(safe-area-inset-bottom))] pt-3 text-[#111827] shadow-2xl dark:bg-[#202128] dark:text-white"
        {...dragHandlers}
      >
        <div className="mx-auto mb-4 h-1 w-11 rounded-full bg-[#9ca3af]" />
        <div className="mb-1 text-[17px] font-semibold">Muted stories</div>
        <p className="mb-4 text-[12px] text-[#667085] dark:text-[#aeb4c0]">
          Unmute a creator to see their current and future stories again.
        </p>
        <div className="space-y-2">
          {creators.map((creator) => (
            <div key={creator.key} className="flex items-center gap-3 rounded-[14px] bg-[#f3f4f7] px-3 py-2.5 dark:bg-[#30313a]">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#374151] text-[13px] font-bold text-white">
                {creator.avatar_url ? (
                  <img src={creator.avatar_url} alt="" className="h-full w-full object-cover" loading="lazy" />
                ) : getInitial(creator.name)}
              </div>
              <div className="min-w-0 flex-1">
                <div className="truncate text-[13px] font-semibold">{creator.name}</div>
                <div className="text-[11px] text-[#667085] dark:text-[#aeb4c0]">{creator.type} stories</div>
              </div>
              <button
                type="button"
                onClick={() => onUnmute(creator.key)}
                className="shrink-0 rounded-full bg-white px-3.5 py-2 text-[12px] font-semibold text-[#111827] active:scale-95 dark:bg-[#444754] dark:text-white"
              >
                Unmute
              </button>
            </div>
          ))}
        </div>
      </section>
    </div>
  )
}


function DeleteStorySheet({
  open,
  deleting,
  onClose,
  onDelete,
}) {
  if (!open) return null

  return (
    <div className="fixed inset-0 z-[200100]">
      <button
        type="button"
        onClick={onClose}
        className="absolute inset-0 bg-black/45"
        aria-label="Cancel delete"
      />

      <section className="absolute bottom-0 left-0 right-0 mx-auto w-full max-w-[520px] rounded-t-[24px] bg-white px-4 pb-[max(22px,env(safe-area-inset-bottom))] pt-3 shadow-2xl">
        <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-[#9ca3af]" />

        <h2 className="text-[16px] font-semibold text-[#111827]">
          Delete this story?
        </h2>

        <p className="mt-2 text-[12px] font-normal leading-5 text-[#667085]">
          This Story will be removed from Discover.
        </p>

        <div className="mt-5 grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={onClose}
            disabled={deleting}
            className="h-11 rounded-full border border-[#d0d5dd] bg-white text-[13px] font-normal text-[#111827] disabled:opacity-50"
          >
            Cancel
          </button>

          <button
            type="button"
            onClick={onDelete}
            disabled={deleting}
            className="h-11 rounded-full bg-[#e5484d] text-[13px] font-normal text-white disabled:opacity-60"
          >
            {deleting
              ? 'Deleting...'
              : 'Delete'}
          </button>
        </div>
      </section>
    </div>
  )
}


function StoryViewer({
  group,
  allGroups,
  onSelectGroup,
  onClose,
  onViewed,
  onDeleted,
  choices,
  onChoice,
}) {

  const navigate = useNavigate()
  const [storyIndex, setStoryIndex] =
    useState(0)
  const [progress, setProgress] =
    useState(0)
  const [trayOpen, setTrayOpen] =
    useState(false)
  const [
    ownerMenuOpen,
    setOwnerMenuOpen,
  ] = useState(false)
  const [
    viewerMenuOpen,
    setViewerMenuOpen,
  ] = useState(false)
  const [
    reactionType,
    setReactionType,
  ] = useState(null)
  const [
    reactionCounts,
    setReactionCounts,
  ] = useState({})
  const [
    reactionLoading,
    setReactionLoading,
  ] = useState(false)
  const [
    reactionSaving,
    setReactionSaving,
  ] = useState(false)
  const [
    reactionBurst,
    setReactionBurst,
  ] = useState(null)
  const [messageText, setMessageText] =
    useState('')
  const [messageSending, setMessageSending] =
    useState(false)
  const [messageError, setMessageError] =
    useState('')
  const [messageFocused, setMessageFocused] =
    useState(false)
  const [
    deleteSheetOpen,
    setDeleteSheetOpen,
  ] = useState(false)
  const [deleting, setDeleting] =
    useState(false)
  const videoRef = useRef(null)
  const swipeStartRef = useRef(null)

  const stories =
    group?.stories || []
  const story =
    stories[storyIndex] || null
  const creator =
    group?.creator || {}

  useEffect(() => {
    setStoryIndex(0)
    setProgress(0)
    setTrayOpen(false)
    setOwnerMenuOpen(false)
    setViewerMenuOpen(false)
    setMessageText('')
    setMessageError('')
    setMessageFocused(false)
  }, [group?.key])

  useEffect(() => {

    if (
      !story ||
      story.media_type === 'video' ||
      messageFocused ||
      ownerMenuOpen ||
      viewerMenuOpen ||
      deleteSheetOpen
    ) {
      return undefined
    }

    const startedAt = Date.now()
    const duration = 5000
    const initialProgress = progress


    const timer =
      window.setInterval(() => {

        const nextProgress = Math.min(
          100,
          initialProgress + ((Date.now() - startedAt) / duration) * 100
        )


        setProgress(nextProgress)

        if (nextProgress >= 100) {
          window.clearInterval(timer)

          if (
            storyIndex <
            stories.length - 1
          ) {
            setStoryIndex(
              (current) =>
                current + 1
            )
            setProgress(0)
          } else {
            onClose()
          }
        }
      }, 80)

    return () =>
      window.clearInterval(timer)
  }, [
    story?.id,
    story?.media_type,
    messageFocused,
    storyIndex,
    stories.length,
    onClose,
    ownerMenuOpen,
    viewerMenuOpen,
    deleteSheetOpen,
  ])

  useEffect(() => {
    const video = videoRef.current
    if (!video || story?.media_type !== 'video') return

    if (ownerMenuOpen || viewerMenuOpen || deleteSheetOpen || messageFocused) {
      video.pause()
    } else {
      video.play().catch(() => {})
    }
  }, [
    story?.id,
    story?.media_type,
    ownerMenuOpen,
    viewerMenuOpen,
    deleteSheetOpen,
    messageFocused,
  ])

  useEffect(() => {
    const previousOverflow =
      document.body.style.overflow

    document.body.style.overflow =
      'hidden'

    return () => {
      document.body.style.overflow =
        previousOverflow
    }
  }, [])

  useEffect(() => {
    const token = getAuthToken()

    if (
      !story?.id ||
      story.has_viewed ||
      group.is_owner ||
      !token
    ) {
      return undefined
    }

    let active = true

    const timer =
      window.setTimeout(
        async () => {
          try {
            const endpoint =
              story.source_type ===
              'reader'
                ? `/api/reader-stories/${encodeURIComponent(story.id)}/view`
                : `/api/author-stories/${encodeURIComponent(story.id)}/view`

            const response =
              await fetch(
                `${API_BASE_URL}${endpoint}`,
                {
                  method: 'POST',
                  headers: {
                    Authorization:
                      `Bearer ${token}`,
                  },
                }
              )

            const data =
              await response
                .json()
                .catch(() => ({}))

            if (
              !response.ok ||
              data.ok === false
            ) {
              return
            }

            if (active) {
              onViewed(
                story.id,
                story.source_type,
                Number(
                  data.view_count ||
                    story.view_count ||
                    0
                )
              )
            }
          } catch {}
        },
        500
      )

    return () => {
      active = false
      window.clearTimeout(timer)
    }
  }, [
    group.is_owner,
    onViewed,
    story?.has_viewed,
    story?.id,
    story?.source_type,
    story?.view_count,
  ])


  useEffect(() => {
    if (!reactionBurst) {
      return undefined
    }

    const timer = window.setTimeout(
      () => setReactionBurst(null),
      900
    )

    return () =>
      window.clearTimeout(timer)
  }, [reactionBurst])

  useEffect(() => {
    const token = getAuthToken()

    if (
      group.is_owner ||
      !story?.id ||
      !story?.source_type ||
      !token
    ) {
      setReactionType(null)
      setReactionCounts({})
      setReactionLoading(false)
      return undefined
    }

    let active = true

    async function loadReaction() {
      try {
        setReactionLoading(true)

        const response = await fetch(
          `${API_BASE_URL}/api/discover-stories/${encodeURIComponent(story.source_type)}/${encodeURIComponent(story.id)}/reaction`,
          {
            headers: {
              Authorization:
                `Bearer ${token}`,
            },
            cache: 'no-store',
          }
        )

        const data = await response
          .json()
          .catch(() => ({}))

        if (
          !active ||
          !response.ok ||
          data.ok === false
        ) {
          return
        }

        setReactionType(
          data.reaction_type || null
        )
        setReactionCounts(
          data.counts || {}
        )
      } catch {
      } finally {
        if (active) {
          setReactionLoading(false)
        }
      }
    }

    loadReaction()

    return () => {
      active = false
    }
  }, [
    group.is_owner,
    story?.id,
    story?.source_type,
  ])

  function openCreatorPage(event) {
    event?.stopPropagation?.()

    const username = String(
      creator?.username || ''
    )
      .trim()
      .replace(/^@+/, '')

    if (!username) {
      return
    }

    onClose()

    if (creator.type === 'author') {
      navigate(
        `/author/page/${encodeURIComponent(username)}`
      )
      return
    }

    navigate(
      `/profile?username=${encodeURIComponent(username)}`
    )
  }

  function goNext() {
    if (
      storyIndex <
      stories.length - 1
    ) {
      setStoryIndex(
        (current) => current + 1
      )
      setProgress(0)
      return
    }

    onClose()
  }

  function goPrevious() {
    if (storyIndex > 0) {
      setStoryIndex(
        (current) => current - 1
      )
      setProgress(0)
      return
    }

    setProgress(0)

    if (videoRef.current) {
      videoRef.current.currentTime = 0
      videoRef.current
        .play()
        .catch(() => {})
    }
  }


  async function toggleReaction(
    nextReactionType
  ) {
    const token = getAuthToken()

    if (
      group.is_owner ||
      !story?.id ||
      !story?.source_type ||
      !token ||
      reactionSaving
    ) {
      return
    }

    try {
      setReactionSaving(true)

      const response = await fetch(
        `${API_BASE_URL}/api/discover-stories/${encodeURIComponent(story.source_type)}/${encodeURIComponent(story.id)}/reaction`,
        {
          method: 'POST',
          headers: {
            Authorization:
              `Bearer ${token}`,
            'Content-Type':
              'application/json',
          },
          body: JSON.stringify({
            reaction_type:
              nextReactionType,
          }),
        }
      )

      const data = await response
        .json()
        .catch(() => ({}))

      if (
        !response.ok ||
        data.ok === false
      ) {
        throw new Error(
          data.message ||
            'Failed to update reaction'
        )
      }

      setReactionType(
        data.reaction_type || null
      )
      setReactionCounts(
        data.counts || {}
      )

      if (data.reaction_type) {
        const meta = getReactionMeta(
          data.reaction_type
        )

        if (meta?.src) {
          setReactionBurst({
            type: data.reaction_type,
            src: meta.src,
            key: `${Date.now()}-${data.reaction_type}`,
          })
        }
      }
    } catch (error) {
      window.alert(
        error.message ||
          'Failed to update reaction'
      )
    } finally {
      setReactionSaving(false)
    }
  }

  async function sendStoryMessage(event) {
    event?.preventDefault?.()
    event?.stopPropagation?.()

    const text = messageText.trim()

    if (
      !text ||
      messageSending ||
      group.is_owner
    ) {
      return
    }

    if (!getAuthToken()) {
      navigate('/login')
      return
    }

    try {
      setMessageSending(true)
      setMessageError('')

      if (creator.type === 'author') {
        if (!creator.id) {
          throw new Error('Author is unavailable')
        }

        await createReaderAuthorMessageRequest({
          authorPageId: creator.id,
          message: text,
        })
      } else {
        const readerUserId = String(
          creator.user_id || creator.id || ''
        ).trim()

        if (!readerUserId) {
          throw new Error('Reader is unavailable')
        }

        const data =
          await createReaderReaderMessageRequest({
            readerUserId,
            message: text,
          })

        const conversation = data?.conversation

        if (!conversation?.id) {
          throw new Error(
            'Conversation was not created'
          )
        }

        if (!data.created) {
          if (
            conversation.can_send ||
            conversation.request_status ===
              'accepted'
          ) {
            await sendChatMessage(
              conversation.id,
              text
            )
          } else if (
            conversation.request_status ===
              'pending'
          ) {
            throw new Error(
              'Waiting for this reader to accept your message request.'
            )
          } else {
            throw new Error(
              'Messages are unavailable for this conversation.'
            )
          }
        }
      }

      setMessageText('')
      window.dispatchEvent(
        new CustomEvent('shadow-chat-updated')
      )
    } catch (error) {
      setMessageError(
        error.message ||
          'Failed to send message'
      )
    } finally {
      setMessageSending(false)
    }
  }

  async function deleteStory() {
    if (
      !story?.id ||
      !['reader', 'author'].includes(
        story.source_type
      )
    ) {
      return
    }

    try {
      setDeleting(true)

      const endpoint =
        story.source_type === 'author'
          ? `/api/author-stories/me/${encodeURIComponent(story.id)}`
          : `/api/reader-stories/me/${encodeURIComponent(story.id)}`

      const response = await fetch(
        `${API_BASE_URL}${endpoint}`,
        {
          method: 'DELETE',
          headers: {
            Authorization:
              `Bearer ${getAuthToken()}`,
          },
        }
      )

      const data = await response
        .json()
        .catch(() => ({}))

      if (
        !response.ok ||
        data.ok === false
      ) {
        throw new Error(
          data.message ||
            'Failed to delete story'
        )
      }

      setDeleteSheetOpen(false)
      onDeleted(
        story.id,
        group.key
      )
    } catch (error) {
      window.alert(
        error.message ||
          'Failed to delete story'
      )
    } finally {
      setDeleting(false)
    }
  }

  async function copyStoryLink() {
    const url = new URL(
      '/discover',
      window.location.origin
    )

    url.searchParams.set(
      'story',
      String(story.id)
    )
    url.searchParams.set(
      'source',
      String(story.source_type || '')
    )

    try {
      await navigator.clipboard.writeText(
        url.toString()
      )
      setOwnerMenuOpen(false)
      setViewerMenuOpen(false)
      window.alert('Story link copied')
    } catch {
      window.prompt(
        'Copy Story Link',
        url.toString()
      )
    }
  }

  
  async function shareStory() {
    if (!story?.id) return

    const url = new URL('/discover', window.location.origin)
    url.searchParams.set('story', String(story.id))
    url.searchParams.set('source', String(story.source_type || ''))

    try {
      if (navigator.share) {
        await navigator.share({
          title: 'Shadow Story',
          url: url.toString(),
        })
        setViewerMenuOpen(false)
      } else {
        await copyStoryLink()
      }
    } catch (error) {
      if (error?.name !== 'AbortError') {
        await copyStoryLink()
      }
    }
  }


  function handleSwipeStart(event) {
    if (event.touches.length !== 1) {
      return
    }

    const touch = event.touches[0]

    swipeStartRef.current = {
      x: touch.clientX,
      y: touch.clientY,
    }
  }

  function handleSwipeEnd(event) {
    if (!swipeStartRef.current) {
      return
    }

    const touch =
      event.changedTouches?.[0]

    if (!touch) {
      swipeStartRef.current = null
      return
    }

    const deltaX =
      touch.clientX -
      swipeStartRef.current.x
    const deltaY =
      touch.clientY -
      swipeStartRef.current.y

    swipeStartRef.current = null

    if (
      deltaY >= 90 &&
      deltaY >
        Math.abs(deltaX) * 1.25
    ) {
      onClose()
    }
  }

  function handleSwipeCancel() {
    swipeStartRef.current = null
  }

  if (!story) return null

const rawTextStyle = story.text_overlay_style

const storyTextLayers = Array.isArray(rawTextStyle?.layers)
  ? rawTextStyle.layers
      .filter((layer) =>
        layer &&
        typeof layer === 'object' &&
        String(layer.text || '').trim()
      )
      .map((layer, index) => ({
        ...normalizeStoryTextSticker(layer),
        id: String(layer.id || `text-${index}`),
      }))
  : rawTextStyle &&
      typeof rawTextStyle === 'object' &&
      (story.text_overlay || story.caption)
    ? [{
        ...normalizeStoryTextSticker({
          ...rawTextStyle,
          text: story.text_overlay || story.caption || '',
        }),
        id: 'legacy',
      }]
    : []

  return (
    <>
      <div className="fixed inset-0 z-[200000] bg-black">
        <div
          className="relative mx-auto h-[100dvh] w-full max-w-[520px] overflow-hidden bg-[#050712]"
          onTouchStart={handleSwipeStart}
          onTouchEnd={handleSwipeEnd}
          onTouchCancel={handleSwipeCancel}
        >
          {story.media_type ===
          'video' ? (
            <video
              key={story.id}
              ref={videoRef}
              src={story.media_url}
              autoPlay
              playsInline
              onTimeUpdate={(
                event
              ) => {
                const duration =
                  Number(
                    event
                      .currentTarget
                      .duration || 0
                  )
                const currentTime =
                  Number(
                    event
                      .currentTarget
                      .currentTime || 0
                  )

                if (duration > 0) {
                  setProgress(
                    Math.min(
                      100,
                      (
                        currentTime /
                        duration
                      ) * 100
                    )
                  )
                }
              }}
              onEnded={() => {
                if (!viewerMenuOpen && !ownerMenuOpen && !deleteSheetOpen) goNext()
              }}
              className="h-full w-full object-contain"
            />
          ) : (
            <>
              <div
                className="absolute inset-0 scale-110 bg-cover bg-center opacity-40 blur-3xl"
                style={{
                  backgroundImage:
                    `url(${story.media_url})`,
                }}
              />

              <img
                key={story.id}
                src={story.media_url}
                alt={story?.alt_text || ''}
                className="relative h-full w-full object-contain"
              />
            </>
          )}

          <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/65 via-transparent to-black/75" />

          <div className="absolute inset-x-0 top-0 z-20 px-3 pt-[max(12px,env(safe-area-inset-top))]">
            <div className="flex gap-1">
              {stories.map(
                (item, index) => {
                  const width =
                    index <
                    storyIndex
                      ? 100
                      : index ===
                          storyIndex
                        ? progress
                        : 0

                  return (
                    <div
                      key={item.id}
                      className="h-1 flex-1 overflow-hidden rounded-full bg-white/30"
                    >
                      <div
                        className="h-full rounded-full bg-white transition-[width] duration-75"
                        style={{
                          width:
                            `${width}%`,
                        }}
                      />
                    </div>
                  )
                }
              )}
            </div>

            <div className="mt-3 flex items-center gap-3">
              <button
                type="button"
                onClick={openCreatorPage}
                className="flex min-w-0 flex-1 items-center gap-3 text-left active:opacity-80"
                aria-label={`Open ${creator.name || 'creator'} page`}
              >
                <ViewerAvatar
                  creator={creator}
                />

                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <div className="truncate text-[13px] font-black text-white">
                      {creator.name ||
                        'Story'}
                    </div>

                    {creator.type ===
                    'author' ? (
                      <span className="rounded-full bg-[#f6b800] px-2 py-0.5 text-[8px] font-black text-[#111827]">
                        AUTHOR
                      </span>
                    ) : null}
                  </div>

                  <div className="mt-0.5 text-[10px] font-bold text-white/65">
                    {formatStoryTime(
                      story.created_at
                    )}
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() =>
                  setTrayOpen(
                    (current) => !current
                  )
                }
                className="flex h-10 w-10 items-center justify-center rounded-full bg-black/25 text-white backdrop-blur active:scale-95"
                aria-label={
                  trayOpen
                    ? 'Hide stories'
                    : 'Show stories'
                }
              >
                <i
                  className={`fa-solid ${
                    trayOpen
                      ? 'fa-chevron-up'
                      : 'fa-chevron-down'
                  } text-[14px]`}
                />
              </button>

              {group.is_owner ? (
                <button
                  type="button"
                  onClick={() =>
                    setOwnerMenuOpen(true)
                  }
                  className="flex h-10 w-10 items-center justify-center rounded-full bg-black/25 text-white backdrop-blur active:scale-95"
                  aria-label="Story options"
                >
                  <i className="fa-solid fa-ellipsis text-[16px]" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() =>
                    setViewerMenuOpen(true)
                  }
                  className="flex h-10 w-10 items-center justify-center rounded-full bg-black/25 text-white backdrop-blur active:scale-95"
                  aria-label="Story options"
                >
                  <i className="fa-solid fa-ellipsis text-[16px]" />
                </button>
              )}

            </div>
          </div>

          {trayOpen ? (
            <div
              data-story-tray
              className="absolute inset-x-0 z-30 border-y border-white/10 bg-black/65 py-3 backdrop-blur-xl"
              style={{
                top:
                  'calc(max(12px, env(safe-area-inset-top)) + 64px)',
              }}
              onTouchStart={(event) =>
                event.stopPropagation()
              }
              onTouchEnd={(event) =>
                event.stopPropagation()
              }
            >
              <div className="no-scrollbar flex gap-3 overflow-x-auto px-4">
                {(allGroups || []).map(
                  (trayGroup) => {
                    const trayCreator =
                      trayGroup.creator || {}
                    const isActive =
                      trayGroup.key === group.key
                    const ringClass =
                      isActive
                        ? 'ring-2 ring-white'
                        : trayGroup.has_unseen
                          ? 'ring-2 ring-[#8b5cf6]'
                          : 'ring-1 ring-white/35'

                    return (
                      <button
                        key={trayGroup.key}
                        type="button"
                        onClick={() => {
                          setTrayOpen(false)
                          onSelectGroup(
                            trayGroup
                          )
                        }}
                        className="w-[58px] shrink-0 text-center active:scale-95"
                        aria-label={`Open ${trayCreator.name || 'Story'}`}
                      >
                        <div
                          className={`mx-auto h-11 w-11 overflow-hidden rounded-full bg-[#111827] ${ringClass}`}
                        >
                          {trayCreator.avatar_url ? (
                            <img
                              src={
                                trayCreator.avatar_url
                              }
                              alt={
                                trayCreator.name || ''
                              }
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <span className="flex h-full w-full items-center justify-center text-[12px] font-black text-white">
                              {getInitial(
                                trayCreator.name
                              )}
                            </span>
                          )}
                        </div>

                        <div className="mt-1 truncate text-[9px] font-bold text-white">
                          {trayGroup.is_owner
                            ? 'Your story'
                            : trayCreator.name ||
                              'Story'}
                        </div>

                        {trayCreator.type ===
                        'author' ? (
                          <div className="mx-auto mt-0.5 w-fit rounded-full bg-[#f6b800] px-1.5 py-0.5 text-[6px] font-black text-[#111827]">
                            AUTHOR
                          </div>
                        ) : null}
                      </button>
                    )
                  }
                )}
              </div>
            </div>
          ) : null}

          <button
            type="button"
            onClick={goPrevious}
            className="absolute bottom-24 left-0 top-24 z-10 w-1/2"
            aria-label="Previous story"
          />

          <button
            type="button"
            onClick={goNext}
            className="absolute bottom-24 right-0 top-24 z-10 w-1/2"
            aria-label="Next story"
          />

          {group.is_owner ? (
            <div className="absolute inset-x-0 bottom-0 z-40 bg-black px-4 pb-[max(16px,env(safe-area-inset-bottom))] pt-3">
              <span className="inline-flex items-center gap-2 text-[13px] font-medium text-white">
                <i className="fa-solid fa-eye text-[13px]" aria-hidden="true" />
                {Number(story.view_count || 0)} {Number(story.view_count || 0) === 1 ? 'view' : 'views'}
              </span>
            </div>
          ) : null}

          {!group.is_owner ? (
            <>
              <style>{`
                @keyframes storyReactionBurstA {
                  0% { opacity: 0; transform: translate3d(0, 12px, 0) scale(.72) rotate(-6deg); }
                  18% { opacity: .95; }
                  100% { opacity: 0; transform: translate3d(-34px, -92px, 0) scale(1.08) rotate(-14deg); }
                }
                @keyframes storyReactionBurstB {
                  0% { opacity: 0; transform: translate3d(0, 14px, 0) scale(.68) rotate(5deg); }
                  22% { opacity: .9; }
                  100% { opacity: 0; transform: translate3d(8px, -108px, 0) scale(.98) rotate(10deg); }
                }
                @keyframes storyReactionBurstC {
                  0% { opacity: 0; transform: translate3d(0, 10px, 0) scale(.7) rotate(8deg); }
                  20% { opacity: .88; }
                  100% { opacity: 0; transform: translate3d(38px, -82px, 0) scale(.92) rotate(16deg); }
                }
              `}</style>

              {reactionBurst ? (
                <div
                  key={reactionBurst.key}
                  className="pointer-events-none absolute bottom-[74px] left-1/2 z-30 h-[120px] w-[170px] -translate-x-1/2"
                  aria-hidden="true"
                >
                  <img
                    src={reactionBurst.src}
                    alt=""
                    className="absolute bottom-0 left-[58px] h-10 w-10 object-contain"
                    style={{
                      animation:
                        'storyReactionBurstA 820ms ease-out forwards',
                    }}
                  />
                  <img
                    src={reactionBurst.src}
                    alt=""
                    className="absolute bottom-0 left-[66px] h-9 w-9 object-contain"
                    style={{
                      animation:
                        'storyReactionBurstB 880ms ease-out 40ms forwards',
                    }}
                  />
                  <img
                    src={reactionBurst.src}
                    alt=""
                    className="absolute bottom-0 left-[72px] h-8 w-8 object-contain"
                    style={{
                      animation:
                        'storyReactionBurstC 780ms ease-out 90ms forwards',
                    }}
                  />
                </div>
              ) : null}

              <div
                className="absolute inset-x-0 bottom-0 z-40 bg-black px-2 pb-[max(10px,env(safe-area-inset-bottom))] pt-2"
                onClick={(event) => event.stopPropagation()}
                onTouchStart={(event) => event.stopPropagation()}
                onTouchEnd={(event) => event.stopPropagation()}
              >
                <article className="mx-auto flex w-full max-w-[520px] items-center gap-1.5">
                  <button
                    type="button"
                    aria-label="Repost this story"
                    onClick={() => navigate('/reader/story/create', {
                      state: {
                        repostStory: {
                          id: story.id,
                          source_type: story.source_type,
                          media_type: story.media_type,
                          media_url: story.media_url,
                          expires_at: story.expires_at,
                          text_overlay: story.text_overlay || story.caption || '',
                          text_overlay_style: story.text_overlay_style || null,
                          alt_text: story.alt_text || '',
                          mention_username: story.mention_username || '',
                          mention_target_type: story.mention_target_type || null,
                          mention_target_id: story.mention_target_id || null,
                          link_url: story.link_url || '',
                          creator_name: creator.name || 'Shadow creator',
                          creator_username: creator.username || '',
                        },
                      },
                    })}
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-[#3a3a3c] text-white/95 transition active:scale-95"
                  >
                    <Repeat2 size={19} strokeWidth={2} aria-hidden="true" />
                  </button>

                  {story.allow_messages !== false ? (
                    <form
                      onSubmit={sendStoryMessage}
                      className="flex h-11 w-[clamp(145px,42vw,190px)] shrink-0 items-center gap-1 rounded-full bg-[#3a3a3c] px-3"
                    >
                      <input
                        type="text"
                        value={messageText}
                        onChange={(event) => {
                          setMessageText(event.target.value)
                          if (messageError) {
                            setMessageError('')
                          }
                        }}
                        onFocus={() => {
                          setMessageFocused(true)
                          videoRef.current?.pause?.()
                        }}
                        onBlur={() => {
                          setMessageFocused(false)
                          if (!viewerMenuOpen && !ownerMenuOpen && !deleteSheetOpen) {
                            videoRef.current?.play?.()?.catch?.(() => {})
                          }
                        }}
                        maxLength={2000}
                        placeholder="Send message..."
                        disabled={messageSending}
                        className="min-w-0 flex-1 bg-transparent text-[13px] font-medium text-white outline-none placeholder:text-white/75 disabled:opacity-60"
                      />
                      {messageText.trim() ? (
                        <button
                          type="submit"
                          disabled={messageSending}
                          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[#60a5fa] active:scale-90 disabled:opacity-50"
                          aria-label="Send message"
                        >
                          <i className="fa-solid fa-paper-plane text-[15px]" />
                        </button>
                      ) : null}
                    </form>
                  ) : null}

                  <div className="no-scrollbar flex min-w-0 flex-1 items-center gap-1 overflow-x-auto overscroll-x-contain scroll-smooth">
                    {REACTIONS.map((reaction) => (
                      <StoryReactionIcon
                        key={reaction.type}
                        reaction={reaction}
                        reactionType={reactionType}
                        count={Number(reactionCounts?.[reaction.type] || 0)}
                        busy={reactionLoading || reactionSaving}
                        onReact={toggleReaction}
                      />
                    ))}
                  </div>
                </article>

                {messageError ? (
                  <div
                    role="alert"
                    className="mx-auto mt-1 max-w-[520px] truncate px-1 text-[10px] font-medium text-[#fca5a5]"
                  >
                    {messageError}
                  </div>
                ) : null}
              </div>
            </>
          ) : null}

{storyTextLayers.length ? (
  <div className="pointer-events-none absolute inset-0 z-20">
    {storyTextLayers.map((layer, index) => {
      const appearance = getStoryStickerAppearance(layer)

      return (
        <div
          key={`${layer.id}-${index}`}
          className="absolute inline-flex max-w-[84%] items-center justify-center"
          style={{
            left: `${layer.x}%`,
            top: `${layer.y}%`,
            transform: `translate(-50%, -50%) rotate(${layer.rotation}deg) scale(${layer.scale})`,
          }}
        >
          <span
            className="inline-flex min-h-[64px] max-w-full items-center justify-center rounded-[12px] px-4 py-3 text-[29px] leading-[1.35]"
            style={{
              backgroundColor: appearance.backgroundColor,
              color: appearance.color,
            }}
          >
            <span
              className="block max-w-full whitespace-pre-wrap break-words"
              style={{
                ...getStoryStickerTypography(layer.font),
                textAlign: 'center',
                WebkitTextStroke: appearance.WebkitTextStroke,
                paintOrder: 'stroke fill',
                textShadow: 'none',
              }}
            >
              {layer.text}
            </span>
          </span>
        </div>
      )
    })}
  </div>
) : story.text_overlay || story.caption ? (
  <div className="pointer-events-none absolute inset-x-6 top-[40%] z-20 text-center">
    <span className="inline-block max-w-full break-words rounded-[14px] bg-black/35 px-4 py-2 text-[28px] font-black leading-tight text-white shadow-lg backdrop-blur-sm">
      {story.text_overlay || story.caption}
    </span>
  </div>
) : null}

{story.mention_username ? (
  <div
    className={`pointer-events-none absolute inset-x-0 z-30 flex justify-center px-5 ${
      group.is_owner ? 'bottom-[112px]' : 'bottom-[178px]'
    }`}
  >
    <button
      type="button"
      disabled={
        !['reader', 'author'].includes(story.mention_target_type) ||
        !story.mention_target_id
      }
      onClick={(event) => {
        event.stopPropagation()
        const username = encodeURIComponent(story.mention_username)
        navigate(
          story.mention_target_type === 'author'
            ? `/author/page/${username}`
            : `/profile?username=${username}`
        )
      }}
      className="pointer-events-auto max-w-full truncate rounded-full bg-white px-4 py-2 text-[15px] font-black text-[#111827] shadow-lg disabled:cursor-default"
    >
      @{story.mention_username}
    </button>
  </div>
) : null}

{story.link_url ? (
  <div
    className={`absolute inset-x-0 z-30 flex justify-center px-5 ${
      group.is_owner
        ? 'bottom-[60px]'
        : 'bottom-[122px]'
    }`}
  >
    <a
      href={story.link_url}
      target="_blank"
      rel="noopener noreferrer"
      onClick={(event) => event.stopPropagation()}
      className="max-w-[85%] truncate rounded-full bg-white/95 px-4 py-2 text-[13px] font-black text-[#111827] shadow-lg"
    >
      <i className="fa-solid fa-link mr-2" />
      {story.link_url.replace(/^https?:\/\//i, '')}
    </a>
  </div>
) : null}
        </div>
      </div>



      <ViewerStoryMenu
        open={viewerMenuOpen}
        creatorName={creator.name || 'this creator'}
        interested={Boolean(choices?.interested?.includes(group.key))}
        onClose={() => setViewerMenuOpen(false)}
        onInterested={() => {
          onChoice('interested', group.key)
          setViewerMenuOpen(false)
        }}
        onNotInterested={() => {
          onChoice('hidden', `${story.source_type}:${story.id}`, story.expires_at)
          setViewerMenuOpen(false)
          onClose()
        }}
        onShare={shareStory}
        onMute={() => {
          onChoice('muted', group.key, {
            name: creator.name || '',
            avatar_url: creator.avatar_url || '',
          })
          setViewerMenuOpen(false)
          onClose()
        }}
        onReport={() => {
          setViewerMenuOpen(false)
          navigate(`/report/story/${encodeURIComponent(story.id)}`, {
            state: {
              targetTitle: `Story from ${creator.name || 'Shadow'}`,
              sourceUrl: window.location.href,
              returnTo: `/discover?story=${encodeURIComponent(story.id)}&source=${encodeURIComponent(story.source_type || '')}`,
              reportContext: 'discover_story',
              sourceType: story.source_type,
            },
          })
        }}
        onCopyLink={copyStoryLink}
        onCreate={() => {
          setViewerMenuOpen(false)
          navigate('/reader/story/create')
        }}
      />


      <OwnerStoryMenu
        open={ownerMenuOpen}
        isAuthor={
          story.source_type === 'author'
        }
        onClose={() =>
          setOwnerMenuOpen(false)
        }
        onCopyLink={copyStoryLink}
        onDelete={() => {
          setOwnerMenuOpen(false)
          setDeleteSheetOpen(true)
        }}
      />

      <DeleteStorySheet
        open={deleteSheetOpen}
        deleting={deleting}
        onClose={() =>
          setDeleteSheetOpen(false)
        }
        onDelete={deleteStory}
      />
    </>
  )
}

export default function DiscoverStorySection() {
  const navigate = useNavigate()
  const [groups, setGroups] =
    useState([])
  const [loading, setLoading] =
    useState(true)
  const [
    activeGroup,
    setActiveGroup,
  ] = useState(null)
  const deepLinkHandledRef =
    useRef(false)

  const [token, setToken] = useState(() => getAuthToken())
  const [choices, setChoices] = useState(() => readStoryChoices(getAuthToken()))
  const [mutedSheetOpen, setMutedSheetOpen] = useState(false)

  useEffect(() => {
    setChoices(readStoryChoices(token))
  }, [token])

  const handleStoryChoice = useCallback((type, key, detail = null) => {
    if (!token || !key || !['interested', 'hidden', 'muted', 'unmute'].includes(type)) return
    const current = readStoryChoices(token)
    const bucket = type === 'unmute' ? 'muted' : type
    const previous = current[bucket]
    let nextItems

    if (type === 'hidden') {
      const expiryTime = Date.parse(String(detail || ''))
      if (!Number.isFinite(expiryTime) || expiryTime <= Date.now()) return
      nextItems = [
        ...previous.filter((item) => item.id !== key),
        { id: key, expires_at: new Date(expiryTime).toISOString() },
      ].slice(-500)
    } else if (type === 'unmute') {
      nextItems = previous.filter((item) => item !== key)
    } else {
      nextItems = type === 'interested' && previous.includes(key)
        ? previous.filter((item) => item !== key)
        : [...new Set([...previous, key])].slice(-500)
    }

    const mutedInfo = { ...current.mutedInfo }
    if (type === 'muted') {
      mutedInfo[key] = {
        name: String(detail?.name || '').slice(0, 100),
        avatar_url: String(detail?.avatar_url || '').slice(0, 1000),
      }
    } else if (type === 'unmute') {
      delete mutedInfo[key]
    }

    const updated = { ...current, [bucket]: nextItems, mutedInfo }
    try {
      const storageKey = `discover-story-choices:${getDiscoverStoryCacheScope(token)}`
      localStorage.setItem(storageKey, JSON.stringify(updated))
    } catch {}
    setChoices(updated)
  }, [token])

  const visibleGroups = useMemo(() => {
    return groups
      .filter((group) => group.is_owner || !choices.muted.includes(group.key))
      .map((group) => {
        if (group.is_owner) return group
        const stories = (group.stories || []).filter(
          (story) => !choices.hidden.some((item) => item.id === `${story.source_type}:${story.id}`)
        )
        return {
          ...group,
          stories,
          has_unseen: stories.some((story) => !story.has_viewed),
        }
      })
      .filter((group) => group.stories?.length)
      .sort((left, right) =>
        Number(right.is_owner) - Number(left.is_owner) ||
        Number(choices.interested.includes(right.key)) -
        Number(choices.interested.includes(left.key))
      )
  }, [groups, choices])

  const mutedCreators = useMemo(() => choices.muted.map((key) => {
    const stored = choices.mutedInfo?.[key] || {}
    const existing = groups.find((group) => group.key === key)?.creator || {}
    const type = key.startsWith('author:') ? 'Author' : 'Reader'
    return {
      key,
      name: stored.name || existing.name || `${type} creator`,
      avatar_url: stored.avatar_url || existing.avatar_url || '',
      type,
    }
  }), [choices.muted, choices.mutedInfo, groups])

  useEffect(() => {
    if (!token) setMutedSheetOpen(false)
  }, [token])

  useEffect(() => {
    const updateToken = () => setToken(getAuthToken())
    window.addEventListener('focus', updateToken)
    window.addEventListener('storage', updateToken)
    return () => {
      window.removeEventListener('focus', updateToken)
      window.removeEventListener('storage', updateToken)
    }
  }, [])

  const requestHeaders = useMemo(
    () =>
      token
        ? {
            Authorization:
              `Bearer ${token}`,
          }
        : {},
    [token]
  )

  const storyCacheKey = useMemo(
    () =>
      getDiscoverStoryCacheKey(token),
    [token]
  )

  useEffect(() => {
    if (
      deepLinkHandledRef.current ||
      !groups.length
    ) {
      return
    }

    const params = new URLSearchParams(
      window.location.search
    )
    const storyId =
      params.get('story') || ''
    const sourceType =
      params.get('source') || ''

    if (!storyId) {
      deepLinkHandledRef.current = true
      return
    }

    const matchedGroup = visibleGroups.find(
      (group) =>
        (group.stories || []).some(
          (item) =>
            String(item.id) ===
              String(storyId) &&
            (!sourceType ||
              item.source_type ===
                sourceType)
        )
    )

    if (matchedGroup) {
      setActiveGroup(matchedGroup)
    }

    deepLinkHandledRef.current = true
  }, [visibleGroups])

  useEffect(() => {
    let alive = true
    let requestRunning = false
    let lastNetworkRequestAt = 0
    let refreshAfterRequest = false

    async function loadStories({ force = false, followingChanged = false } = {}) {
      if (!token) {
        if (alive) {
          setGroups([])
          setActiveGroup(null)
          setLoading(false)
        }
        return
      }

      if (requestRunning) {
        if (followingChanged) refreshAfterRequest = true
        return
      }

      requestRunning = true
      let hasCachedGroups = false

      try {
        const cached = await loadHomeCache(storyCacheKey, {
          maxAgeMs: DISCOVER_STORY_CACHE_MAX_AGE_MS,
          allowExpired: true,
        })

        if (!alive) return

        if (Array.isArray(cached?.data?.groups)) {
          hasCachedGroups = true
          const cachedGroups = removeExpiredStoryGroups(cached.data.groups)
          setGroups(cachedGroups)
          setLoading(false)

          if (
            !force &&
            cached.isFresh &&
            (cachedGroups.length > 0 || cached.ageMs < 60 * 1000)
          ) {
            return
          }
        }

        if (!hasCachedGroups) setLoading(true)

        lastNetworkRequestAt = Date.now()
        const data = await runDiscoverStoryRequest(storyCacheKey, async () => {
          const mutedCreators = readStoryChoices(token).muted
            .filter((key) => /^(?:author|reader):[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(key))
            .slice(-100)
          const feedQuery = new URLSearchParams({ limit: '20' })
          if (mutedCreators.length) {
            feedQuery.set('exclude_creators', mutedCreators.join(','))
          }
          const response = await fetch(
            `${API_BASE_URL}/api/discover-stories/feed?${feedQuery.toString()}`,
            {
              headers: requestHeaders,
              cache: 'no-store',
            }
          )
          const payload = await response.json().catch(() => ({}))

          if (!response.ok || payload.ok === false) {
            throw new Error(payload.message || 'Failed to load stories')
          }
          return payload
        })

        if (!alive) return

        const nextGroups = removeExpiredStoryGroups(data.groups)
        setGroups(nextGroups)
        setActiveGroup((current) => {
          if (!current) return current
          return nextGroups.find((group) => group.key === current.key) || null
        })

        await saveHomeCache(
          storyCacheKey,
          { groups: nextGroups },
          { maxAgeMs: DISCOVER_STORY_CACHE_MAX_AGE_MS }
        )
      } catch {
        if (alive && !hasCachedGroups) setGroups([])
      } finally {
        requestRunning = false
        if (alive) {
          setLoading(false)
          if (refreshAfterRequest) {
            refreshAfterRequest = false
            void loadStories({ force: true })
          }
        }
      }
    }

    function handlePageReturn() {
      if (document.visibilityState !== 'visible') return
      setChoices(readStoryChoices(token))
      if (Date.now() - lastNetworkRequestAt < 60 * 1000) return
      void loadStories({ force: true })
    }

    function handleFollowingChanged() {
      if (document.visibilityState !== 'visible') return
      void loadStories({ force: true, followingChanged: true })
    }

    void loadStories({ force: true })
    window.addEventListener('focus', handlePageReturn)
    document.addEventListener('visibilitychange', handlePageReturn)
    window.addEventListener('shadow:story-follow-updated', handleFollowingChanged)

    return () => {
      alive = false
      window.removeEventListener('focus', handlePageReturn)
      document.removeEventListener('visibilitychange', handlePageReturn)
      window.removeEventListener('shadow:story-follow-updated', handleFollowingChanged)
    }
  }, [requestHeaders, storyCacheKey, token])

  const handleViewed = useCallback(
    (
      storyId,
      sourceType,
      viewCount
    ) => {
      function updateGroup(group) {
        if (!group) return group

        const nextStories =
          (group.stories || []).map(
            (story) =>
              story.id === storyId &&
              story.source_type ===
                sourceType
                ? {
                    ...story,
                    has_viewed: true,
                    view_count:
                      viewCount,
                  }
                : story
          )

        return {
          ...group,
          stories: nextStories,
          has_unseen:
            nextStories.some(
              (story) =>
                !story.has_viewed
            ),
        }
      }

      setGroups((current) => {
        const next =
          current.map(updateGroup)

        void saveHomeCache(
          storyCacheKey,
          {
            groups: next,
          },
          {
            maxAgeMs:
              DISCOVER_STORY_CACHE_MAX_AGE_MS,
          }
        )

        return next
      })

      setActiveGroup(
        (current) =>
          updateGroup(current)
      )
    },
    [storyCacheKey]
  )

  const handleDeleted =
    useCallback(
      (storyId, groupKey) => {
        setGroups((current) => {
          const next = current
            .map((group) => {
              if (
                group.key !== groupKey
              ) {
                return group
              }

              const stories = (
                group.stories || []
              ).filter(
                (story) =>
                  story.id !== storyId
              )

              if (!stories.length) {
                return null
              }

              return {
                ...group,
                stories,
                has_unseen:
                  stories.some(
                    (story) =>
                      !story.has_viewed
                  ),
              }
            })
            .filter(Boolean)

          void saveHomeCache(
            storyCacheKey,
            {
              groups: next,
            },
            {
              maxAgeMs:
                DISCOVER_STORY_CACHE_MAX_AGE_MS,
            }
          )

          return next
        })

        setActiveGroup(
          (current) => {
            if (
              !current ||
              current.key !== groupKey
            ) {
              return current
            }

            const stories = (
              current.stories || []
            ).filter(
              (story) =>
                story.id !== storyId
            )

            if (!stories.length) {
              return null
            }

            return {
              ...current,
              stories,
              has_unseen:
                stories.some(
                  (story) =>
                    !story.has_viewed
                ),
            }
          }
        )
      },
      [storyCacheKey]
    )

  return (
    <>
      <section className="bg-white py-[6px] sm:rounded-[12px]">
        <div className="no-scrollbar flex gap-1 overflow-x-auto px-3 sm:px-3">
          <StaticStoryCard
            item={CREATE_STORY_ITEM}
            onClick={() =>
              navigate(
                '/reader/story/create'
              )
            }
          />

          {visibleGroups.map((group) => (
            <StoryCard
              key={group.key}
              group={group}
              onClick={() =>
                setActiveGroup(group)
              }
            />
          ))}

          {mutedCreators.length > 0 ? (
            <button
              type="button"
              aria-label={`Manage ${mutedCreators.length} muted story creators`}
              onClick={() => setMutedSheetOpen(true)}
              className="flex h-[168px] w-[102px] shrink-0 flex-col items-center justify-center gap-2 rounded-[8px] border border-[#e5e7eb] bg-[#f3f4f7] px-2 text-center text-[#374151] active:scale-[0.98] sm:h-[170px] sm:w-[104px] dark:border-[#4b5563] dark:bg-[#30313a] dark:text-white"
            >
              <i className="fa-solid fa-volume-xmark text-[23px]" aria-hidden="true" />
              <span className="text-[12px] font-semibold">Muted stories</span>
              <span className="text-[10px] opacity-70">{mutedCreators.length} creators</span>
            </button>
          ) : null}

          {loading ? (
            <div className="h-[168px] w-[102px] shrink-0 animate-pulse rounded-[8px] bg-gradient-to-br from-gray-200 to-gray-100 sm:h-[170px] sm:w-[104px]" />
          ) : null}
        </div>
      </section>

      <MutedStoriesSheet
        open={mutedSheetOpen}
        creators={mutedCreators}
        onClose={() => setMutedSheetOpen(false)}
        onUnmute={(key) => {
          handleStoryChoice('unmute', key)
          if (mutedCreators.length <= 1) setMutedSheetOpen(false)
        }}
      />

      {activeGroup ? (
        <StoryViewer
          group={activeGroup}
          allGroups={visibleGroups}
          choices={choices}
          onChoice={handleStoryChoice}
          onSelectGroup={(nextGroup) =>
            setActiveGroup(nextGroup)
          }
          onClose={() =>
            setActiveGroup(null)
          }
          onViewed={handleViewed}
          onDeleted={handleDeleted}
        />
      ) : null}
    </>
  )
}
