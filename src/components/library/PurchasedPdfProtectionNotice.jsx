import { useDisplayTranslation } from '../../utils/displayLanguage'
import { registerTranslationNamespace } from '../../i18n/registerTranslations'
import { purchasedPdfRemainingDays } from '../../utils/purchasedPdfProtectionCache.js'

registerTranslationNamespace('purchasedPdfProtection', {
  en: { remaining: '{{count}} days remaining', lastDay: 'Less than 1 day remaining', expired: 'Reading access has expired' },
  km: { remaining: 'នៅសល់ {{count}} ថ្ងៃ', lastDay: 'នៅសល់តិចជាង ១ ថ្ងៃ', expired: 'សិទ្ធិអានបានផុតកំណត់' },
  zh: { remaining: '剩余 {{count}} 天', lastDay: '剩余不足 1 天', expired: '阅读权限已过期' },
  ja: { remaining: '残り {{count}} 日', lastDay: '残り1日未満', expired: '閲覧期限が終了しました' },
  ko: { remaining: '{{count}}일 남음', lastDay: '1일 미만 남음', expired: '읽기 권한이 만료되었습니다' },
})

// Display only. No network request, effect, polling or per-card timer.
// Mount in the existing Purchased cards and reader. Pass the server-supplied
// metadata; never use this component as an authorization check.
export default function PurchasedPdfProtectionNotice({ item, className = '' }) {
  const { t } = useDisplayTranslation()
  const now = Date.now()
  const days = purchasedPdfRemainingDays(item, now)
  if (days === null) return null
  const remainingMs = Date.parse(item?.protection_expires_at || '') - now
  const key = days === 0 ? 'expired' : remainingMs < 86400000 ? 'lastDay' : 'remaining'
  return (
    <p className={`mt-1 break-words text-[11px] font-normal text-red-600 dark:text-red-400 ${className}`}>
      {t(`purchasedPdfProtection.${key}`, { count: days })}
    </p>
  )
}
