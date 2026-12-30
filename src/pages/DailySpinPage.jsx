import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { API_BASE_URL, getAuthToken } from '../config/api'
import { useDisplayTranslation } from '../utils/displayLanguage'
import { registerTranslationNamespace } from '../i18n/registerTranslations'
import { PageShell } from '../components/common/PagePrimitives'
import DailySpinWheel, { hasPendingDailySpinRequest } from '../components/dailySpin/DailySpinWheel'
import DailySpinRewardPopup from '../components/dailySpin/DailySpinRewardPopup'
import { rewards } from '../components/dailySpin/rewards'
import '../components/dailySpin/dailySpin.css'

registerTranslationNamespace('dailySpin', {
  en: {
    title: 'Daily Spin', heading: 'SPIN & WIN', tagline: 'DAILY REWARDS',
    spin: 'SPIN NOW', spinning: 'Spinning…', view: 'View', close: 'Close',
    available: '{{count}} spins available', used: '{{count}} of 6 used today',
    remaining: '{{count}} spins remaining today', noAvailable: 'No spins available right now.',
    congratulations: 'Congratulations!', added: 'Your reward has been added to your wallet.',
    again: 'Spin Again', done: 'Done', read: 'Unlock Now',
    coins: '{{count}} Coins', voucher: '{{count}} Voucher', vouchers: '{{count}} Vouchers',
    noSpins: 'Unlock an episode with Diamonds to earn another spin.',
    tomorrow: 'You have used all 6 spins. Come back tomorrow!', completed: 'You have completed all 6 spins today.',
    claimError: 'Could not confirm the reward. Retry the same spin.',
    disabled: 'Spins are temporarily unavailable.', error: 'Unable to load spins.', retry: 'Try Again',
    loading: 'Loading spins…', back: 'Back to Task Center',
    rules: 'RULES', rule1: '1 free spin every day.',
    rule2: 'Unlock 1 episode with Diamonds for 1 extra spin (up to 5).',
    rule3: 'Maximum 6 spins per Cambodia day. Unused spins expire at midnight.',
    secure: 'Rewards are awarded securely on the server. Wheel sections do not represent the prize odds.',
    spinsLeft: 'Spins left: {{count}}', unlockNow: 'UNLOCK NOW', comeBack: 'COME BACK TOMORROW',
    unavailable: 'SPIN UNAVAILABLE',
  },
  km: {
    title: 'បង្វិលប្រចាំថ្ងៃ', heading: 'បង្វិល និង ឈ្នះ', tagline: 'រង្វាន់ប្រចាំថ្ងៃ',
    spin: 'បង្វិលឥឡូវ', spinning: 'កំពុងបង្វិល…', view: 'មើល', close: 'បិទ',
    available: 'នៅសល់ {{count}} ដង', used: 'បានប្រើ {{count}} ក្នុងចំណោម 6 ដង',
    remaining: 'ថ្ងៃនេះនៅសល់ {{count}} ដង', noAvailable: 'ឥឡូវមិនមានសិទ្ធិបង្វិលទេ។',
    congratulations: 'អបអរសាទរ!', added: 'រង្វាន់បានបញ្ចូលក្នុងកាបូបរបស់អ្នកហើយ។',
    again: 'បង្វិលម្តងទៀត', done: 'រួចរាល់', read: 'ដោះសោឥឡូវ',
    coins: '{{count}} Coins', voucher: '{{count}} Voucher', vouchers: '{{count}} Vouchers',
    noSpins: 'ដោះសោភាគរឿងដោយពេជ្រ ដើម្បីទទួលបានការបង្វិលមួយទៀត។',
    tomorrow: 'ប្រើអស់ 6 ដងហើយ។ សូមត្រឡប់មកថ្ងៃស្អែក!', completed: 'បង្វិលគ្រប់ 6 ដងថ្ងៃនេះហើយ។',
    claimError: 'មិនអាចបញ្ជាក់រង្វាន់បានទេ។ សូមសាកបង្វិលដដែលម្តងទៀត។',
    disabled: 'មុខងារបង្វិលមិនទាន់អាចប្រើបានទេ។', error: 'មិនអាចផ្ទុកស្ថានភាពបានទេ។', retry: 'សាកម្តងទៀត',
    loading: 'កំពុងផ្ទុក…', back: 'ត្រឡប់ទៅ Task Center',
    rules: 'ច្បាប់', rule1: 'ឥតគិតថ្លៃ 1 ដងរាល់ថ្ងៃ។',
    rule2: 'ដោះសោ 1 EP ដោយពេជ្រ ទទួលបានបន្ថែម 1 ដង (រហូតដល់ 5)។',
    rule3: 'អតិបរមា 6 ដងក្នុងមួយថ្ងៃតាមម៉ោងកម្ពុជា។ សិទ្ធិដែលមិនប្រើផុតកំណត់នៅម៉ោង 00:00។',
    secure: 'Server ជាអ្នកសម្រេចរង្វាន់។ ទំហំផ្នែកកង់មិនមែនជាភាគរយឈ្នះទេ។',
    spinsLeft: 'សល់ {{count}} ដង', unlockNow: 'ដោះសោឥឡូវ', comeBack: 'ចាំថ្ងៃស្អែក',
    unavailable: 'មិនទាន់អាចបង្វិលបាន',
  },
  zh: {
    title: '每日转盘', heading: '旋转赢奖', tagline: '每日奖励', spin: '立即旋转', spinning: '旋转中…', view: '查看', close: '关闭',
    available: '剩余 {{count}} 次', used: '今日已用 {{count}} / 6 次', remaining: '今日剩余 {{count}} 次',
    noAvailable: '当前没有可用次数。', congratulations: '恭喜！', added: '奖励已加入钱包。',
    again: '再转一次', done: '完成', read: '立即解锁', coins: '{{count}} 金币', voucher: '{{count}} 张兑换券', vouchers: '{{count}} 张兑换券',
    noSpins: '使用钻石解锁一章，即可获得一次额外旋转。', tomorrow: '今天6次已用完，明天再来！', completed: '今天6次旋转已完成。',
    claimError: '无法确认奖励，请重试同一次旋转。', disabled: '转盘暂不可用。', error: '无法加载转盘。', retry: '重试', loading: '正在加载…',
    back: '返回任务中心', rules: '规则', rule1: '每天免费旋转1次。', rule2: '钻石解锁1章可额外获得1次（最多5次）。',
    rule3: '每天最多6次，按柬埔寨时间午夜重置，未用次数过期。', secure: '奖励由服务器决定。转盘区块不代表中奖概率。',
    spinsLeft: '剩余次数：{{count}}', unlockNow: '立即解锁', comeBack: '明天再来', unavailable: '暂不可旋转',
  },
  ja: {
    title: 'デイリースピン', heading: 'スピンで獲得', tagline: '毎日の報酬', spin: '今すぐ回す', spinning: '回転中…', view: '見る', close: '閉じる',
    available: '残り {{count}} 回', used: '本日 {{count}} / 6 回', remaining: '本日残り {{count}} 回', noAvailable: '現在利用できる回数はありません。',
    congratulations: 'おめでとう！', added: '報酬をウォレットに追加しました。', again: 'もう一度回す', done: '完了', read: '今すぐ解放',
    coins: '{{count}} コイン', voucher: '{{count}} クーポン', vouchers: '{{count}} クーポン',
    noSpins: 'ダイヤでエピソードを解放するとスピンが1回増えます。', tomorrow: '本日6回は終了です。明日また！', completed: '本日6回が完了しました。',
    claimError: '報酬を確認できません。同じスピンを再試行してください。', disabled: '現在利用できません。', error: 'スピンを読み込めません。', retry: '再試行', loading: '読み込み中…',
    back: 'タスクセンターへ戻る', rules: 'ルール', rule1: '毎日1回無料。', rule2: 'ダイヤで1話解放すると1回追加（最大5回）。',
    rule3: 'カンボジア時間で1日最大6回。未使用分は深夜0時に失効。', secure: '報酬はサーバーが決定します。区画の大きさは確率ではありません。',
    spinsLeft: '残り {{count}} 回', unlockNow: '今すぐ解放', comeBack: 'また明日', unavailable: '利用不可',
  },
  ko: {
    title: '데일리 스핀', heading: '돌리고 받기', tagline: '매일 보상', spin: '지금 돌리기', spinning: '회전 중…', view: '보기', close: '닫기',
    available: '{{count}}회 남음', used: '오늘 {{count}} / 6회', remaining: '오늘 {{count}}회 남음', noAvailable: '현재 남은 횟수가 없습니다.',
    congratulations: '축하합니다!', added: '보상이 지갑에 추가되었습니다.', again: '다시 돌리기', done: '완료', read: '지금 해제',
    coins: '{{count}} 코인', voucher: '{{count}} 바우처', vouchers: '{{count}} 바우처',
    noSpins: '다이아로 에피소드를 해제하면 스핀 1회를 더 얻습니다.', tomorrow: '오늘 6회가 끝났습니다. 내일 다시 오세요!', completed: '오늘 6회를 모두 완료했습니다.',
    claimError: '보상을 확인할 수 없습니다. 같은 스핀을 다시 시도하세요.', disabled: '현재 사용할 수 없습니다.', error: '스핀을 불러올 수 없습니다.', retry: '다시 시도', loading: '불러오는 중…',
    back: '태스크 센터로 돌아가기', rules: '규칙', rule1: '매일 1회 무료.', rule2: '다이아로 에피소드 1개 해제 시 1회 추가(최대5회).',
    rule3: '캄보디아 시간 하루 최대6회, 사용하지 않은 횟수는 자정에 소멸.', secure: '보상은 서버에서 결정됩니다. 휠 구역 크기는 당첨 확률이 아닙니다.',
    spinsLeft: '남은 횟수: {{count}}', unlockNow: '지금 해제', comeBack: '내일 다시', unavailable: '사용 불가',
  },
})

