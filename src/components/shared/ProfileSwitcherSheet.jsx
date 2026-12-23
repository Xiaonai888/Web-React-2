import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import SellerProfileEntry from '../seller/SellerProfileEntry.jsx'
import { registerTranslationNamespace } from '../../i18n/registerTranslations'
import { useDisplayTranslation } from '../../utils/displayLanguage'
import { API_BASE_URL, getAuthToken } from '../../config/api'
import { getReaderNotificationUnreadCount } from '../../services/readerNotificationUnreadCount'
import {readProfileSwitcherCache,rememberSwitcherAuthor,rememberSwitcherReaderCount} from '../../services/profileSwitcherCache.js'

registerTranslationNamespace('sharedProfileSwitcher', {
  en: { close: 'Close profile switcher', reader: 'Reader', authorPage: 'Author Page', notification: '{{count}} notification', notifications: '{{count}} notifications', manage: 'Manage Account' },
  km: { close: 'បិទការប្តូរ Profile', reader: 'អ្នកអាន', authorPage: 'ទំព័រអ្នកនិពន្ធ', notification: '{{count}} ការជូនដំណឹង', notifications: '{{count}} ការជូនដំណឹង', manage: 'គ្រប់គ្រងគណនី' },
  zh: { close: '关闭个人资料切换', reader: '读者', authorPage: '作者页面', notification: '{{count}} 条通知', notifications: '{{count}} 条通知', manage: '管理账号' },
  ja: { close: 'プロフィール切替を閉じる', reader: '読者', authorPage: '作者ページ', notification: '{{count}} 件の通知', notifications: '{{count}} 件の通知', manage: 'アカウント管理' },
  ko: { close: '프로필 전환 닫기', reader: '독자', authorPage: '작가 페이지', notification: '알림 {{count}}개', notifications: '알림 {{count}}개', manage: '계정 관리' },
})

function safeImageUrl(value) {
  const raw = typeof value === 'string' ? value.trim() : ''
  if (!raw) return ''
  if (/^data:image\/(?:png|jpe?g|gif|webp|avif);base64,[a-z0-9+/=]+$/i.test(raw)) return raw
  try {
    const url = new URL(raw, window.location.origin)
    if (url.protocol === 'http:' || url.protocol === 'https:') return url.href
    if (url.protocol === 'blob:' && url.origin === window.location.origin) return url.href
  } catch {}
  return ''
}

// Warm images for reused profiles. Browser cache handles repeat requests.
const warmedImages=new Map()
function warmSwitcherImage(raw){
  const url=safeImageUrl(raw)
  if(!url.startsWith('https://')||warmedImages.has(url)||typeof Image==='undefined')return
  const image=new Image()
  image.decoding='async'
  warmedImages.set(url,image)
  while(warmedImages.size>12)warmedImages.delete(warmedImages.keys().next().value)
  image.src=url
}
function SwitcherAvatar({ url, name, letter, frameUrl, isAuthor = false }) {
  const image = safeImageUrl(url)
  const frame = safeImageUrl(frameUrl)
  const fallback = String(letter || name || (isAuthor ? 'A' : 'R')).charAt(0).toUpperCase()
  return (
    <span className="relative block h-12 w-12 shrink-0">
      <span className={`absolute ${frame ? 'inset-[17%]' : 'inset-0'} flex items-center justify-center overflow-hidden rounded-full ${isAuthor ? 'bg-white text-[#111827] ring-1 ring-black/10 dark:bg-white/10 dark:text-white dark:ring-white/10' : 'bg-[#202638] text-white'}`}>
        <span className="text-[18px] font-extrabold">{fallback}</span>
        {image ? <img src={image} alt={name || ''} loading="eager" decoding="async" className="absolute inset-0 h-full w-full object-cover" /> : null}
      </span>
      {frame ? <img src={frame} alt="" className="pointer-events-none absolute inset-0 h-full w-full object-contain" /> : null}
    </span>
  )
}

function SelectionIcon({ selected }) {
  return selected ? (
    <span className="flex h-[21.6px] w-[21.6px] shrink-0 items-center justify-center rounded-full bg-[#111827] text-white dark:bg-[#f6b800] dark:text-[#111827]">
      <i className="fa-solid fa-check text-[9px]" aria-hidden="true" />
    </span>
  ) : <i className="fa-solid fa-chevron-right shrink-0 text-[12px] text-[#c6c9d1] dark:text-white/35" aria-hidden="true" />
}

