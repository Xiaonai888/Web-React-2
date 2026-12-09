import { registerTranslationNamespace } from '../../i18n/registerTranslations'
import { useDisplayTranslation } from '../../utils/displayLanguage'
import { useSellerStore } from '../../providers/SellerStoreProvider.jsx'
import { SELLER_CREATE_PATH, sellerStorePath } from '../../utils/sellerNavigation.js'
import { SellerAvatar } from './SellerStoreHeader.jsx'

registerTranslationNamespace('sellerProfileEntry', {
  en: { create: 'Create Store', store: 'Store', check: 'Check availability', loading: 'Loading…' },
  km: { create: 'បង្កើតហាង', store: 'ហាង', check: 'ពិនិត្យភាពអាចប្រើបាន', loading: 'កំពុងផ្ទុក…' },
  zh: { create: '创建商店', store: '商店', check: '检查可用性', loading: '加载中…' },
  ja: { create: 'ストアを作成', store: 'ストア', check: '利用状況を確認', loading: '読み込み中…' },
  ko: { create: '스토어 만들기', store: '스토어', check: '사용 가능 여부 확인', loading: '불러오는 중…' },
})

export default function SellerProfileEntry({
  mode = 'switcher',
  activeProfile = 'reader',
  allowCreate = true,
  onNavigate,
}) {
  const context = useSellerStore()
  const { t } = useDisplayTranslation()

  if (!context || typeof onNavigate !== 'function') return null

  const known = context.enabled === true && context.status === 'ready'
  const store = known ? context.store : null
  const isSettings = mode === 'settings'

  // Never claim a reader has no store until the authenticated API confirms it.
  // Keep a neutral entry available to eligible users when the API is offline;
  // the existing Create Store page verifies readiness before showing its form.
  if (isSettings && store) return null
  if (!store && !allowCreate) return null
  if (store && store.status !== 'active') return null

  let path = SELLER_CREATE_PATH
  try {
    if (store) path = sellerStorePath(store.slug)
  } catch {
    return null
  }

  const selected = Boolean(store) && activeProfile === 'seller'
  const title = store
    ? store.name || t('sellerProfileEntry.store')
    : t(known ? 'sellerProfileEntry.create' : 'sellerProfileEntry.store')

  return (
    <button
      type="button"
      aria-current={selected ? 'page' : undefined}
      onClick={() => onNavigate(path)}
      className={`flex w-full items-center justify-between gap-3 px-4 text-left active:scale-[0.99] ${
        isSettings ? 'py-3.5' : 'py-4'
      }`}
    >
      <div className="flex min-w-0 items-center gap-3">
        {store ? (
          <SellerAvatar store={store} size="h-12 w-12" />
        ) : (
          <span
            className={`flex shrink-0 items-center justify-center text-[#111827] dark:text-white ${
              isSettings
                ? 'h-9 w-9'
                : 'h-12 w-12 rounded-full border border-[#eceaf2] dark:border-white/10'
            }`}
          >
            <svg
              viewBox="0 0 24 24"
              className="h-[17px] w-[17px]"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M4 10v10h16V10" />
              <path d="M3 10l2-6h14l2 6" />
              <path d="M3 10c0 3 6 3 6 0 0 3 6 3 6 0 0 3 6 3 6 0" />
              <path d="M10 20v-5h4v5" />
            </svg>
          </span>
        )}

        <div className="min-w-0">
          <div
            className={`truncate text-[#111827] dark:text-white ${
              isSettings ? 'text-[13.5px] font-normal' : 'text-[16px] font-extrabold'
            }`}
          >
            {title}
          </div>
          {(store || !known) && (
            <div className="mt-0.5 text-[11.5px] text-[#8d94a1] dark:text-white/50">
              {t(store ? 'sellerProfileEntry.store' : context.status === 'loading' ? 'sellerProfileEntry.loading' : 'sellerProfileEntry.check')}
            </div>
          )}
        </div>
      </div>

      {selected ? (
        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#111827] text-white dark:bg-[#f6b800] dark:text-[#111827]">
          <i className="fa-solid fa-check text-[10px]" />
        </span>
      ) : (
        <i className="fa-solid fa-chevron-right shrink-0 text-[11px] text-[#c6c9d1] dark:text-white/35" aria-hidden="true" />
      )}
    </button>
  )
}
