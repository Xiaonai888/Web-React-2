const API_BASE_URL =
  import.meta.env.VITE_API_URL ||
  (window.location.hostname === 'localhost' ||
  window.location.hostname === '127.0.0.1'
    ? 'http://localhost:5000'
    : 'https://shadow-backend-kucw.onrender.com')

const QUEUE_PREFIX = 'shadow_story_reaction_queue_v1:'
const CLOCK_KEY = 'shadow_server_clock_v1'
const CLOCK_MAX_AGE_MS = 6 * 60 * 60 * 1000
const FLUSH_DELAY_MS = 2000
const MAX_BATCH_SIZE = 200
const RETRY_DELAYS_MS = [5000, 15000, 30000, 60000, 120000]

let flushTimer = null
let flushPromise = null
let retryAttempt = 0
let clockSyncPromise = null
let serverAnchorMs = 0
let performanceAnchorMs = 0
let listenersStarted = false

function getReaderToken() {
  return (
    sessionStorage.getItem('shadow_reader_token') ||
    localStorage.getItem('shadow_reader_token') ||
    ''
  )
}

function getReaderId() {
  try {
    const raw =
      localStorage.getItem('shadow_reader_user') ||
      sessionStorage.getItem('shadow_reader_user') ||
      ''

    if (!raw) return ''

    const user = JSON.parse(raw)

    return String(
      user?.id ||
      user?.user_id ||
      ''
    ).trim()
  } catch {
    return ''
  }
}

function getQueueKey() {
  const readerId = getReaderId()
  return readerId
    ? `${QUEUE_PREFIX}${readerId}`
    : ''
}

function readQueue(key = getQueueKey()) {
  if (!key) return new Map()

  try {
    const value = JSON.parse(
      localStorage.getItem(key) || '{}'
    )

    if (!value || typeof value !== 'object' || Array.isArray(value)) {
      return new Map()
    }

    // Story IDs are data, not object properties. Keep the existing storage
    // format, but only accept queue entries matching their stored story ID.
    return new Map(
      Object.entries(value).filter(([storyId, event]) =>
        event && typeof event === 'object' && !Array.isArray(event) &&
        storyId !== '' && String(event.story_id ?? '') === storyId
      )
    )
  } catch {
    return new Map()
  }
}

function writeQueue(queue, key = getQueueKey()) {
  if (!key) return

  if (!queue.size) {
    localStorage.removeItem(key)
    return
  }

  localStorage.setItem(
    key,
    JSON.stringify(Object.fromEntries(queue))
  )
}

function setClockAnchor(serverMs) {
  serverAnchorMs = Number(serverMs || 0)
  performanceAnchorMs = performance.now()
}

function readCachedClock() {
  try {
    const cached = JSON.parse(
      sessionStorage.getItem(CLOCK_KEY) || 'null'
    )

    if (
      !cached?.server_ms ||
      !cached?.saved_at ||
      Date.now() - Number(cached.saved_at) >
        CLOCK_MAX_AGE_MS
    ) {
      return false
    }

    const estimatedServerMs =
      Number(cached.server_ms) +
      Math.max(
        0,
        Date.now() -
          Number(cached.saved_at)
      )

    setClockAnchor(estimatedServerMs)
    return true
  } catch {
    return false
  }
}

