import './utils/webUploadMonitor.js'
import React from 'react'
import ReactDOM from 'react-dom/client'
import './index.css'
import './i18n'
import App from './App.jsx'
import AppErrorBoundary from './components/AppErrorBoundary.jsx'
import { installApiAuthFetch } from './utils/installApiAuthFetch'
import { installPaidContentRequirementFetch } from './utils/installPaidContentRequirementFetch'
import { installHomePublicCacheFetch } from './utils/installHomePublicCacheFetch'
import { installReaderEpisodeCacheFetch } from './utils/installReaderEpisodeCacheFetch'
import { installReaderPresenceTracking } from './utils/installReaderPresenceTracking'
import { loadReaderEpisodeCache } from './utils/readerEpisodeCache'
import { installMangaImageCacheControl } from './utils/mangaImageCacheControl'
import { installTemporaryCacheManagement } from './utils/temporaryCacheManager'
import { installAuthorNotificationDiagnostics } from './utils/authorNotificationDiagnostics'
import {
  initializeStoryReactionQueue,
} from './services/storyReactionQueue'
import {
  initializeCommentQueue,
} from './services/commentQueue'
import { installStorySyncResume } from './utils/storySyncResume'
import { installImageLoadDiagnostics } from './utils/installImageLoadDiagnostics'
import { installReaderHealthMonitor } from './utils/installReaderHealthMonitor'
import { installRequestOriginDiagnostics } from './utils/requestOriginDiagnostics'
import {
  installAuthorTutorialAccount,
} from './components/author/creation-guide/authorTutorialAccount'

installApiAuthFetch()
installAuthorTutorialAccount()
installPaidContentRequirementFetch()
installHomePublicCacheFetch()
const isIOS = /iPhone|iPad|iPod/.test(navigator.userAgent) ||
  (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
if (!isIOS) installReaderEpisodeCacheFetch()
installReaderPresenceTracking()
installMangaImageCacheControl()
installTemporaryCacheManagement()
installAuthorNotificationDiagnostics()
void initializeStoryReactionQueue()
void initializeCommentQueue()
installStorySyncResume()
installImageLoadDiagnostics()
installReaderHealthMonitor()
installRequestOriginDiagnostics()

window.addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault()
  window.__shadowInstallPrompt = event
  window.dispatchEvent(new Event('shadow-install-ready'))
})

window.addEventListener('appinstalled', () => {
  window.__shadowInstallPrompt = null
  window.dispatchEvent(new Event('shadow-app-installed'))
})

const APP_UPDATE_MIN_CHECK_GAP_MS = 60 * 1000
const APP_UPDATE_POLL_INTERVAL_MS = 5 * 60 * 1000

let appUpdateCheckRunning = false
let lastAppUpdateCheckAt = 0

async function checkForAppUpdate({ force = false } = {}) {
  if (appUpdateCheckRunning) return

  const now = Date.now()

  if (
    !force &&
    now - lastAppUpdateCheckAt < APP_UPDATE_MIN_CHECK_GAP_MS
  ) {
    return
  }

  appUpdateCheckRunning = true
  lastAppUpdateCheckAt = now

  try {
    const response = await fetch(`/app-version.json?t=${now}`, {
      cache: 'no-store',
    })

    if (!response.ok) return

    const data = await response.json()
    const remoteVersion = String(data?.version || '')
    const currentVersion = String(__APP_BUILD_VERSION__ || '')

    if (remoteVersion && currentVersion && remoteVersion !== currentVersion) {
  const nextUrl = new URL(window.location.href)
  if (nextUrl.searchParams.get('_shadow_build') === remoteVersion) return
  nextUrl.searchParams.set('_shadow_build', remoteVersion)
  window.location.replace(nextUrl.href)
}
  } catch {
    return
  } finally {
    appUpdateCheckRunning = false
  }
}

const MANGA_CACHE_SW_VERSION = String(__APP_BUILD_VERSION__)
const MANGA_PERSIST_ATTEMPT_KEY =
  'shadow_manga_persist_attempt_v1'
const MANGA_PERSIST_RETRY_MS =
  30 * 24 * 60 * 60 * 1000

let mangaPersistRequest = null

async function requestMangaPersistentStorage() {
  if (
    !navigator.storage?.persist ||
    !navigator.storage?.persisted
  ) {
    return false
  }

  try {
    if (await navigator.storage.persisted()) {
      return true
    }

    const lastAttempt = Number(
      localStorage.getItem(
        MANGA_PERSIST_ATTEMPT_KEY
      ) || 0
    )

    if (
      lastAttempt > 0 &&
      Date.now() - lastAttempt <
        MANGA_PERSIST_RETRY_MS
    ) {
      return false
    }

    if (mangaPersistRequest) {
      return mangaPersistRequest
    }

    mangaPersistRequest = (async () => {
      try {
        localStorage.setItem(
          MANGA_PERSIST_ATTEMPT_KEY,
          String(Date.now())
        )

        return Boolean(
          await navigator.storage.persist()
        )
      } catch {
        return false
      } finally {
        mangaPersistRequest = null
      }
    })()

    return await mangaPersistRequest
  } catch {
    return false
  }
}

