import { Link } from 'react-router-dom'
import { useDisplayTranslation } from '../../utils/displayLanguage'
import { registerTranslationNamespace } from '../../i18n/registerTranslations'

registerTranslationNamespace('publicPolicyLinks', {
  en: { terms: 'Terms of Service', privacy: 'Privacy Policy' },
  km: { terms: 'លក្ខខណ្ឌប្រើប្រាស់', privacy: 'គោលការណ៍ឯកជនភាព' },
  zh: { terms: '服务条款', privacy: '隐私政策' },
  ja: { terms: '利用規約', privacy: 'プライバシーポリシー' },
  ko: { terms: '서비스 이용약관', privacy: '개인정보 처리방침' },
})

export default function PublicPolicyLinks() {
  const { t } = useDisplayTranslation()
  return (
    <nav className="flex flex-wrap justify-center gap-x-4 gap-y-1 px-4 py-2 text-[12px] text-gray-600 dark:text-[var(--shadow-text-secondary)]" aria-label="Legal policies">
      <Link to="/terms" className="underline underline-offset-2">{t('publicPolicyLinks.terms')}</Link>
      <Link to="/privacy-policy" className="underline underline-offset-2">{t('publicPolicyLinks.privacy')}</Link>
    </nav>
  )
}
