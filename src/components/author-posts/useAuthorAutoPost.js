import { useCallback, useEffect, useRef, useState } from 'react'
import { authorAutoPostApi as api } from './authorAutoPostApi.js'
import { useLocation, useNavigate } from 'react-router-dom'
import { getAuthToken } from '../../config/api'
import { beginRedirectConnection } from './authorAutoPostRedirectFlow.js'
import { readPendingTelegramConnection } from './authorAutoPostManagedTelegramApi.js'

export function useAuthorAutoPost() {
  const location = useLocation()
  const routeNavigate = useNavigate()
  const returned = location.state?.autoPostConnection
  const returnedPlatform = ['facebook','instagram','threads','tiktok','telegram'].includes(returned?.platform) ? returned.platform : null
  const requestedPlatform = new URLSearchParams(location.search).get('connect')
  const linkedPlatform = ['facebook','instagram','threads','tiktok','telegram'].includes(requestedPlatform) ? requestedPlatform : null
  const pendingTelegram = readPendingTelegramConnection()
  const [connectionPlatform] = useState(pendingTelegram ? 'telegram' : returnedPlatform || linkedPlatform || 'telegram')
  const [tab, setTab] = useState(pendingTelegram || returnedPlatform || linkedPlatform ? 'connections' : 'overview')
  const [overview, setOverview] = useState(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [selection, setSelection] = useState(()=>returnedPlatform && returned?.selection?.platform===returnedPlatform ? returned.selection : null)
  const [storyPage, setStoryPage] = useState(1)
  const [stories, setStories] = useState(null)
  const [historyPage, setHistoryPage] = useState(1)
  const [filter, setFilter] = useState('all')
  const [history, setHistory] = useState(null)
  const [creditPage, setCreditPage] = useState(1)
  const [creditKind, setCreditKind] = useState('purchases')
  const [creditHistory, setCreditHistory] = useState(null)
  const [tabLoading, setTabLoading] = useState(false)
  const [tabError, setTabError] = useState('')
  const [refreshKey, setRefreshKey] = useState(0)
  const [tabRefreshKey, setTabRefreshKey] = useState(0)
  const locked = useRef(false)
  const mounted = useRef(false)
  const lastRefreshAt = useRef(0)
  const load = useCallback(async signal => {
    lastRefreshAt.current = Date.now()
    const result = await api.overview(signal)
    if (!result.snapshot?.settings || !result.snapshot?.credits || !result.snapshot?.system || !result.membership?.premium_offer || !result.membership?.credit_offer || !Array.isArray(result.membership.connections) || !Array.isArray(result.membership.allowed_platforms) || result.snapshot.author_id !== result.membership.author_id) throw new Error('Invalid Auto Post overview.')
    if (mounted.current && !signal?.aborted) setOverview(result)
    return result
  }, [])
  useEffect(() => { mounted.current = true; return () => { mounted.current = false } }, [])
  useEffect(() => {
    if (location.state?.autoPostConnection) routeNavigate(location.pathname + location.search + location.hash, { replace: true, state: null })
  }, [location.state, location.pathname, location.search, location.hash, routeNavigate])
  useEffect(() => {
    const controller = new AbortController()
    setLoading(true); setError('')
    load(controller.signal).catch(e => { if (!controller.signal.aborted) setError(e.message) }).finally(() => { if (!controller.signal.aborted) setLoading(false) })
    return () => controller.abort()
  }, [load, refreshKey])
  useEffect(() => {
    function smartRefresh() {
      if (document.visibilityState !== 'visible') return
      if (locked.current || loading || selection || tab === 'settings') return
      // The Telegram connection component already refreshes after a confirmed return.
      if (tab === 'connections' && readPendingTelegramConnection()) return
      if (Date.now() - lastRefreshAt.current < 60000) return
      lastRefreshAt.current = Date.now()
      setRefreshKey(x => x + 1)
      if (['history', 'credit'].includes(tab)) setTabRefreshKey(x => x + 1)
    }
    window.addEventListener('focus', smartRefresh)
    document.addEventListener('visibilitychange', smartRefresh)
    window.addEventListener('online', smartRefresh)
    return () => {
      window.removeEventListener('focus', smartRefresh)
      document.removeEventListener('visibilitychange', smartRefresh)
      window.removeEventListener('online', smartRefresh)
    }
  }, [loading, selection, tab])
  useEffect(() => {
    if (!overview || !['settings', 'history', 'credit'].includes(tab)) return
    const controller = new AbortController()
    const operation = tab === 'settings' ? api.stories(storyPage, controller.signal) : tab === 'history' ? api.history(historyPage, filter, controller.signal) : api.creditHistory(creditPage, creditKind, controller.signal)
    const setter = tab === 'settings' ? setStories : tab === 'history' ? setHistory : setCreditHistory
    setter(null); setTabLoading(true); setTabError('')
    operation.then(data => {
      if (!Array.isArray(data.items) || !Number.isSafeInteger(data.total) || data.total < 0 || !Number.isSafeInteger(data.page) || data.page < 1 || data.items.length > 10) throw new Error('Invalid page response.')
      if (!controller.signal.aborted) setter(data)
    }).catch(e => { if (!controller.signal.aborted) setTabError(e.message) }).finally(() => { if (!controller.signal.aborted) setTabLoading(false) })
    return () => controller.abort()
  }, [tab, overview?.snapshot?.author_id, storyPage, historyPage, filter, creditPage, creditKind, tabRefreshKey])
  async function mutate(operation, { reload = true, refreshTab = false } = {}) {
    if (locked.current) throw new Error('Another operation is in progress.')
    locked.current = true; setBusy(true)
    try {
      const value = await operation()
      if (reload && mounted.current) {
        try { await load() } catch { setError('Action completed. Refresh to load the latest information.') }
      }
      if (refreshTab && mounted.current) setTabRefreshKey(x => x + 1)
      return value
    } finally { locked.current = false; if (mounted.current) setBusy(false) }
  }
  async function consentChange(operation) {
    return mutate(async () => {
      const result = await operation()
      if (['published', 'failed', 'cancelled', 'needs_review'].includes(result.status) && mounted.current) {
        try { await load() } catch { setError('Action completed. Refresh to load the latest information.') }
        setTabRefreshKey(x => x + 1)
      }
      return result
    }, { reload: false })
  }
  const actions = {
    readConsent: (groupId, signal) => api.readTikTokConsent(groupId, signal),
    submitConsent: value => consentChange(() => api.submitTikTokConsent(value)),
    pollConsent: id => consentChange(() => api.pollTikTokConsent(id)),
    cancelConsent: id => consentChange(() => api.cancelTikTokConsent(id)),
    save: (settings, revision) => mutate(() => api.save(settings, revision)),
    connect: platform => mutate(async () => {
      if (platform === 'telegram') throw new Error('Use the Telegram connection buttons.')
      await beginRedirectConnection(platform, { api, getToken: getAuthToken, storage: window.sessionStorage, location: window.location })
    }, { reload: false }),
    telegramConnected: () => mutate(async () => {}),
    select: value => mutate(async () => {
      if (!selection || value.selectionId !== selection.selectionId) throw new Error('Account selection expired. Try again.')
      if (selection.platform === 'instagram') await api.selectInstagram({selectionId:value.selectionId,externalId:value.pageIds[0]})
      else await api.selectFacebook(value)
      if (mounted.current) setSelection(null)
    }),
    action: (id, action) => mutate(() => api.connectionAction(id, action)),
    primary: id => mutate(() => api.primary(id)),
    purchase: value => mutate(() => api.purchase(value), { refreshTab: true }),
  }
  return { tab, connectionPlatform, navigate: next => { if (!locked.current) { setTabError(''); setTab(next) } }, overview, error, loading, busy, selection, cancelSelection: () => setSelection(null), storyPage, stories, setStoryPage, history, filter, setFilter: v => { setFilter(v); setHistoryPage(1) }, setHistoryPage, creditHistory, creditKind, setCreditKind: v => { setCreditKind(v); setCreditPage(1) }, setCreditPage, tabLoading, tabError, retryTab: () => setTabRefreshKey(x => x + 1), refresh: () => { if (!locked.current) setRefreshKey(x => x + 1) }, actions }
}