async function syncServerClock(force = false) {
  if (
    !force &&
    serverAnchorMs > 0
  ) {
    return serverAnchorMs
  }

  if (
    !force &&
    readCachedClock()
  ) {
    return serverAnchorMs
  }

  if (clockSyncPromise) {
    return clockSyncPromise
  }

  clockSyncPromise = (async () => {
    const startedAt = Date.now()

    try {
      const response = await fetch(
        `${API_BASE_URL}/health`,
        {
          method: 'GET',
          cache: 'no-store',
        }
      )

      const data =
        await response
          .json()
          .catch(() => ({}))

      const finishedAt = Date.now()
      const serverMs = Date.parse(
        String(data?.time || '')
      )

      if (
        !response.ok ||
        !Number.isFinite(serverMs)
      ) {
        throw new Error(
          'Server clock sync failed'
        )
      }

      const midpoint =
        startedAt +
        (finishedAt - startedAt) / 2

      const estimatedServerNow =
        serverMs +
        (finishedAt - midpoint)

      setClockAnchor(
        estimatedServerNow
      )

      sessionStorage.setItem(
        CLOCK_KEY,
        JSON.stringify({
          server_ms:
            estimatedServerNow,
          saved_at: finishedAt,
        })
      )

      return serverAnchorMs
    } catch {
      setClockAnchor(Date.now())
      return serverAnchorMs
    } finally {
      clockSyncPromise = null
    }
  })()

  return clockSyncPromise
}

function getServerNowIso() {
  if (!serverAnchorMs) {
    readCachedClock()
  }

  const nowMs = serverAnchorMs
    ? serverAnchorMs +
      (
        performance.now() -
        performanceAnchorMs
      )
    : Date.now()

  return new Date(
    nowMs
  ).toISOString()
}

const STORY_REACTION_EVENT_ID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

function createStoryReactionEventId() {
  if (
    typeof crypto !== 'undefined' &&
    typeof crypto.randomUUID === 'function'
  ) {
    return crypto.randomUUID()
  }

  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'
    .replace(
      /[xy]/g,
      (character) => {
        const random =
          Math.floor(
            Math.random() * 16
          )

        const value =
          character === 'x'
            ? random
            : (random & 0x3) | 0x8

        return value.toString(16)
      }
    )
}

function ensureStoryReactionEventIds(queue, key = getQueueKey()) {
  let changed = false

  for (const event of queue.values()) {
    if (
      STORY_REACTION_EVENT_ID_PATTERN.test(
        String(event?.event_id || '')
      )
    ) {
      continue
    }

    event.event_id =
      createStoryReactionEventId()
    changed = true
  }

  if (changed) {
    writeQueue(queue, key)
  }

  return queue
}

function clearFlushTimer() {
  if (flushTimer) {
    window.clearTimeout(
      flushTimer
    )
    flushTimer = null
  }
}

function scheduleFlush(
  delay = FLUSH_DELAY_MS
) {
  clearFlushTimer()

  flushTimer =
    window.setTimeout(() => {
      flushTimer = null
      void flushStoryReactionQueue()
    }, Math.max(0, delay))
}

function scheduleRetry() {
  if (!navigator.onLine) return

  if (
    retryAttempt >=
    RETRY_DELAYS_MS.length
  ) {
    return
  }

  const delay =
    RETRY_DELAYS_MS[
      retryAttempt
    ]

  retryAttempt += 1
  scheduleFlush(delay)
}

function sameQueuedEvent(
  current,
  sent
) {
  return (
    current?.story_id ===
      sent?.story_id &&
    current?.event_id ===
      sent?.event_id &&
    current?.liked ===
      sent?.liked &&
    current?.reaction_type ===
      sent?.reaction_type &&
    current?.occurred_at ===
      sent?.occurred_at
  )
}

async function flushQueueInternal(
  keepalive = false
) {
  const token = getReaderToken()

  const queueKey = getQueueKey()
  if (!token || !queueKey) return null

  const queue =
    ensureStoryReactionEventIds(
      readQueue(queueKey), queueKey
    )
  const events =
    Array.from(queue.values())
      .slice(
        0,
        MAX_BATCH_SIZE
      )

  if (!events.length) {
    retryAttempt = 0
    return null
  }

  if (!navigator.onLine) {
    return null
  }

  try {
    const response = await fetch(
      `${API_BASE_URL}/api/reactions/story/batch/toggle`,
      {
        method: 'POST',
        headers: {
          'Content-Type':
            'application/json',
          Authorization:
            `Bearer ${token}`,
        },
        body: JSON.stringify({
          events,
        }),
        keepalive,
      }
    )

    const data =
      await response
        .json()
        .catch(() => ({}))

    if (
      !response.ok ||
      data?.ok === false
    ) {
      throw new Error(
        data?.message ||
        'Reaction batch failed'
      )
    }

    // A response may arrive after the reader switches accounts.
    // Update only the storage queue belonging to the original request.
    const latestQueue = readQueue(queueKey)

    for (const sent of events) {
      const storyKey = String(sent.story_id)
      const current = latestQueue.get(storyKey)

      if (
        sameQueuedEvent(
          current,
          sent
        )
      ) {
        latestQueue.delete(storyKey)
      }
    }

    writeQueue(latestQueue, queueKey)
    retryAttempt = 0

    if (hasPendingStoryReactions()) {
      scheduleFlush(0)
    }

    return data
  } catch {
    scheduleRetry()
    return null
  }
}