function getReaderTokenForCacheScope() {
  return (
    sessionStorage.getItem('shadow_reader_token') ||
    localStorage.getItem('shadow_reader_token') ||
    ''
  )
}

function fingerprintReaderToken(token) {
  const value = String(token || '').trim()
  if (!value) return 'public'

  let hash = 2166136261

  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index)
    hash = Math.imul(hash, 16777619)
  }

  return `reader-${(hash >>> 0).toString(36)}`
}

function getReaderRouteContext() {
  const match = window.location.pathname.match(
    /^\/story\/([^/]+)\/episode\/([^/]+)/
  )

  if (!match) return null

  try {
    return {
      storyId: decodeURIComponent(match[1]),
      episodeId: decodeURIComponent(match[2]),
    }
  } catch {
    return {
      storyId: match[1],
      episodeId: match[2],
    }
  }
}

async function notifyMangaCacheReaderContext() {
  if (!('serviceWorker' in navigator)) return

  const route = getReaderRouteContext()
  if (!route) return

  const worker = navigator.serviceWorker.controller
  if (!worker) return

  const scope = fingerprintReaderToken(
    getReaderTokenForCacheScope()
  )

  worker.postMessage({
    type: 'SHADOW_READER_CONTEXT',
    iosDiagnostic: isIOS,
    scope,
    storyId: route.storyId,
    episodeId: route.episodeId,
  })

  let payload = await loadReaderEpisodeCache({
    storyType: 'manga',
    storyId: route.storyId,
    episodeId: route.episodeId,
    privateAccess: false,
    scope: 'public',
  })

  if (!payload && scope !== 'public') {
    payload = await loadReaderEpisodeCache({
      storyType: 'manga',
      storyId: route.storyId,
      episodeId: route.episodeId,
      privateAccess: true,
      scope,
    })
  }

  if (
    payload?.story?.story_type !== 'manga' &&
    payload?.episode?.story_type !== 'manga'
  ) {
    return
  }

  requestMangaPersistentStorage()

  worker.postMessage({
    type: 'SHADOW_MANGA_EPISODE_PAYLOAD',
    scope,
    storyId: route.storyId,
    episodeId: route.episodeId,
    payload,
  })
}

function installReaderRouteContextTracking() {
  if (window.__shadowReaderRouteContextTrackingInstalled) return

  window.__shadowReaderRouteContextTrackingInstalled = true

  for (const methodName of ['pushState', 'replaceState']) {
    const original = window.history[methodName]

    window.history[methodName] = function shadowHistoryMethod(...args) {
      const result = original.apply(this, args)
      window.dispatchEvent(new Event('shadow-reader-route-change'))
      return result
    }
  }

  window.addEventListener('popstate', () => {
    window.dispatchEvent(new Event('shadow-reader-route-change'))
  })

  window.addEventListener(
    'shadow-reader-route-change',
    notifyMangaCacheReaderContext
  )
}

installReaderRouteContextTracking()

if ('serviceWorker' in navigator) {
  let previousController = navigator.serviceWorker.controller
  let reloadRequested = false
  const reloadKey = `shadow-sw-reloaded:${__APP_BUILD_VERSION__}`

  navigator.serviceWorker.addEventListener('controllerchange', () => {
    const currentController = navigator.serviceWorker.controller
    notifyMangaCacheReaderContext()
    if (!previousController || !currentController || currentController === previousController || reloadRequested) {
      previousController = currentController
      return
    }
    previousController = currentController
    reloadRequested = true
    try {
      if (sessionStorage.getItem(reloadKey) === '1') return
      sessionStorage.setItem(reloadKey, '1')
    } catch {}
    window.location.reload()
  })

  navigator.serviceWorker
    .register(`/sw.js?v=${MANGA_CACHE_SW_VERSION}`, {
      scope: '/',
      updateViaCache: 'none',
    })
    .then(async (registration) => {
      await registration.update()
      notifyMangaCacheReaderContext()
    })
    .catch((error) => {
      console.error('SHADOW_SW_UPDATE_FAILED', error)
    })
}

window.addEventListener('load', () => {
  notifyMangaCacheReaderContext()

  window.setTimeout(
    () => checkForAppUpdate({ force: true }),
    1200
  )
})

window.addEventListener('focus', () => {
  notifyMangaCacheReaderContext()
  checkForAppUpdate()
})

window.addEventListener('online', () => {
  notifyMangaCacheReaderContext()
  checkForAppUpdate({ force: true })
})

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') {
    notifyMangaCacheReaderContext()
    checkForAppUpdate()
  }
})

window.setInterval(() => {
  if (document.visibilityState === 'visible') {
    checkForAppUpdate({ force: true })
  }
}, APP_UPDATE_POLL_INTERVAL_MS)

try {
  document.documentElement.classList.toggle(
    'shadow-skip-animations',
    localStorage.getItem('shadow_skip_animation') === '1'
  )
} catch {
  document.documentElement.classList.remove('shadow-skip-animations')
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <AppErrorBoundary>
      <App />
    </AppErrorBoundary>
  </React.StrictMode>
)