function NotificationLine({ count, selected, t }) {
  if (selected || count == null || count === '') return null
  const n = Number(count)
  if (!Number.isSafeInteger(n) || n < 0) return null
  return (
    <div className="mt-0.5 flex items-center gap-1.5 text-[11.5px] font-normal text-[#8d94a1] dark:text-white/50">
      {n > 0 && <span className="h-2 w-2 shrink-0 rounded-full bg-[#ef4444]" aria-hidden="true" />}
      <span>{t(n === 1 ? 'sharedProfileSwitcher.notification' : 'sharedProfileSwitcher.notifications', { count: new Intl.NumberFormat('en-US').format(n) })}</span>
    </div>
  )
}

export default function ProfileSwitcherSheet({
  open, onClose, displayName, avatarUrl, avatarLetter, frameUrl, authorPage,
  authorNotificationCount = 0, readerNotificationCount, activeProfile = 'reader',
  showAuthorPage = true, cacheResolvedAccount = false, onOwnAccount, onAuthorPage, onManageAccount,
}) {
  const { t } = useDisplayTranslation()
  const navigate = useNavigate()
  const token = getAuthToken()
  useEffect(() => {
    if(!token)return
    ;[avatarUrl,frameUrl,showAuthorPage ? (authorPage?.avatar_url || authorPage?.profile_image_url || '') : ''].forEach(warmSwitcherImage)
  },[token,avatarUrl,frameUrl,showAuthorPage,authorPage?.avatar_url,authorPage?.profile_image_url])
  const [readerSnapshot, setReaderSnapshot] = useState(null)
  const [offset, setOffset] = useState(0)
  const [dragging, setDragging] = useState(false)
  const gesture = useRef(null)
  const sheetRef = useRef(null)
  const closeTimer = useRef(null)
  const closeRef = useRef(onClose)
  useEffect(() => { closeRef.current = onClose }, [onClose])

  // The live Mine/Author popup can seed a display hint for the Store popup.
  // Never re-seed data that was itself read from the cached Store popup.
  useEffect(() => {
    if (open && !cacheResolvedAccount && showAuthorPage && authorPage?.page_username && token) {
      rememberSwitcherAuthor(token, authorPage)
    }
  }, [open, cacheResolvedAccount, showAuthorPage, authorPage, token])

  // Reuse the existing per-token cache; no polling or mark-as-read action.
  useEffect(() => {
    if (!open || activeProfile === 'reader' || readerNotificationCount != null || !token) return undefined
    let current = true
    const refresh = () => {
      if (!current || getAuthToken() !== token || document.visibilityState === 'hidden') return
      getReaderNotificationUnreadCount(API_BASE_URL, token).then(count => {
        if (current && getAuthToken() === token) {
          rememberSwitcherReaderCount(token,count)
          setReaderSnapshot({ token, count, at: Date.now() })
        }
      }).catch(() => {})
    }
    refresh()
    window.addEventListener('focus',refresh)
    window.addEventListener('online',refresh)
    return () => {
      current = false
      window.removeEventListener('focus',refresh)
      window.removeEventListener('online',refresh)
    }
  }, [open, activeProfile, readerNotificationCount, token])

  useEffect(() => {
    setOffset(0)
    setDragging(false)
    gesture.current = null
    if (!open) return undefined
    const handleKeyDown = event => { if (event.key === 'Escape') closeRef.current?.() }
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('keydown', handleKeyDown)
      if (closeTimer.current != null) window.clearTimeout(closeTimer.current)
      closeTimer.current = null
      gesture.current = null
    }
  }, [open])

  function startDrag(event) {
    if (!event.isPrimary || event.button !== 0 || closeTimer.current != null) return
    gesture.current = { id: event.pointerId, start: event.clientY, distance: 0 }
    event.currentTarget.setPointerCapture(event.pointerId)
    setDragging(true)
  }
  function moveDrag(event) {
    const g = gesture.current
    if (!g || g.id !== event.pointerId) return
    g.distance = Math.max(0, event.clientY - g.start)
    setOffset(g.distance)
  }
  function endDrag(event, cancelled = false) {
    const g = gesture.current
    if (!g || g.id !== event.pointerId) return
    gesture.current = null
    setDragging(false)
    const distance = Math.max(0, event.clientY - g.start, g.distance)
    const height = sheetRef.current?.offsetHeight || 300
    if (!cancelled && distance >= Math.min(96, height * 0.3)) {
      setOffset(height + 32)
      closeTimer.current = window.setTimeout(() => {
        closeTimer.current = null
        closeRef.current?.()
      }, 180)
    } else setOffset(0)
  }

  if (!open) return null
  const authorName = authorPage?.page_name || authorPage?.name || t('sharedProfileSwitcher.authorPage')
  const authorAvatar = authorPage?.avatar_url || authorPage?.profile_image_url || ''
  const selectedReader = activeProfile === 'reader'
  const selectedAuthor = activeProfile === 'author'
  const readerCount = readerNotificationCount ?? (readerSnapshot?.token === token && Date.now()-readerSnapshot.at < 20000 ? readerSnapshot.count : readProfileSwitcherCache(token).readerCount ?? null)
  const rowClass = 'flex w-full items-center justify-between gap-3 px-4 py-4 text-left active:scale-[0.99]'

  return (
    <div className="fixed inset-0 z-[130]">
      <button type="button" aria-label={t('sharedProfileSwitcher.close')} onClick={() => onClose?.()} className="absolute inset-0 bg-black/35" />
      <div ref={sheetRef} role="dialog" aria-modal="true" aria-label={t('sharedProfileSwitcher.close')}
        style={{ '--switcher-drag-y': `${offset}px`, transition: dragging ? 'none' : 'transform 180ms ease-out, translate 180ms ease-out' }}
        className="absolute bottom-0 left-0 right-0 max-h-[86vh] translate-y-[var(--switcher-drag-y)] overflow-y-auto overscroll-contain rounded-t-[28px] bg-white px-4 pb-8 pt-2 shadow-2xl md:bottom-auto md:left-1/2 md:right-auto md:top-20 md:w-[380px] md:-translate-x-1/2 md:translate-y-0 md:rounded-[24px] md:pt-4 dark:bg-[#12141d]">
        <div className="mb-1 flex h-7 touch-none select-none items-center justify-center md:hidden"
          onPointerDown={startDrag} onPointerMove={moveDrag} onPointerUp={event => endDrag(event)} onPointerCancel={event => endDrag(event, true)} onLostPointerCapture={event => endDrag(event, true)}>
          <div className="h-1.5 w-12 rounded-full bg-[#e5e7eb] dark:bg-white/15" />
        </div>
        <div className="flex flex-col overflow-hidden rounded-[24px] border border-[#eceaf2] bg-white shadow-sm dark:border-white/10 dark:bg-[#171923]">
          <button type="button" onClick={onOwnAccount} aria-current={selectedReader ? 'page' : undefined} className={`${rowClass} ${selectedReader ? 'order-first' : ''}`}>
            <div className="flex min-w-0 items-center gap-3">
              <SwitcherAvatar url={avatarUrl} name={displayName} letter={avatarLetter} frameUrl={frameUrl} />
              <div className="min-w-0">
                <div className="line-clamp-1 text-[16px] font-normal text-[#111827] dark:text-white">{displayName || t('sharedProfileSwitcher.reader')}</div>
                <NotificationLine count={readerCount} selected={selectedReader} t={t} />
              </div>
            </div>
            <SelectionIcon selected={selectedReader} />
          </button>
          {showAuthorPage && <button type="button" onClick={onAuthorPage} aria-current={selectedAuthor ? 'page' : undefined} className={`${rowClass} ${selectedAuthor ? 'order-first' : ''}`}>
            <div className="flex min-w-0 items-center gap-3">
              <SwitcherAvatar url={authorAvatar} name={authorName} letter={authorName.charAt(0).toUpperCase() || 'A'} isAuthor />
              <div className="min-w-0">
                <div className="line-clamp-1 text-[16px] font-normal text-[#111827] dark:text-white">{authorName}</div>
                <NotificationLine count={authorNotificationCount} selected={selectedAuthor} t={t} />
              </div>
            </div>
            <SelectionIcon selected={selectedAuthor} />
          </button>}
          <SellerProfileEntry activeProfile={activeProfile} allowCreate={activeProfile === 'author' || Boolean(authorPage?.page_username)} onNavigate={path => { onClose?.('navigate'); navigate(path) }} />
        </div>
        <button type="button" onClick={onManageAccount} className="mt-4 flex h-12 w-full items-center justify-center rounded-full border border-[#d9dce4] bg-white text-[14px] font-normal text-[#111827] active:scale-[0.99] dark:border-white/10 dark:bg-[#171923] dark:text-white">{t('sharedProfileSwitcher.manage')}</button>
        <div className="pointer-events-none mx-auto mt-5 flex h-12 w-32 items-center justify-center"><img src="/assets/Icons/Logo Shadow 2.svg" alt="" className="h-10 w-auto object-contain opacity-90" /></div>
      </div>
    </div>
  )
}
