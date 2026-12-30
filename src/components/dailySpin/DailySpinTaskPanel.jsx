import { useCallback, useEffect, useRef, useState } from 'react'
import { API_BASE_URL, getAuthToken } from '../../config/api'
import { useDisplayTranslation } from '../../utils/displayLanguage'
import { registerTranslationNamespace } from '../../i18n/registerTranslations'
import DailySpinWheel, { hasPendingDailySpinRequest } from './DailySpinWheel'
import DailySpinRewardPopup from './DailySpinRewardPopup'
import { rewards } from './rewards'
import './dailySpin.css'

registerTranslationNamespace('dailySpin', {
  en: {
    title: 'Daily Spin', subtitle: 'Win Coins & Vouchers', available: '{{count}} spins available',
    used: '{{count}} of 6 used today', spin: 'Spin', view: 'View', loading: 'Loading spins…',
    disabled: 'Daily Spin is coming soon.', error: 'Could not load Daily Spin.', retry: 'Retry',
    today: '1 free spin daily • up to 5 more from Diamond episode unlocks',
    wheelTitle: 'Daily Reward Wheel', back: 'Close wheel',
    secure: 'Rewards are chosen securely on the server. Wheel segments are not prize odds.',
    noSpins: 'Unlock an episode with Diamonds to earn another spin.',
    tomorrow: 'You have used all 6 spins. Come back tomorrow!',
    claimError: 'Could not confirm the reward. Retry with the same request.',
    expired: 'The server is unavailable. Please retry.',
    congratulations: 'Congratulations!', added: 'Your reward has been added to your wallet.',
    remaining: '{{count}} spins remaining today', completed: 'You have completed all 6 spins today.',
    noAvailable: 'No spins available right now.', again: 'Spin Again', done: 'Done',
    read: 'Continue Reading', close: 'Close', spinning: 'Spinning…',
    coins: '{{count}} Coins', voucher: '{{count}} Voucher', vouchers: '{{count}} Vouchers',
  },
  km: {
    title: 'បង្វិលប្រចាំថ្ងៃ', subtitle: 'ឈ្នះ Coins និង Voucher', available: 'នៅសល់ {{count}} ដង',
    used: 'បានប្រើ {{count}} ក្នុងចំណោម 6 ដងថ្ងៃនេះ', spin: 'បង្វិល', view: 'មើល', loading: 'កំពុងផ្ទុក…',
    disabled: 'Daily Spin នឹងបើកឆាប់ៗនេះ។', error: 'មិនអាចផ្ទុក Daily Spin បានទេ។', retry: 'សាកម្តងទៀត',
    today: 'ឥតគិតថ្លៃ 1 ដង/ថ្ងៃ • បន្ថែម 5 ដងពីការដោះសោ EP ដោយពេជ្រ',
    wheelTitle: 'កង់រង្វាន់ប្រចាំថ្ងៃ', back: 'បិទកង់',
    secure: 'រង្វាន់កំណត់ដោយ Server។ ទំហំផ្នែកកង់មិនមែនជាភាគរយឈ្នះទេ។',
    noSpins: 'ដោះសោភាគមួយដោយពេជ្រ ដើម្បីទទួលបានការបង្វិលមួយទៀត។',
    tomorrow: 'អ្នកបានប្រើអស់ 6 ដងហើយ។ សូមត្រឡប់មកថ្ងៃស្អែក!',
    claimError: 'មិនទាន់ផ្ទៀងផ្ទាត់រង្វាន់បាន។ សូមសាកម្តងទៀតដោយ Request ដដែល។',
    expired: 'មិនអាចភ្ជាប់ Server បាន។ សូមសាកម្តងទៀត។',
    congratulations: 'អបអរសាទរ!', added: 'រង្វាន់បានបញ្ចូលក្នុងកាបូបរបស់អ្នកហើយ។',
    remaining: 'ថ្ងៃនេះនៅសល់ {{count}} ដង', completed: 'អ្នកបានបង្វិលគ្រប់ 6 ដងថ្ងៃនេះហើយ។',
    noAvailable: 'ឥឡូវមិនមានសិទ្ធិបង្វិលនៅសល់ទេ។', again: 'បង្វិលម្តងទៀត', done: 'រួចរាល់',
    read: 'បន្តអានរឿង', close: 'បិទ', spinning: 'កំពុងបង្វិល…',
    coins: '{{count}} Coins', voucher: '{{count}} Voucher', vouchers: '{{count}} Vouchers',
  },
  zh: {
    title: '每日转盘', subtitle: '赢取金币与兑换券', available: '剩余 {{count}} 次', used: '今日已用 {{count}} / 6 次',
    spin: '旋转', view: '查看', loading: '正在加载…', disabled: '每日转盘即将开放。', error: '无法加载每日转盘。', retry: '重试',
    today: '每日免费1次 • 钻石解锁章节最多再得5次', wheelTitle: '每日奖励转盘', back: '关闭转盘',
    secure: '奖励由服务器安全决定。转盘分区大小不代表中奖概率。',
    noSpins: '使用钻石解锁一章，即可获得一次额外旋转。', tomorrow: '今日6次已用完，请明天再来！',
    claimError: '无法确认奖励，请使用同一请求重试。', expired: '服务器暂时不可用，请重试。',
    congratulations: '恭喜！', added: '奖励已加入钱包。', remaining: '今日剩余 {{count}} 次',
    completed: '今日6次旋转已完成。', noAvailable: '暂无可用次数。', again: '再转一次', done: '完成',
    read: '继续阅读', close: '关闭', spinning: '旋转中…',
    coins: '{{count}} 金币', voucher: '{{count}} 张兑换券', vouchers: '{{count}} 张兑换券',
  },
  ja: {
    title: 'デイリースピン', subtitle: 'コインとクーポンを獲得', available: '残り {{count}} 回', used: '本日 {{count}} / 6 回使用',
    spin: '回す', view: '見る', loading: '読み込み中…', disabled: 'デイリースピンは近日公開です。', error: 'スピンを読み込めません。', retry: '再試行',
    today: '毎日1回無料 • ダイヤでエピソードを解放すると最大5回追加', wheelTitle: 'デイリー報酬ルーレット', back: '閉じる',
    secure: '報酬はサーバーで安全に決定されます。区画の大きさは当選確率ではありません。',
    noSpins: 'ダイヤでエピソードを解放するとスピンが1回増えます。', tomorrow: '本日の6回を使い切りました。明日また！',
    claimError: '報酬を確認できません。同じリクエストで再試行してください。', expired: 'サーバーに接続できません。再試行してください。',
    congratulations: 'おめでとう！', added: '報酬をウォレットに追加しました。', remaining: '本日残り {{count}} 回',
    completed: '本日の6回が完了しました。', noAvailable: '今はスピンがありません。', again: 'もう一度回す', done: '完了',
    read: '続きを読む', close: '閉じる', spinning: '回転中…',
    coins: '{{count}} コイン', voucher: '{{count}} クーポン', vouchers: '{{count}} クーポン',
  },
  ko: {
    title: '데일리 스핀', subtitle: '코인과 바우처 획득', available: '{{count}}회 남음', used: '오늘 {{count}} / 6회 사용',
    spin: '돌리기', view: '보기', loading: '불러오는 중…', disabled: '데일리 스핀이 곧 열립니다.', error: '스핀 정보를 불러올 수 없습니다.', retry: '다시 시도',
    today: '매일 무료 1회 • 다이아로 에피소드를 해제하면 최대 5회 추가', wheelTitle: '일일 보상 룰렛', back: '닫기',
    secure: '보상은 서버에서 안전하게 결정됩니다. 휠 구역 크기는 당첨 확률이 아닙니다.',
    noSpins: '다이아로 에피소드를 해제하면 스핀 1회를 더 얻습니다.', tomorrow: '오늘 6회를 모두 사용했습니다. 내일 다시 오세요!',
    claimError: '보상을 확인할 수 없습니다. 같은 요청으로 재시도하세요.', expired: '서버를 사용할 수 없습니다. 다시 시도하세요.',
    congratulations: '축하합니다!', added: '보상이 지갑에 추가되었습니다.', remaining: '오늘 {{count}}회 남음',
    completed: '오늘 6회를 모두 완료했습니다.', noAvailable: '현재 남은 스핀이 없습니다.', again: '한 번 더', done: '완료',
    read: '계속 읽기', close: '닫기', spinning: '돌리는 중…',
    coins: '{{count}} 코인', voucher: '{{count}} 바우처', vouchers: '{{count}} 바우처',
  },
})

