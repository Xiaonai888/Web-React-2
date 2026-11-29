import { Link } from 'react-router-dom'
import { useDisplayTranslation } from '../../utils/displayLanguage'
import { registerTranslationNamespace } from '../../i18n/registerTranslations'
import DisplayLanguageMenu from '../../components/common/DisplayLanguageMenu'
import { privacyPolicyTranslations } from './privacyPolicyTranslations'

registerTranslationNamespace('privacyPolicyPage', Object.fromEntries(Object.entries(privacyPolicyTranslations).map(([language, { sections, ...labels }]) => [language, {
  ...labels,
  ...Object.fromEntries(sections.flatMap(([heading, body], index) => [[`heading${index}`, heading], [`body${index}`, body]])),
}])))

export default function PrivacyPolicyPage() {
  const { t } = useDisplayTranslation()
  return (
    <div className="app-page min-h-screen overflow-x-hidden bg-white pb-10 text-[#141414] dark:bg-[var(--shadow-bg-page)] dark:text-[var(--shadow-text-primary)]" style={{ fontFamily: "'Roboto', Arial, sans-serif" }}>
      <header className="sticky top-0 z-50 border-b border-[#e5e7eb] bg-white px-4 py-3 text-[#111827]">
        <div className="mx-auto grid max-w-3xl grid-cols-[88px_minmax(0,1fr)_88px] items-center gap-2">
          <Link to="/" aria-label={t('privacyPolicyPage.home')} className="flex h-10 w-9 items-center justify-start text-[#111827]">
            <i className="fas fa-chevron-left text-[16px]" aria-hidden="true" />
          </Link>
          <h1 className="min-w-0 text-center text-[14px] font-bold tracking-tight sm:text-[20px]">{t('privacyPolicyPage.title')}</h1>
          <div className="flex justify-end"><DisplayLanguageMenu /></div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-3xl px-4 py-5 sm:px-6 sm:py-10">
        <article className="w-full max-w-full break-words text-[13px] leading-6 sm:text-[18px] sm:leading-8">
          <div className="mb-4 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] leading-5 sm:mb-5 sm:text-[18px] sm:leading-7">
            <span className="font-bold">{t('privacyPolicyPage.effective')}</span><time dateTime="2026-11-29">29/11/2026</time>
          </div>
          <p className="mb-5 sm:mb-7">{t('privacyPolicyPage.intro')}</p>
          {privacyPolicyTranslations.en.sections.map((_, index) => (
            <section key={index} className="mb-6 sm:mb-7">
              <h2 className="mb-3 text-[16px] font-bold sm:mb-4 sm:text-[24px]">{index + 1}. {t(`privacyPolicyPage.heading${index}`)}</h2>
              <p>{t(`privacyPolicyPage.body${index}`)}</p>
              {index === 9 && <a href="mailto:alphacentauri12226@gmail.com" className="break-all text-[#0b5cff] underline underline-offset-2 dark:text-blue-300">alphacentauri12226@gmail.com</a>}
            </section>
          ))}
          <Link to="/terms" className="text-[#0b5cff] underline underline-offset-2 dark:text-blue-300">{t('privacyPolicyPage.terms')}</Link>
        </article>
      </main>
    </div>
  )
}
