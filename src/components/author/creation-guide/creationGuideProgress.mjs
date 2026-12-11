export const GUIDE_STAGES = Object.freeze([
  'story',
  'editor',
  'pages',
  'publish',
])

const TYPES = {
  novel: ['story', 'editor', 'publish', 'skip-all'],
  manga: ['story', 'editor', 'pages', 'publish', 'skip-all'],
  chat_story: ['editor', 'skip-all'],
}

const PREFIX = 'shadow_author_tutorial_account_v1:'

const valid = new Set(
  Object.entries(TYPES).flatMap(
    ([type, stages]) =>
      [...stages, 'completed'].map(
        stage => `${type}:${stage}`
      )
  )
)

export function guideKey(type, stage) {
  const key = `${type}:${stage}`

  if (!valid.has(key) || stage === 'completed') {
    throw new Error('Invalid tutorial stage')
  }

  return key
}

function clean(value) {
  return Object.fromEntries(
    Object.entries(value || {}).filter(
      ([key, flag]) =>
        valid.has(key) && flag === true
    )
  )
}

function covered(flags, key) {
  const type = key.split(':')[0]

  return Boolean(
    flags[key] ||
    flags[`${type}:completed`] ||
    flags[`${type}:skip-all`]
  )
}

export function createGuideProgressStore({
  getUserId,
  getStorage,
  send,
  notify = () => {},
}) {
  const records = new Map()
  const running = new Map()

  function disk(id) {
    try {
      return JSON.parse(
        getStorage()?.getItem(PREFIX + id) || 'null'
      ) || {}
    } catch {
      return {}
    }
  }

  function merge(id, incoming = {}) {
    const prior = records.get(id) || {}
    const cached = disk(id)

    const confirmed = {
      ...clean(prior.confirmed),
      ...clean(cached.confirmed),
      ...clean(incoming.confirmed),
    }

    const pending = [
      ...new Set([
        ...(prior.pending || []),
        ...(Array.isArray(cached.pending)
          ? cached.pending
          : []),
        ...(incoming.pending || []),
      ]),
    ].filter(
      key =>
        valid.has(key) &&
        !key.endsWith(':completed') &&
        !covered(confirmed, key)
    )

    const next = {
      known:
        prior.known === true ||
        cached.known === true ||
        incoming.known === true,
      confirmed,
      pending,
    }

    records.set(id, next)

    return next
  }

  function record(id) {
    return records.get(id) || merge(id)
  }

  function save(id, incoming) {
    const before = JSON.stringify(record(id))
    const next = merge(id, incoming)

    try {
      getStorage()?.setItem(
        PREFIX + id,
        JSON.stringify(next)
      )
    } catch {}

    if (
      before !== JSON.stringify(next) &&
      getUserId() === id
    ) {
      notify()
    }

    return next
  }

  function accept(id, flags) {
    if (
      !id ||
      !flags ||
      typeof flags !== 'object' ||
      Array.isArray(flags)
    ) {
      return false
    }

    save(id, {
      known: true,
      confirmed: flags,
    })

    return true
  }

  function known(id = getUserId()) {
    return Boolean(id && record(id).known)
  }

  function pending(type, stage) {
    const key = guideKey(type, stage)
    const id = getUserId()

    // Unknown account state must not show a tutorial.
    if (!known(id)) return false

    const state = record(id)

    const flags = {
      ...state.confirmed,
      ...Object.fromEntries(
        state.pending.map(k => [k, true])
      ),
    }

    return !covered(flags, key)
  }

  function flush(id = getUserId()) {
    if (
      !id ||
      getUserId() !== id ||
      !known(id) ||
      !record(id).pending.length
    ) {
      return Promise.resolve()
    }

    if (running.has(id)) {
      return running.get(id)
    }

    const task = Promise.resolve()
      .then(async () => {
        while (getUserId() === id) {
          const state = merge(id)

          const key =
            state.pending.find(
              k => k.endsWith(':skip-all')
            ) || state.pending[0]

          if (!key) break

          const [type, stage] = key.split(':')

          try {
            const flags = await send(id, type, stage)

            if (
              !flags ||
              typeof flags !== 'object' ||
              !covered(clean(flags), key)
            ) {
              break
            }

            accept(id, flags)
          } catch {
            // Keep pending changes. No continuous retry.
            break
          }
        }
      })
      .finally(() => running.delete(id))

    running.set(id, task)

    return task
  }

  function complete(type, stage) {
    const id = getUserId()

    if (!id || !pending(type, stage)) return

    save(id, {
      pending: [guideKey(type, stage)],
    })

    void flush(id)
  }

  function syncStorage(id = getUserId()) {
    if (!id) return

    const before = JSON.stringify(record(id))
    const next = merge(id)

    if (before !== JSON.stringify(next)) {
      notify()
    }
  }

  return {
    accept,
    known,
    pending,
    complete,
    flush,
    syncStorage,
  }
}

let store

export function configureGuideProgress(value) {
  store = value
}

export function isGuidePending(type, stage) {
  return store?.pending(type, stage) ?? false
}

export function finishGuideStage(type, stage) {
  store?.complete(type, stage)
}

export function skipAllGuideStages(type) {
  store?.complete(type, 'skip-all')
}