export async function flushStoryReactionQueue(
  options = {}
) {
  if (flushPromise) {
    return flushPromise
  }

  flushPromise =
    flushQueueInternal(
      Boolean(
        options?.keepalive
      )
    ).finally(() => {
      flushPromise = null
    })

  return flushPromise
}

export async function queueStoryReaction({
  storyId,
  liked,
  reactionType = 'love',
}) {
  startStoryReactionQueueListeners()
  const safeStoryId =
    String(storyId || '').trim()
  const token = getReaderToken()
  const readerId = getReaderId()

  if (
    !safeStoryId ||
    !token ||
    !readerId
  ) {
    return {
      ok: false,
      reason: 'login_required',
    }
  }

  await syncServerClock()

  if (getReaderId() !== readerId || !getReaderToken()) {
    return { ok: false, reason: 'login_required' }
  }

  const queueKey = `${QUEUE_PREFIX}${readerId}`
  const queue =
    ensureStoryReactionEventIds(
      readQueue(queueKey), queueKey
    )

  const event = {
    story_id: safeStoryId,
    event_id:
      createStoryReactionEventId(),
    liked:
      liked === true,
    reaction_type:
      String(
        reactionType ||
        'love'
      )
        .trim()
        .toLowerCase(),
    occurred_at:
      getServerNowIso(),
  }

  queue.set(safeStoryId, event)
  writeQueue(queue, queueKey)
  retryAttempt = 0

  if (
    queue.size >=
    MAX_BATCH_SIZE
  ) {
    scheduleFlush(0)
  } else {
    scheduleFlush()
  }

  return {
    ok: true,
    pending: true,
    event,
  }
}

export function getPendingStoryReaction(
  storyId
) {
  const safeStoryId =
    String(storyId || '').trim()

  if (!safeStoryId) {
    return null
  }

  return (
    readQueue().get(safeStoryId) || null
  )
}

export function hasPendingStoryReactions() {
  return (
    readQueue().size > 0
  )
}

export async function initializeStoryReactionQueue() {
  startStoryReactionQueueListeners()

  if (!hasPendingStoryReactions()) {
    return {
      server_time: null,
      pending: 0,
    }
  }

  await syncServerClock()

  if (navigator.onLine) {
    scheduleFlush(500)
  }

  return {
    server_time:
      getServerNowIso(),
    pending:
      readQueue().size,
  }
}

export function startStoryReactionQueueListeners() {
  if (listenersStarted) return

  listenersStarted = true

  window.addEventListener(
    'online',
    () => {
      retryAttempt = 0

      if (
        hasPendingStoryReactions()
      ) {
        scheduleFlush(0)
      }
    }
  )

  window.addEventListener(
    'visibilitychange',
    () => {
      if (
        document.visibilityState ===
          'visible' &&
        hasPendingStoryReactions()
      ) {
        retryAttempt = 0
        scheduleFlush(250)
      }
    }
  )

  window.addEventListener(
    'pagehide',
    () => {
      if (
        hasPendingStoryReactions()
      ) {
        void flushStoryReactionQueue({
          keepalive: true,
        })
      }
    }
  )
}