const STATUS_TTL_MS = 60_000
function nonnegativeInt(value) { return Math.max(0, Math.floor(Number(value) || 0)) }
function normalizeStatus(source) {
  if (!source || typeof source !== 'object') return null
  return {
    available: Math.min(6, nonnegativeInt(source.available_spins ?? source.available)),
    used: Math.min(6, nonnegativeInt(source.used_spins ?? source.used)),
    earned: Math.min(5, nonnegativeInt(source.earned_spins ?? source.earned)),
    enabled: source.enabled === true,
    nextResetAt: source.next_reset_at || null,
  }
}
function normalizeReward(result) {
  const value = result?.reward
  const type = String(value?.reward_type || value?.type || '')
  const amount = Number(value?.amount)
  const id = String(value?.reward_id || value?.id || '')
  if (!['coin', 'voucher'].includes(type) || !Number.isSafeInteger(amount) || amount <= 0
    || (id !== `${type}_${amount}` && id !== `${type}-${amount}`)) {
    throw new Error('INVALID_REWARD')
  }
  return { id: `${type}-${amount}`, type, amount }
}

export default function DailySpinPage() {
  const navigate = useNavigate()
  const { t } = useDisplayTranslation()
  const wheelRef = useRef(null)
  const noticeTimer = useRef(null)
  const midnightTimer = useRef(null)
  const lastLoadedAt = useRef(0)
  const loadedToken = useRef('')
  const mutationVersion = useRef(0)
  const statusBusy = useRef(false)
  const mounted = useRef(true)
  const [status, setStatus] = useState(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(false)
  const [busy, setBusy] = useState(false)
  const [reward, setReward] = useState(null)
  const [notice, setNotice] = useState('')

  const notify = useCallback((message) => {
    if (!mounted.current) return
    setNotice(message)
    if (noticeTimer.current) clearTimeout(noticeTimer.current)
    noticeTimer.current = setTimeout(() => { if (mounted.current) setNotice('') }, 2600)
  }, [])
  const loadStatus = useCallback(async (force = false) => {
    const token = getAuthToken()
    if (!token) { if (mounted.current) { setStatus(null); setLoading(false); setLoadError(true) }; return }
    const differentAccount = token !== loadedToken.current
    if (statusBusy.current || (!differentAccount && !force && Date.now() - lastLoadedAt.current < STATUS_TTL_MS)) return
    statusBusy.current = true
    loadedToken.current = token
    const version = mutationVersion.current
    try {
      const response = await fetch(`${API_BASE_URL}/api/tasks/spin/status`, {
        headers: { Authorization: `Bearer ${token}` }, cache: 'no-store',
      })
      const body = await response.json().catch(() => ({}))
      if (!response.ok || body?.code) throw new Error(String(body?.code || 'STATUS_FAILED'))
      if (!mounted.current || version !== mutationVersion.current || token !== getAuthToken()) return
      setStatus(normalizeStatus(body))
      setLoadError(false)
      lastLoadedAt.current = Date.now()
    } catch (error) {
      if (mounted.current) {
        console.warn('DAILY_SPIN_STATUS', { code: String(error?.message || 'NETWORK_ERROR').slice(0,80) })
        setLoadError(true)
        lastLoadedAt.current = 0
      }
    } finally { statusBusy.current = false; if (mounted.current) setLoading(false) }
  }, [])

  useEffect(() => {
    mounted.current = true
    void loadStatus(true)
    const checkFocus = () => { if (!document.hidden) void loadStatus() }
    document.addEventListener('visibilitychange', checkFocus)
    window.addEventListener('focus', checkFocus)
    return () => {
      mounted.current = false
      document.removeEventListener('visibilitychange', checkFocus)
      window.removeEventListener('focus', checkFocus)
      if (noticeTimer.current) clearTimeout(noticeTimer.current)
      if (midnightTimer.current) clearTimeout(midnightTimer.current)
    }
  }, [loadStatus])
  useEffect(() => {
    if (midnightTimer.current) clearTimeout(midnightTimer.current)
    const nextReset = Date.parse(status?.nextResetAt || '')
    if (Number.isFinite(nextReset) && nextReset > Date.now()) {
      midnightTimer.current = setTimeout(() => void loadStatus(true),
        Math.max(1000, Math.min(2_147_483_647, nextReset - Date.now() + 800)))
    }
    return () => { if (midnightTimer.current) clearTimeout(midnightTimer.current) }
  }, [status?.nextResetAt, loadStatus])

  const claim = useCallback(async (requestId) => {
    const token = getAuthToken()
    if (!token) throw new Error('UNAUTHORIZED')
    let response
    try {
      response = await fetch(`${API_BASE_URL}/api/tasks/spin/claim`, {
        method: 'POST', cache: 'no-store',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ request_id: requestId }),
      })
    } catch { throw new Error('NETWORK_ERROR') }
    const body = await response.json().catch(() => ({}))
    if (!response.ok || body?.ok === false || body?.code) {
      if (body?.status && mounted.current) setStatus(previous => ({ ...normalizeStatus(body.status), enabled: previous?.enabled === true }))
      throw new Error(String(body?.code || 'CLAIM_FAILED'))
    }
    const obtained = normalizeReward(body)
    mutationVersion.current += 1
    if (mounted.current) {
      setStatus(previous => ({ ...normalizeStatus(body.status), enabled: previous?.enabled === true }))
      setLoadError(false)
      lastLoadedAt.current = 0
      // Task Center's cached overview is now stale; the next page entry must refresh.
      try {
        const reader = JSON.parse(sessionStorage.getItem('shadow_reader_user') || localStorage.getItem('shadow_reader_user') || 'null')
        const key = String(reader?.id || reader?.user_id || 'reader-session')
        const cached = window.__shadowTaskCenterOverviewState?.get?.(key)
        if (cached) { cached.lastSuccessAt = 0; cached.lastData = null }
      } catch { /* wallet credit is already committed; cache is only a hint */ }
    }
    return { reward: obtained, status: body.status, replayed: body.replayed === true }
  }, [])

  const pending = hasPendingDailySpinRequest()
  const available = Number(status?.available || 0)
  const used = Number(status?.used || 0)
  const canSpin = status?.enabled === true && (available > 0 || pending)
  const maxed = used >= 6
  const unlockNeeded = status?.enabled === true && !canSpin && !maxed
  const primaryLabel = loading ? t('dailySpin.loading') : loadError ? t('dailySpin.retry')
    : status?.enabled !== true ? t('dailySpin.unavailable') : busy ? t('dailySpin.spinning')
    : canSpin ? t('dailySpin.spin') : maxed ? t('dailySpin.comeBack') : t('dailySpin.unlockNow')
  const onPrimary = () => {
    if (loading || busy) return
    if (loadError) { void loadStatus(true); return }
    if (unlockNeeded) { navigate('/'); return } // Confirmed Stories/Home feed route; no invented story ID.
    if (canSpin) wheelRef.current?.spin()
  }
  const closePopup = () => setReward(null)

  return (
    <PageShell className="ds-own-page">
      <main className="ds-game-screen mx-auto w-full max-w-[960px]">
        <section className="ds-game-content mx-auto w-full max-w-[530px] px-4 pb-10 pt-7">
          <button type="button" className="ds-game-exit" aria-label={t('dailySpin.close')} disabled={busy}
            onClick={(event) => {
              event.preventDefault()
              event.stopPropagation()
              navigate('/tasks', { replace: true })
            }}
          >
            <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
          </button>
          <h1 className="ds-game-banner" aria-label={`${t('dailySpin.heading')} ${t('dailySpin.tagline')}`}>
            <svg viewBox="0 0 340 145" aria-hidden="true">
              <defs><path id="ds-title-arc" d="M35 83 Q170 20 305 83"/><path id="ds-sub-arc" d="M75 115 Q170 75 265 115"/></defs>
              <path d="M65 99 Q170 56 275 99 L262 118 L274 139 Q170 100 66 139 L78 118 Z" fill="#4920c4" stroke="#351080" strokeWidth="2"/>
              <path d="M85 91 Q170 56 255 91 L255 127 Q170 92 85 127 Z" fill="#7546fa"/>
              <text className="ds-arc-title" textAnchor="middle"><textPath href="#ds-title-arc" startOffset="50%">{t('dailySpin.heading')}</textPath></text>
              <text className="ds-arc-sub" textAnchor="middle"><textPath href="#ds-sub-arc" startOffset="50%">{t('dailySpin.tagline')}</textPath></text>
              <text x="48" y="48" fill="#ffd43b" fontSize="19">★</text><text x="275" y="48" fill="#ffd43b" fontSize="19">★</text>
            </svg>
          </h1>
          <DailySpinWheel ref={wheelRef} rewards={rewards}
            status={status || { available: 0, used: 0 }} requestSpin={claim}
            onReward={value => setReward(value.reward)}
            onNotice={key => notify(t(key))}
            onBusyChange={setBusy} t={t} showHubButton={false} />
          <p className="ds-game-remaining" aria-live="polite">
            {loading ? t('dailySpin.loading') : t('dailySpin.spinsLeft', { count: available })}
          </p>
          <button type="button" className="ds-game-action" disabled={loading || busy || (status?.enabled !== true && !loadError) || maxed}
            onClick={onPrimary}>{primaryLabel}</button>
          {!loading && !loadError && unlockNeeded && <p className="ds-game-hint">{t('dailySpin.noSpins')}</p>}
          {!loading && !loadError && status?.enabled !== true && <p className="ds-game-hint">{t('dailySpin.disabled')}</p>}
          {!loading && loadError && <p className="ds-game-hint">{t('dailySpin.error')}</p>}
          <div className="ds-game-rules">
            <h3>{t('dailySpin.rules')}</h3>
            <p>{t('dailySpin.rule1')}</p>
            <p>{t('dailySpin.rule2')}</p>
            <p>{t('dailySpin.rule3')}</p>
            <p className="ds-game-disclosure">{t('dailySpin.secure')}</p>
          </div>
        </section>
      </main>
      <DailySpinRewardPopup reward={reward} status={status || { available: 0, used: 0 }}
        onClose={closePopup} onAgain={() => { closePopup(); wheelRef.current?.spin() }}
        onRead={() => { closePopup(); navigate('/') }} t={t} />
      {notice && <div className="ds-toast ds-game-toast" role="status">{notice}</div>}
    </PageShell>
  )
}