const MAX_STATUS_AGE = 60_000
function getNumber(value) { return Math.max(0, Math.floor(Number(value) || 0)) }
export function normalizeDailySpinStatus(source) {
  if (!source || typeof source !== 'object') return null
  const used = getNumber(source.used_spins ?? source.used)
  const earned = Math.min(5, getNumber(source.earned_spins ?? source.earned))
  const available = Math.min(6, getNumber(source.available_spins ?? source.available))
  return {
    available, used: Math.min(6, used), earned,
    enabled: source.enabled === true,
    nextResetAt: source.next_reset_at || null,
  }
}

function toReward(result) {
  const item = result?.reward
  const type = String(item?.reward_type || item?.type || '')
  const amount = Number(item?.amount || 0)
  const id = String(item?.reward_id || item?.id || '')
  if (!['coin', 'voucher'].includes(type) || !Number.isSafeInteger(amount) || amount <= 0) {
    throw new Error('INVALID_REWARD')
  }
  const expected = `${type}_${amount}`
  if (id !== expected && id !== `${type}-${amount}`) throw new Error('INVALID_REWARD')
  return { id: `${type}-${amount}`, type, amount }
}

export default function DailySpinTaskPanel({ onWalletUpdate, onContinueReading }) {
  const { t } = useDisplayTranslation()
  const [status, setStatus] = useState(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(false)
  const [showWheel, setShowWheel] = useState(false)
  const [win, setWin] = useState(null)
  const [notice, setNotice] = useState('')
  const [spinning, setSpinning] = useState(false)
  const spinBusy = useRef(false)
  const lastLoadedAt = useRef(0)
  const noticeTimeout = useRef(null)
  const statusBusy = useRef(false)
  const loadedToken = useRef('')
  const mutationVersion = useRef(0)
  const midnightTimer = useRef(null)

  const notify = useCallback((message) => {
    setNotice(message)
    if (noticeTimeout.current) clearTimeout(noticeTimeout.current)
    noticeTimeout.current = setTimeout(() => setNotice(''), 2500)
  }, [])

  const loadStatus = useCallback(async (force = false) => {
    const token = getAuthToken()
    if (!token) { setStatus(null); setLoading(false); return }
    const changedAccount = loadedToken.current !== token
    if (changedAccount) { setStatus(null); setLoading(true); lastLoadedAt.current = 0 }
    if (statusBusy.current || (!force && !changedAccount && Date.now() - lastLoadedAt.current < MAX_STATUS_AGE)) return
    statusBusy.current = true
    loadedToken.current = token
    const version = mutationVersion.current
    try {
      const response = await fetch(`${API_BASE_URL}/api/tasks/spin/status`, {
        headers: { Authorization: `Bearer ${token}` }, cache: 'no-store',
      })
      const data = await response.json().catch(() => ({}))
      if (!response.ok || data?.code) throw new Error(String(data.code || 'STATUS_FAILED'))
      if (version !== mutationVersion.current || token !== getAuthToken()) return
      setStatus(normalizeDailySpinStatus(data))
      setLoadError(false)
      lastLoadedAt.current = Date.now()
    } catch (error) {
      console.warn('DAILY_SPIN_STATUS_FAILED', { code: error.message })
      setLoadError(true)
      lastLoadedAt.current = 0
    } finally { statusBusy.current = false; setLoading(false) }
  }, [])

  useEffect(() => {
    void loadStatus(true)
    const onFocus = () => { if (!document.hidden) void loadStatus() }
    window.addEventListener('focus', onFocus)
    document.addEventListener('visibilitychange', onFocus)
    return () => {
      window.removeEventListener('focus', onFocus)
      document.removeEventListener('visibilitychange', onFocus)
      if (noticeTimeout.current) clearTimeout(noticeTimeout.current)
      if (midnightTimer.current) clearTimeout(midnightTimer.current)
    }
  }, [loadStatus])

  useEffect(() => {
    if (midnightTimer.current) clearTimeout(midnightTimer.current)
    const resetAt = Date.parse(status?.nextResetAt || '')
    if (Number.isFinite(resetAt) && resetAt > Date.now()) {
      midnightTimer.current = setTimeout(() => void loadStatus(true),
        Math.min(2_147_483_647, Math.max(1000, resetAt - Date.now() + 800)))
    }
    return () => { if (midnightTimer.current) clearTimeout(midnightTimer.current) }
  }, [status?.nextResetAt, loadStatus])

  const claim = useCallback(async (requestId) => {
    const token = getAuthToken()
    if (!token) throw new Error('UNAUTHORIZED')
    let response
    try {
      response = await fetch(`${API_BASE_URL}/api/tasks/spin/claim`, {
        method: 'POST', headers: {
          'Content-Type': 'application/json', Authorization: `Bearer ${token}`,
        }, body: JSON.stringify({ request_id: requestId }), cache: 'no-store',
      })
    } catch { throw new Error('NETWORK_ERROR') }
    const result = await response.json().catch(() => ({}))
    if (!response.ok || result?.ok === false || result?.code) {
      if (result?.status) setStatus(old => ({ ...old, ...normalizeDailySpinStatus(result.status), enabled: old?.enabled }))
      throw new Error(String(result?.code || 'CLAIM_FAILED'))
    }
    const reward = toReward(result)
    mutationVersion.current += 1
    setLoadError(false)
    setStatus(old => ({
      ...old, ...normalizeDailySpinStatus(result.status), enabled: old?.enabled === true,
    }))
    lastLoadedAt.current = 0
    if (result?.wallet && typeof onWalletUpdate === 'function') onWalletUpdate(result.wallet)
    return { reward, status: result.status, replayed: Boolean(result.replayed) }
  }, [onWalletUpdate])

  const openWheel = () => {
    if (status?.enabled !== true) { notify(t('dailySpin.disabled')); return }
    if (status.available <= 0 && !hasPendingDailySpinRequest()) {
      notify(t(status.used >= 6 ? 'dailySpin.tomorrow' : 'dailySpin.noSpins'))
      return
    }
    setWin(null)
    setShowWheel(true)
  }
  const dismiss = () => {
    if (spinBusy.current) return
    setWin(null); setShowWheel(false)
  }
  const onBusyChange = (next) => {
    spinBusy.current = next
    setSpinning(next)
  }

  return (
    <>
      <section className="flex gap-3 border-b border-[var(--shadow-border)] py-4" aria-label={t('dailySpin.title')}>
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
              <h3 className="text-[14px] font-black leading-5 text-[var(--shadow-text-primary)]">{t('dailySpin.title')}</h3>
              <p className="mt-1 text-[11px] font-semibold leading-4 text-[var(--shadow-text-secondary)]">{t('dailySpin.subtitle')}</p>
              <p className="mt-1 text-[11px] font-semibold leading-4 text-[var(--shadow-text-secondary)]">{t('dailySpin.today')}</p>
            </div>
            <button type="button" className={`min-w-[96px] shrink-0 whitespace-nowrap h-10 rounded-full px-5 text-[12px] font-black leading-none shadow-sm active:scale-[0.98] disabled:cursor-not-allowed ${loading || (!loadError && !status?.enabled) ? 'bg-[var(--shadow-bg-soft)] text-[var(--shadow-text-tertiary)]' : 'bg-[#ff3f62] text-white'}`}
              disabled={loading || (!loadError && !status?.enabled)}
              onClick={loadError ? () => void loadStatus(true) : openWheel}>
              {loadError ? t('dailySpin.retry') : t(!status?.enabled || status?.available > 0 || hasPendingDailySpinRequest() ? 'dailySpin.spin' : 'dailySpin.view')}
            </button>
          </div>
          {loading ? <p className="mt-2 text-[11px] text-[var(--shadow-text-secondary)]">{t('dailySpin.loading')}</p>
            : loadError ? <p className="mt-2 text-[11px] text-[var(--shadow-text-secondary)]">{t('dailySpin.error')}</p>
              : status?.enabled ? (
                <div className="mt-3">
                  <div className="h-1.5 overflow-hidden rounded-full bg-[var(--shadow-bg-soft)]">
                    <div className="h-full rounded-full bg-[#F6B800]" style={{ width: `${Math.min(100, Math.max(0, status.used / 6 * 100))}%` }} />
                  </div>
                  <p className="mt-1 text-[10px] font-semibold text-[var(--shadow-text-tertiary)]">{t('dailySpin.available', { count: status.available })} · {t('dailySpin.used', { count: status.used })}</p>
                </div>
              ) : null}
        </div>
      </section>
      {showWheel && status && (
        <div className="ds-overlay" role="presentation" onClick={dismiss}>
          <div className="ds-modal-wrap ds-wheel-dialog" role="dialog" aria-modal="true"
            aria-label={t('dailySpin.wheelTitle')} onClick={event => event.stopPropagation()}>
            <div className="ds-modal ds-wheel-surface app-card">
              <h2 className="app-title text-lg font-bold">{t('dailySpin.wheelTitle')}</h2>
              <p className="app-muted">{t('dailySpin.available', { count: status.available })}</p>
              <DailySpinWheel rewards={rewards} status={status} requestSpin={claim}
                onReward={result => setWin(result.reward)}
                onNotice={code => notify(t(code))} onBusyChange={onBusyChange} t={t} />
              <p className="app-muted text-center text-xs">{t('dailySpin.secure')}</p>
            </div>
            <button type="button" className="ds-close" disabled={spinning} aria-label={t('dailySpin.back')} onClick={dismiss}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12" /></svg>
            </button>
          </div>
        </div>
      )}
      <DailySpinRewardPopup reward={win} status={status || { available: 0, used: 0 }}
        onClose={dismiss}
        onAgain={() => { setWin(null); setShowWheel(true) }}
        onRead={() => { dismiss(); onContinueReading?.() }} t={t} />
      {notice && <div className="ds-toast fixed left-1/2 top-1/2 z-[10002] w-[min(90vw,340px)] -translate-x-1/2 -translate-y-1/2 rounded-[18px] bg-[var(--shadow-bg-elevated)] px-5 py-4 text-center text-sm font-semibold text-[var(--shadow-text-primary)] shadow-xl ring-1 ring-[var(--shadow-border)]" role="status">{notice}</div>}
    </>
  )
}
