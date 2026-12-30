import { useEffect, useState } from 'react'
import { API_BASE_URL, getAuthToken } from '../../config/api'
import { useNavigate } from 'react-router-dom'
import { useDisplayTranslation } from '../../utils/displayLanguage'
import { registerTranslationNamespace } from '../../i18n/registerTranslations'

registerTranslationNamespace('dailySpinCard', {
  en: { title: 'Daily Spin', subtitle: 'Win Coins & Vouchers', details: '1 free spin daily • up to 5 more from Diamond episode unlocks', view: 'Go' },
  km: { title: 'បង្វិលប្រចាំថ្ងៃ', subtitle: 'ឈ្នះ Coins និង Voucher', details: 'ឥតគិតថ្លៃ 1 ដង/ថ្ងៃ • បន្ថែមរហូតដល់ 5 ដងពីការដោះសោ EP ដោយពេជ្រ', view: 'ទៅ' },
  zh: { title: '每日转盘', subtitle: '赢取金币与兑换券', details: '每天免费1次 • 钻石解锁章节最多再得5次', view: '前往' },
  ja: { title: 'デイリースピン', subtitle: 'コインとクーポンを獲得', details: '毎日1回無料 • ダイヤでエピソードを解放すると最大5回追加', view: '進む' },
  ko: { title: '데일리 스핀', subtitle: '코인과 바우처 획득', details: '매일 무료 1회 • 다이아로 에피소드를 해제하면 최대 5회 추가', view: '이동' },
})

// Task Center owns the row placement; game state/claim/animation live on /tasks/spin.
// Keep the existing props accepted for compatibility with TaskCenterPage.jsx.
export default function DailySpinTaskPanel({ onWalletUpdate: _onWalletUpdate, onContinueReading: _onContinueReading }) {
  const navigate = useNavigate()
  const { t } = useDisplayTranslation()
  const [used, setUsed] = useState(null)
  useEffect(() => {
    const token = getAuthToken()
    if (!token) return
    const controller = new AbortController()
    fetch(`${API_BASE_URL}/api/tasks/spin/status`, { headers: { Authorization: `Bearer ${token}` }, cache: 'no-store', signal: controller.signal })
      .then(response => { if (!response.ok) throw new Error('STATUS_FAILED'); return response.json() })
      .then(body => { if (!controller.signal.aborted && token === getAuthToken() && Number.isInteger(body.used_spins)) setUsed(Math.max(0, Math.min(6, body.used_spins))) })
      .catch(() => {})
    return () => controller.abort()
  }, [])
  return (
    <section className="flex gap-3 border-b border-[var(--shadow-border)] py-4" aria-label={t('dailySpinCard.title')}>
      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#fff3df] text-[#d97706] ring-1 ring-[#ff9f1c]/15 dark:bg-orange-500/10 dark:text-orange-300">
        <svg width="26" height="26" viewBox="0 0 32 32" fill="none" aria-hidden="true">
          <circle cx="16" cy="17" r="12" fill="#F6B800" stroke="currentColor" strokeWidth="1.2" />
          {[0, 60, 120, 180, 240, 300].map((angle, index) => (
            <path key={angle} d="M16 17 L10 6.608 A12 12 0 0 1 22 6.608 Z"
              fill={index % 2 === 0 ? '#FFE89C' : '#F5B400'} stroke="currentColor" strokeWidth="0.6"
              transform={`rotate(${angle} 16 17)`} />
          ))}
          <circle cx="16" cy="17" r="3" fill="#fff" stroke="currentColor" />
          <path d="M12 2 H20 L16 10 Z" fill="currentColor" stroke="#fff" strokeWidth="0.8" />
        </svg>
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="text-[14px] font-black leading-5 text-[var(--shadow-text-primary)]">{t('dailySpinCard.title')}{used !== null ? ` (${used}/6)` : ''}</h3>
            <p className="mt-1 text-[11px] font-semibold leading-4 text-[var(--shadow-text-secondary)]">{t('dailySpinCard.subtitle')}</p>
            <p className="mt-1 text-[11px] font-semibold leading-4 text-[var(--shadow-text-secondary)]">{t('dailySpinCard.details')}</p>
          </div>
          <button type="button" className="min-w-[96px] shrink-0 whitespace-nowrap h-10 rounded-full bg-[#ff3f62] px-5 text-[12px] font-black leading-none text-white shadow-sm active:scale-[0.98] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ff3f62]"
            onClick={() => navigate('/tasks/spin')}>{t('dailySpinCard.view')}</button>
        </div>
      </div>
    </section>
  )
}
