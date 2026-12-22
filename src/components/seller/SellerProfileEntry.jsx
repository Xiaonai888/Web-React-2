import { useEffect } from 'react'
import { registerTranslationNamespace } from '../../i18n/registerTranslations'
import { useDisplayTranslation } from '../../utils/displayLanguage'
import { useSellerStore } from '../../providers/SellerStoreProvider.jsx'
import { SELLER_CREATE_PATH, sellerStorePath } from '../../utils/sellerNavigation.js'
import { SellerAvatar } from './SellerStoreHeader.jsx'
import {getActiveReaderToken,getReaderSessionIdentity} from '../../utils/readerActiveAccount.js'
import {readProfileSwitcherCache} from '../../services/profileSwitcherCache.js'

registerTranslationNamespace('sellerProfileEntry', {
  en: { create: 'Create Store', store: 'Store', check: 'Check availability', loading: 'Loading…', notification: '{{count}} notification', notifications: '{{count}} notifications' },
  km: { create: 'បង្កើតហាង', store: 'ហាង', check: 'ពិនិត្យភាពអាចប្រើបាន', loading: 'កំពុងផ្ទុក…', notification: '{{count}} ការជូនដំណឹង', notifications: '{{count}} ការជូនដំណឹង' },
  zh: { create: '创建商店', store: '商店', check: '检查可用性', loading: '加载中…', notification: '{{count}} 条通知', notifications: '{{count}} 条通知' },
  ja: { create: 'ストアを作成', store: 'ストア', check: '利用状況を確認', loading: '読み込み中…', notification: '{{count}} 件の通知', notifications: '{{count}} 件の通知' },
  ko: { create: '스토어 만들기', store: '스토어', check: '사용 가능 여부 확인', loading: '불러오는 중…', notification: '알림 {{count}}개', notifications: '알림 {{count}}개' },
})

export default function SellerProfileEntry({ mode = 'switcher', activeProfile = 'reader', allowCreate = true, onNavigate }) {
  const context = useSellerStore()
  const { t } = useDisplayTranslation()

  const refreshCount = context?.refreshNotificationCount
  const verified = context?.enabled === true && context?.status === 'ready'
  useEffect(() => {
    if (mode !== 'switcher' || !verified) return
    const refresh = () => {
      if(document.visibilityState!=='hidden')void refreshCount?.()
    }
    refresh()
    window.addEventListener('focus',refresh)
    window.addEventListener('online',refresh)
    return ()=>{
      window.removeEventListener('focus',refresh)
      window.removeEventListener('online',refresh)
    }
  }, [mode, verified, refreshCount])

  if (!context || typeof onNavigate !== 'function') return null
  const isSettings = mode === 'settings'
  const token=getActiveReaderToken()
  const sameAccount=getReaderSessionIdentity(token)?.userId?.toLowerCase()===context.accountId
  // Cached identity is a UI hint only while the real provider loads.
  // Never restore a Store after verified absence, denial, or feature disable.
  const cached=!isSettings&&sameAccount&&context.enabled===true&&context.status==='loading'
    ? readProfileSwitcherCache(token)
    : {}
  const known=verified
  const store=known?context.store:cached.store||null
  // Preserve existing eligibility and verified store availability checks.
  if (isSettings && store) return null
  if (!store && !allowCreate) return null
  if (store && store.status !== 'active') return null

  let path = SELLER_CREATE_PATH
  try { if (store) path = sellerStorePath(store.slug) } catch { return null }
  const selected = Boolean(store) && activeProfile === 'seller'
  const title = store ? store.name || t('sellerProfileEntry.store') : t(known ? 'sellerProfileEntry.create' : 'sellerProfileEntry.store')
  // Optional future authoritative field from the existing owner overview.
  // Do not substitute reader/author counts or turn an unknown value into zero.
  const rawCount = known && store ? context.storeNotificationCount : store ? cached.storeCount : null
  const count = Number.isSafeInteger(rawCount) && rawCount >= 0 ? rawCount : null

  return (
    <button type="button" aria-current={selected ? 'page' : undefined} onClick={() => onNavigate(path)}
      className={`flex w-full items-center justify-between gap-3 px-4 text-left active:scale-[0.99] ${isSettings ? 'py-3.5' : 'py-4'} ${selected && !isSettings ? 'order-first' : ''}`}>
      <div className="flex min-w-0 items-center gap-3">
        {store ? <SellerAvatar store={store} size="h-12 w-12" /> : (
          <span className={`flex shrink-0 items-center justify-center text-[#111827] dark:text-white ${isSettings ? 'h-9 w-9' : 'h-12 w-12 rounded-full bg-[#f0f2f5] dark:bg-white/10'}`}>
            {isSettings || !known ? (
              <svg viewBox="0 0 24 24" className="h-[17px] w-[17px]" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M4 10v10h16V10"/><path d="M3 10l2-6h14l2 6"/><path d="M3 10c0 3 6 3 6 0 0 3 6 3 6 0 0 3 6 3 6 0"/><path d="M10 20v-5h4v5"/>
              </svg>
            ) : (
              <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
            )}
          </span>
        )}
        <div className="min-w-0">
          <div className={`truncate font-normal text-[#111827] dark:text-white ${isSettings ? 'text-[13.5px]' : 'text-[16px]'}`}>{title}</div>
          {!selected && store && count !== null && !isSettings ? (
            <div className="mt-0.5 flex items-center gap-1.5 text-[11.5px] font-normal text-[#8d94a1] dark:text-white/50">
              {count > 0 && <span className="h-2 w-2 shrink-0 rounded-full bg-[#ef4444]" aria-hidden="true" />}
              <span>{t(count === 1 ? 'sellerProfileEntry.notification' : 'sellerProfileEntry.notifications', { count: new Intl.NumberFormat('en-US').format(count) })}</span>
            </div>
          ) : !selected && (store || !known) ? (
            <div className="mt-0.5 text-[11.5px] text-[#8d94a1] dark:text-white/50">{t(store ? 'sellerProfileEntry.store' : context.status === 'loading' ? 'sellerProfileEntry.loading' : 'sellerProfileEntry.check')}</div>
          ) : null}
        </div>
      </div>
      {selected ? (
        <span className="flex h-[21.6px] w-[21.6px] shrink-0 items-center justify-center rounded-full bg-[#111827] text-white dark:bg-[#f6b800] dark:text-[#111827]"><i className="fa-solid fa-check text-[9px]" aria-hidden="true" /></span>
      ) : <i className="fa-solid fa-chevron-right shrink-0 text-[11px] text-[#c6c9d1] dark:text-white/35" aria-hidden="true" />}
    </button>
  )
}
