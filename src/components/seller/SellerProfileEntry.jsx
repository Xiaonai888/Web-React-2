
import { registerTranslationNamespace } from '../../i18n/registerTranslations'
import { useDisplayTranslation } from '../../utils/displayLanguage'
import { useSellerStore } from '../../providers/SellerStoreProvider.jsx'
import { SELLER_CREATE_PATH, sellerStorePath } from '../../utils/sellerNavigation.js'
import { SellerAvatar } from './SellerStoreHeader.jsx'

registerTranslationNamespace('sellerProfileEntry', {
  en: { create: 'Create Store', store: 'Store' },
  km: { create: 'បង្កើតហាង', store: 'ហាង' },
  zh: { create: '创建商店', store: '商店' },
  ja: { create: 'ストアを作成', store: 'ストア' },
  ko: { create: '스토어 만들기', store: '스토어' },
})

export default function SellerProfileEntry({
  mode = 'switcher',
  activeProfile = 'reader',
  allowCreate = true,
  onNavigate,
}) {
  const context = useSellerStore()
  const { t } = useDisplayTranslation()

  if (
    context?.enabled !== true ||
    context?.status !== 'ready' ||
    typeof onNavigate !== 'function'
  ) {
    return null
  }

  const store = context.store
  const isSettings = mode === 'settings'

  // Hide creation after a store already exists.
  if (isSettings && store) return null

  // Reader without a store creates it from Settings.
  if (!store && !allowCreate) return null

  // Respect existing store status.
  if (store && store.status !== 'active') return null

  let path = SELLER_CREATE_PATH

  try {
    if (store) {
      path = sellerStorePath(store.slug)
    }
  } catch {
    return null
  }

  const selected =
    Boolean(store) && activeProfile === 'seller'

  const title = store
    ? store.name || t('sellerProfileEntry.store')
    : t('sellerProfileEntry.create')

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
              isSettings
                ? 'text-[13.5px] font-normal'
                : 'text-[16px] font-extrabold'
            }`}
          >
            {title}
          </div>

          {store && (
            <div className="mt-0.5 text-[11.5px] text-[#8d94a1] dark:text-white/50">
              {t('sellerProfileEntry.store')}
            </div>
          )}
        </div>
      </div>

      {selected ? (
        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#111827] text-white dark:bg-[#f6b800] dark:text-[#111827]">
          <i className="fa-solid fa-check text-[10px]" />
        </span>
      ) : (
        <i
          className="fa-solid fa-chevron-right shrink-0 text-[11px] text-[#c6c9d1] dark:text-white/35"
          aria-hidden="true"
        />
      )}
    </button>
  )
}
