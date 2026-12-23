import { useLayoutEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useDisplayTranslation } from '../../utils/displayLanguage'
import { registerTranslationNamespace } from '../../i18n/registerTranslations'

registerTranslationNamespace('readerLegalPolicies', {
  en: { title: 'Legal & Policies', terms: 'Terms of Service', privacy: 'Privacy Policy', subtitle: 'Terms of Service and Privacy Policy.' },
  km: { title: 'ច្បាប់ និងគោលការណ៍', terms: 'លក្ខខណ្ឌនៃការប្រើប្រាស់', privacy: 'គោលការណ៍ឯកជនភាព', subtitle: 'លក្ខខណ្ឌនៃការប្រើប្រាស់ និងគោលការណ៍ឯកជនភាព។' },
  zh: { title: '法律与政策', terms: '服务条款', privacy: '隐私政策', subtitle: '服务条款和隐私政策。' },
  ja: { title: '法律とポリシー', terms: '利用規約', privacy: 'プライバシーポリシー', subtitle: '利用規約とプライバシーポリシー。' },
  ko: { title: '법률 및 정책', terms: '서비스 약관', privacy: '개인정보 처리방침', subtitle: '서비스 약관 및 개인정보 처리방침.' },
})

export default function ReaderLegalPoliciesPage({ onBack }) {
  const navigate = useNavigate()
  const { t } = useDisplayTranslation()
  useLayoutEffect(() => { window.scrollTo(0, 0) }, [])
  const items = [
    { key: 'terms', route: '/terms', icon: 'fa-regular fa-file-lines', title: 'Terms of Service' },
    { key: 'privacy', route: '/privacy-policy', icon: 'fa-solid fa-shield-halved', title: 'Privacy Policy' },
  ]
  return (
    <main className="app-page min-h-screen text-[var(--shadow-text-primary)]" style={{ background: 'var(--shadow-bg-surface)' }}>
      <header className="sticky top-0 z-40 border-b border-[var(--shadow-border)] bg-[var(--shadow-nav-bg)]">
        <div className="mx-auto flex h-16 max-w-[560px] items-center gap-3 px-4">
          <button type="button" onClick={onBack} aria-label="Back" className="flex h-10 w-10 items-center justify-center"><i className="fa-solid fa-chevron-left text-[18px]" /></button>
          <h1 className="text-[18px] font-semibold">{t('readerLegalPolicies.title', { defaultValue: 'Legal & Policies' })}</h1>
        </div>
      </header>
      <section className="mx-auto max-w-[560px] pt-3">
        {items.map(item => (
          <button key={item.key} type="button" onClick={() => navigate(item.route)} className="flex min-h-[72px] w-full items-center gap-4 px-4 py-3 text-left active:bg-[var(--shadow-bg-hover)]">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center"><i className={`${item.icon} text-[20px]`} aria-hidden="true" /></span>
            <span className="flex-1 text-[15px]">{t(`readerLegalPolicies.${item.key}`, { defaultValue: item.title })}</span>
            <i className="fa-solid fa-chevron-right text-[12px]" aria-hidden="true" />
          </button>
        ))}
      </section>
    </main>
  )
}
