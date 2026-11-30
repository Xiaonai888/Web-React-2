import { useEffect, useState } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import SharedProfileQrPage from './SharedProfileQrPage'
import { createProfileQrIdentity } from '../../utils/profileQrIdentity'
import { getActiveReaderToken, getActiveReaderUser } from '../../utils/readerActiveAccount'
import { subscribeReaderAccountChanges } from '../../utils/readerAccountSessionManager'
import { getMyAuthorPageCachedSnapshot } from '../../services/myAuthorPageClientCache'
import { API_BASE_URL } from '../../config/api'
import { useDisplayTranslation } from '../../utils/displayLanguage'
import { registerTranslationNamespace } from '../../i18n/registerTranslations'

registerTranslationNamespace('profileQrEntry', {
  en: { loading: 'Loading...', unavailable: 'Page unavailable', retry: 'Retry', back: 'Back' },
  km: { loading: 'កំពុងផ្ទុក...', unavailable: 'មិនអាចបើកទំព័របាន', retry: 'ព្យាយាមម្តងទៀត', back: 'ត្រឡប់ក្រោយ' },
  zh: { loading: '加载中...', unavailable: '页面不可用', retry: '重试', back: '返回' },
  ja: { loading: '読み込み中...', unavailable: 'ページを利用できません', retry: '再試行', back: '戻る' },
  ko: { loading: '불러오는 중...', unavailable: '페이지를 사용할 수 없습니다', retry: '다시 시도', back: '뒤로' },
})

function readAuthor(reader, token) {
  try {
    const stored = JSON.parse(localStorage.getItem('shadow_author_page') || 'null')
    if (createProfileQrIdentity('author', reader, stored, window.location.origin)) return stored
    return getMyAuthorPageCachedSnapshot(token)
  } catch { return null }
}

function snapshot(type) {
  const token = getActiveReaderToken()
  const reader = getActiveReaderUser()
  const author = type === 'author' ? readAuthor(reader, token) : null
  return { token, reader, identity: createProfileQrIdentity(type, reader, author, window.location.origin) }
}

export default function ProfileQrEntry({ type }) {
  const navigate = useNavigate()
  const location = useLocation()
  const { t } = useDisplayTranslation()
  const [account, setAccount] = useState(() => snapshot(type))
  const [failed, setFailed] = useState(false)
  const [retry, setRetry] = useState(0)
  const { token, reader, identity } = account
  const backPath = type === 'author' ? '/author/page-options' : '/profile'
  const close = () => location.key === 'default' ? navigate(backPath, { replace: true }) : navigate(-1)

  useEffect(() => {
    function refresh() {
      setFailed(false)
      setAccount(snapshot(type))
    }
    const unsubscribe = subscribeReaderAccountChanges(refresh)
    function onStorage(event) {
      if (event.key === 'shadow_author_page') refresh()
    }
    window.addEventListener('storage', onStorage)
    return () => {
      unsubscribe()
      window.removeEventListener('storage', onStorage)
    }
  }, [type])

  useEffect(() => {
    if (!token || !reader?.id) {
      navigate('/login', { replace: true })
      return
    }
    if (identity || type !== 'author') return
    const controller = new AbortController()
    fetch(`${API_BASE_URL}/api/authors/me`, {
      headers: { Authorization: `Bearer ${token}` },
      signal: controller.signal,
    }).then(async response => {
      const data = await response.json()
      if (!response.ok || data.ok === false) throw new Error('Author page unavailable')
      const next = createProfileQrIdentity('author', reader, data.author_page, window.location.origin)
      if (!next) throw new Error('Author identity unavailable')
      if (!controller.signal.aborted && getActiveReaderToken() === token) {
        try { localStorage.setItem('shadow_author_page', JSON.stringify(data.author_page)) } catch {}
        setAccount({ token, reader, identity: next })
      }
    }).catch(() => {
      if (!controller.signal.aborted && getActiveReaderToken() === token) setFailed(true)
    })
    return () => controller.abort()
  }, [type, token, reader, identity, navigate, retry])

  if (!token || !reader?.id) return null
  if (!identity) return (
    <main className="flex min-h-[100dvh] flex-col items-center justify-center gap-4 bg-[var(--shadow-bg-page)] p-6 text-[var(--shadow-text-primary)]">
      <p>{t(failed || type === 'reader' ? 'profileQrEntry.unavailable' : 'profileQrEntry.loading')}</p>
      {failed && <button type="button" onClick={() => { setFailed(false); setRetry(value => value + 1) }}>{t('profileQrEntry.retry')}</button>}
      <button type="button" onClick={close}>{t('profileQrEntry.back')}</button>
    </main>
  )

  return <SharedProfileQrPage key={`${identity.type}:${identity.id}:${identity.username}:${token}`} identity={identity} authToken={token} onClose={close} />
}
