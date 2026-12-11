import {
  createGuideProgressStore,
  configureGuideProgress,
} from './creationGuideProgress.mjs'

import {
  getActiveReaderToken,
  getActiveReaderUser,
  getReaderSessionIdentity,
  isActiveReaderSession,
} from '../../../utils/readerActiveAccount'

import {
  subscribeReaderAccountChanges,
} from '../../../utils/readerAccountSessionManager'

import { API_BASE_URL } from '../../../config/api'

const CHANGE_EVENT =
  'shadow-author-creation-guide-change'

const bootstrapAttempted = new Set()

let installed = false
let previousSession = ''

function activeIdentity() {
  return getReaderSessionIdentity(
    getActiveReaderToken()
  )
}

function activeUserId() {
  return activeIdentity()?.userId || ''
}

function notify() {
  window.dispatchEvent(new Event(CHANGE_EVENT))
}

const store = createGuideProgressStore({
  getUserId: activeUserId,
  getStorage: () => localStorage,
  notify,

  send: async (userId, type, stage) => {
    const token = getActiveReaderToken()
    const identity = getReaderSessionIdentity(token)

    if (!identity || identity.userId !== userId) {
      throw new Error('ACCOUNT_CHANGED')
    }

    const response = await fetch(
      `${API_BASE_URL}/api/users/me/author-tutorial`,
      {
        method: 'PUT',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ type, stage }),
      }
    )

    if (!response.ok) {
      throw new Error('TUTORIAL_SAVE_FAILED')
    }

    const data = await response.json()

    if (!data.ok || !isActiveReaderSession(token)) {
      throw new Error('ACCOUNT_CHANGED_OR_SAVE_FAILED')
    }

    return data.author_tutorial_progress
  },
})

configureGuideProgress(store)

export function acceptAuthorTutorialAccount(
  user,
  token = getActiveReaderToken()
) {
  const identity = getReaderSessionIdentity(token)

  if (
    !identity ||
    !isActiveReaderSession(token) ||
    String(user?.id || '') !== identity.userId
  ) {
    return false
  }

  return store.accept(
    identity.userId,
    user.author_tutorial_progress
  )
}

async function initializeAccount() {
  const token = getActiveReaderToken()
  const identity = getReaderSessionIdentity(token)

  if (!identity) {
    previousSession = ''
    notify()
    return
  }

  const sessionKey = [
    identity.userId,
    identity.sessionId,
    identity.jwtId,
  ].join(':')

  const sessionChanged =
    previousSession !== sessionKey

  previousSession = sessionKey

  // Reuse the existing login account payload.
  acceptAuthorTutorialAccount(
    getActiveReaderUser(),
    token
  )

  if (sessionChanged) notify()

  // Known accounts need no separate read request.
  if (store.known(identity.userId)) {
    if (sessionChanged) {
      void store.flush(identity.userId)
    }

    return
  }

  // Compatibility for sessions created before migration.
  if (
    navigator.onLine === false ||
    bootstrapAttempted.has(sessionKey)
  ) {
    return
  }

  bootstrapAttempted.add(sessionKey)

  try {
    const response = await fetch(
      `${API_BASE_URL}/api/users/me`,
      {
        headers: {
          Authorization: `Bearer ${token}`,
        },
        cache: 'no-store',
      }
    )

    if (!response.ok) return

    const data = await response.json()

    if (
      acceptAuthorTutorialAccount(data.user, token)
    ) {
      void store.flush(identity.userId)
    }
  } catch {
    // No polling or repeated read loop.
  }
}

export function installAuthorTutorialAccount() {
  if (installed) return

  installed = true

  subscribeReaderAccountChanges(() => {
    void initializeAccount()
  })

  window.addEventListener('online', () => {
    void initializeAccount()
    void store.flush()
  })

  window.addEventListener('storage', event => {
    const userId = activeUserId()

    if (
      userId &&
      event.key ===
        `shadow_author_tutorial_account_v1:${userId}`
    ) {
      store.syncStorage(userId)
    }
  })

  void initializeAccount()
}
