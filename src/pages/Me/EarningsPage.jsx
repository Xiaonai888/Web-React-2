import { useCallback, useMemo, useState, useSyncExternalStore } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { API_BASE_URL, getAuthToken } from '../../config/api'
import { getReaderSessionIdentity, isSameReaderSession } from '../../utils/readerActiveAccount'
import { subscribeReaderAccountChanges } from '../../utils/readerAccountSessionManager'
import { registerTranslationNamespace } from '../../i18n/registerTranslations'
import { getDisplayLanguageId, useDisplayTranslation } from '../../utils/displayLanguage'
import { referralErrorDetails } from '../../utils/referralErrorDetails.js'
import { useSellerStore } from '../../providers/SellerStoreProvider.jsx'
import { useSellerCapabilities } from '../../providers/SellerRuntime.jsx'
import { createReferralRuntimeRequest, referralData } from '../../services/referralRuntimeRequest.js'
import { sellerStorePath } from '../../utils/sellerNavigation.js'
import { createReferralApi, decimal } from '../referralApi.js'
import { useReferralQuery } from '../useReferralQuery.js'
import { PageShell, SurfaceCard } from '../../components/common/PagePrimitives'

// Read-only summary. Seller finance already separates both income sources and
// reports the shared wallet. Never add its available balance to Referral's.
const keys = ['title','balance','diamonds','withdraw','convert','sources','referral','referralSub','referralEarned','myReferral','store','storeSub','storeEarned','myStore','createStore','back','loading','unavailable','retry','rateUnavailable','estimate','sharedDiamonds','actionsUnavailable','breakdownUnavailable']
const words = {
  en: ['Earnings','Total Balance','Diamonds','Withdraw','Convert','Income Sources','Referral Earnings','Earn from your referral link','Earned from Referrals','My Referral','Store Earnings','Earn from selling stories and PDFs','Earned from Store','My Store','Create Store','Back','Loading…','Unavailable','Retry','USD rate unavailable. Balance shown in earned diamonds.','USD equivalent · estimated','Available earnings diamonds','Wallet actions are not available yet.','Income breakdown is not available yet.'],
  km: ['ចំណូល','សមតុល្យសរុប','ពេជ្រ','ដកប្រាក់','បម្លែង','ប្រភពចំណូល','ចំណូលពីការណែនាំ','រកចំណូលតាមតំណណែនាំរបស់អ្នក','ចំណូលពីការណែនាំ','ការណែនាំរបស់ខ្ញុំ','ចំណូលពីហាង','រកចំណូលពីការលក់រឿង និង PDF','ចំណូលពីហាង','ហាងរបស់ខ្ញុំ','បង្កើតហាង','ត្រឡប់ក្រោយ','កំពុងផ្ទុក…','មិនទាន់អាចប្រើបាន','ព្យាយាមម្តងទៀត','មិនមានអត្រា USD។ បង្ហាញសមតុល្យជាពេជ្រចំណូល។','តម្លៃស្មើជា USD · ប៉ាន់ស្មាន','ពេជ្រចំណូលដែលអាចប្រើបាន','មុខងារកាបូបប្រាក់មិនទាន់អាចប្រើបាន។','មិនទាន់អាចបែងចែកចំណូលបាន។'],
  zh: ['收益','总余额','钻石','提现','转换','收入来源','推荐收益','通过推荐链接获得收益','推荐所得','我的推荐','商店收益','通过销售作品和 PDF 获得收益','商店所得','我的商店','创建商店','返回','加载中…','暂不可用','重试','美元汇率不可用，余额以收益钻石显示。','美元等值 · 估算','可用收益钻石','钱包操作暂不可用。','暂无法显示收入明细。'],
  ja: ['収益','合計残高','ダイヤ','出金','変換','収益源','紹介収益','紹介リンクで収益を得る','紹介による収益','マイ紹介','ストア収益','作品やPDFを販売して収益を得る','ストアによる収益','マイストア','ストアを作成','戻る','読み込み中…','利用できません','再試行','USDレートが利用できないため収益ダイヤで表示します。','USD換算 · 推定','利用可能な収益ダイヤ','ウォレット操作はまだ利用できません。','収益の内訳はまだ利用できません。'],
  ko: ['수익','총 잔액','다이아몬드','출금','전환','수익원','추천 수익','추천 링크로 수익을 얻으세요','추천으로 얻은 수익','내 추천','스토어 수익','작품 및 PDF 판매 수익','스토어에서 얻은 수익','내 스토어','스토어 만들기','뒤로','불러오는 중…','사용할 수 없음','다시 시도','USD 환율을 사용할 수 없어 수익 다이아몬드로 표시합니다.','USD 환산 · 추정','사용 가능한 수익 다이아몬드','지갑 기능을 아직 사용할 수 없습니다.','수익 내역을 아직 확인할 수 없습니다.'],
}
registerTranslationNamespace('readerEarnings', Object.fromEntries(Object.entries(words).map(([lang, labels]) => [lang, Object.fromEntries(keys.map((key, index) => [key, labels[index]]))])))

const amountPattern = /^-?(?:0|[1-9]\d{0,29})(?:\.\d{1,8})?$/
const ratePattern = /^(?:0|[1-9]\d{0,11})(?:\.\d{1,12})?$/
const isAmount = value => typeof value === 'string' && amountPattern.test(value)

function subscribe(listener) {
  const off = subscribeReaderAccountChanges(listener)
  window.addEventListener('focus', listener)
  return () => { off(); window.removeEventListener('focus', listener) }
}

function fixed(value, places) {
  const negative = value.startsWith('-')
  const [whole, fraction = ''] = (negative ? value.slice(1) : value).split('.')
  const result = BigInt(whole) * 10n ** BigInt(places) + BigInt(fraction.padEnd(places, '0') || '0')
  return negative ? -result : result
}

// Display estimate only, using the existing verified withdrawal terms rate.
// Floor absolute cents; never round up an available balance or use this in a write.
function usdEquivalent(diamonds, rate) {
  if (!isAmount(diamonds) || typeof rate !== 'string' || !ratePattern.test(rate)) return null
  const r = fixed(rate, 12)
  if (r <= 0n) return null
  const cents = fixed(diamonds, 8) * r / 10n ** 18n
  const absolute = cents < 0n ? -cents : cents
  const whole = String(absolute / 100n).replace(/\B(?=(\d{3})+(?!\d))/g, ',')
  return `${cents < 0n ? '-' : ''}$${whole}.${String(absolute % 100n).padStart(2, '0')}`
}

function Glyph({ kind, className = 'h-6 w-6' }) {
  return <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {kind === 'wallet' ? <><rect x="3" y="6" width="18" height="14" rx="3"/><path d="M3 9V6a2 2 0 0 1 2-2l12-2v4M21 11h-5a2 2 0 0 0 0 4h5"/><path d="M16 13h.01"/></> : kind === 'diamond' ? <><path d="M3 9l4-5h10l4 5-9 11L3 9Z"/><path d="M3 9h18M9 9l3 11 3-11M9 9l3-5 3 5"/></> : kind === 'referral' ? <><circle cx="9" cy="8" r="3"/><path d="M3 19v-2a6 6 0 0 1 12 0v2M17 5a3 3 0 0 1 0 6M21 19v-2a5 5 0 0 0-3-4"/></> : <><path d="M3 10l2-6h14l2 6M4 12v8h16v-8M3 10a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0M10 20v-5h4v5"/></>}
  </svg>
}

function Money({ value, rate, pending, tr, className = '' }) {
  const usd = usdEquivalent(value, rate)
  return <div className={className}>
    <div className="break-words text-[25px] font-extrabold tracking-tight text-[#7435df] dark:text-[#b79aff]">
      {pending ? '…' : usd ?? (isAmount(value) ? decimal(value) : '—')}
      {!pending && !usd && isAmount(value) && <span className="ml-1 text-xs font-medium app-muted">{tr('diamonds')}</span>}
    </div>
    {!pending && usd && <p className="app-muted text-[10px]">{tr('estimate')}</p>}
  </div>
}

function SourceCard({ kind, title, subtitle, label, value, rate, pending, action, onAction, tr, primary = false }) {
  return <SurfaceCard className="p-4">
    <div className="flex items-center gap-3">
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#f0e9ff] text-[#7435df] dark:bg-[#30234a] dark:text-[#c4abff]"><Glyph kind={kind}/></span>
      <div className="min-w-0 flex-1"><h2 className="app-title text-[16px] font-bold">{title}</h2><p className="app-muted mt-0.5 text-xs">{subtitle}</p></div>
    </div>
    <div className="mt-3 flex flex-wrap items-end justify-between gap-2 border-t border-[var(--shadow-border)] pt-3">
      <div className="min-w-0 flex-1"><p className="app-muted text-xs">{label}</p><Money value={value} rate={rate} pending={pending} tr={tr}/></div>
      <button type="button" disabled={!onAction} onClick={onAction} className={`shrink-0 rounded-full px-4 py-2 text-[12px] font-bold disabled:opacity-40 ${primary ? 'bg-[#7939e8] text-white' : 'border border-[#d8c7fa] bg-transparent text-[#7435df] dark:text-[#c4abff]'}`}>{action}<i className="fa-solid fa-chevron-right ml-2 text-[10px]" aria-hidden="true"/></button>
    </div>
  </SurfaceCard>
}

export default function EarningsPage() {
  const token = useSyncExternalStore(subscribe, getAuthToken, () => '')
  const identity = getReaderSessionIdentity(token)
  const scope = identity ? `${identity.userId}:${identity.sessionId}:${identity.deviceId}:${identity.jwtId}` : ''
  if (!identity) return <Navigate to="/login" replace state={{ returnTo: '/me' }}/>
  return <EarningsInner key={scope} token={token} identity={identity} scope={scope}/>
}

function EarningsInner({ token, identity, scope }) {
  const nav = useNavigate(), { t } = useDisplayTranslation()
  const tr = key => t('readerEarnings.' + key)
  const ctx = useSellerStore(), capabilities = useSellerCapabilities()
  const {readReady: REFERRAL_READ_READY, writesReady: REFERRAL_WRITES_READY, withdrawalReady: REFERRAL_WITHDRAW_READY} = capabilities.referral
  const [revision, setRevision] = useState(0)
  const current = useCallback(() => isSameReaderSession(token, getAuthToken()), [token])
  const request = useMemo(() => createReferralRuntimeRequest({
    ready: REFERRAL_READ_READY, writesReady: false, qrReady: false, withdrawalReady: REFERRAL_WITHDRAW_READY,
    baseUrl: API_BASE_URL, getToken: getAuthToken, isCurrent: current, fetcher: (url, init) => window.fetch(url, init),
  }), [current, REFERRAL_READ_READY, REFERRAL_WITHDRAW_READY])
  const referralApi = useMemo(() => request ? createReferralApi(request) : null, [request])
  const sellerApi = ctx?.enabled === true && ctx.accountId === identity.userId ? ctx.api : null
  const storeKnown = ctx?.accountId === identity.userId && ctx.status === 'ready'
  const store = storeKnown ? ctx.store : null
  const noStore = storeKnown && store === null
  const loadFinance = useCallback(async signal => {
    const data = await sellerApi.finance(signal)
    if (!current() || !data || !['available_diamonds','seller_net_diamonds','referral_net_diamonds'].every(k => isAmount(data[k]))) throw new Error('SELLER_INVALID_DATABASE_RESPONSE')
    return data
  }, [sellerApi, current])
  const finance = useReferralQuery(scope, sellerApi && storeKnown && store ? loadFinance : null, revision)
  const loadReferral = useCallback(async signal => {
    const data = await referralApi.overview(signal)
    if (!current() || !data || !isAmount(data.available_diamonds)) throw new Error('REFERRAL_INVALID_DATABASE_RESPONSE')
    return data
  }, [referralApi, current])
  // Referral totals may include seller credits. Use them as Referral-only
  // only when the authenticated seller overview confirms no store exists.
  const referral = useReferralQuery(scope, REFERRAL_READ_READY && referralApi && (!storeKnown || noStore || !sellerApi || finance.status === 'error') ? loadReferral : null, revision)
  const loadTerms = useCallback(async signal => referralData(await request({ path: '/api/referral/payment/terms', signal })), [request])
  const terms = useReferralQuery(scope, request && REFERRAL_WITHDRAW_READY ? loadTerms : null, revision)
  const loadReaderWallet = useCallback(async signal => {
    if (!current()) throw new Error('READER_SESSION_CHANGED')
    const response = await fetch(`${API_BASE_URL.replace(/\/$/, '')}/api/users/me/summary`, { headers: { Authorization: `Bearer ${token}` }, cache: 'no-store', signal, redirect: 'error' })
    const payload = await response.json()
    if (!response.ok || payload?.ok === false || String(payload?.user?.id).toLowerCase() !== String(identity.userId).toLowerCase() || !current() || signal.aborted) throw new Error('READER_WALLET_UNAVAILABLE')
    const raw = payload?.wallet?.diamond_balance
    const value = typeof raw === 'number' && Number.isSafeInteger(raw) ? String(raw) : raw
    if (!isAmount(value)) throw new Error('READER_WALLET_UNAVAILABLE')
    return value
  }, [token, identity.userId, current])
  const wallet = useReferralQuery(scope, loadReaderWallet, revision)

  const data = finance.status === 'success' ? finance.data : null
  const referralDataValue = referral.status === 'success' ? referral.data : null
  const available = data?.available_diamonds ?? referralDataValue?.available_diamonds ?? null
  const referralEarned = data?.referral_net_diamonds ?? (noStore && isAmount(referralDataValue?.net_earned_diamonds) ? referralDataValue.net_earned_diamonds : null)
  const storeEarned = data?.seller_net_diamonds ?? (noStore ? '0' : null)
  const hasBreakdown = isAmount(referralEarned) && isAmount(storeEarned)
  const rate = terms.status === 'success' ? terms.data?.usdPerDiamond : null
  const locale = getDisplayLanguageId(), kh = locale === 'km'
  const issues = [
    [kh ? 'លក្ខខណ្ឌដកប្រាក់' : 'Withdrawal terms', terms],
    [kh ? 'ទិន្នន័យ Referral' : 'Referral overview', referral],
    [kh ? 'ចំណូលហាង' : 'Store income', finance],
    [kh ? 'កាបូបអ្នកអាន' : 'Reader wallet', wallet],
    [kh ? 'ព័ត៌មានហាង' : 'Store profile', ctx],
  ].filter(([, state]) => state?.status === 'error').map(([label, state]) => ({ label, ...referralErrorDetails(state.error, locale) }))
  const retryableIssue = issues.some(issue => issue.retryable)
  // Known eligibility failures require account action, not repeated requests.
  const retryMissing = issues.length === 0 && (!hasBreakdown || !isAmount(available))
  const pending = finance.status === 'loading' || (!data && referral.status === 'loading') || capabilities.status === 'loading' || ctx?.status === 'loading'
  const walletReady = capabilities.status === 'resolved' && REFERRAL_READ_READY
  const canConvert = REFERRAL_WRITES_READY && walletReady && isAmount(available)
  const canWithdraw = REFERRAL_WITHDRAW_READY && walletReady && terms.status === 'success' && isAmount(available)
  let storePath = null
  if (storeKnown && store?.status === 'active') {
    try { storePath = sellerStorePath(store.slug) } catch { /* Invalid store identity: fail closed. */ }
  }
  const go = path => () => {
    if (!current()) return
    if (['/me/referral', '/me/referral/withdraw', '/me/referral/transfer'].includes(path) || path === storePath) {
      nav(path, { state: { earningsReturn: { version: 1, readerId: identity.userId, from: 'earnings' } } })
      return
    }
    nav(path)
  }
  const retry = () => { if (ctx?.enabled && ctx.status === 'error') void ctx.refresh(); setRevision(v => v + 1) }

  return <PageShell className="pb-8">
    <header className="app-nav sticky top-0 z-40 border-b"><div className="mx-auto grid h-14 max-w-[680px] grid-cols-[40px_1fr_40px] items-center px-3"><button type="button" className="flex h-10 w-10 items-center justify-center app-title" aria-label={tr('back')} onClick={go('/me')}><i className="fa-solid fa-chevron-left text-[17px]" aria-hidden="true"/></button><h1 className="app-title text-center text-[19px] font-extrabold">{tr('title')}</h1><span/></div></header>
    <main className="mx-auto max-w-[680px] space-y-4 px-4 py-4">
      <section className="relative overflow-hidden rounded-[18px] border border-[#e9e1f8] bg-gradient-to-br from-white to-[#eee6ff] p-4 dark:border-[#453561] dark:from-[#211b30] dark:to-[#302346]">
        <div className="flex items-center justify-between gap-2"><div className="min-w-0 flex-1"><p className="app-muted text-sm font-medium">{tr('balance')}</p><Money value={available} rate={rate} pending={pending} tr={tr} className="mt-1 [&>div]:text-[34px]"/>
          <div className="mt-2 flex items-center gap-1.5 app-title"><img src="/assets/Icons/Diamond.svg" alt="" width="18" height="18" className="h-[18px] w-[18px] shrink-0 object-contain"/><span className="text-[13px]">{wallet.status === 'loading' ? '…' : decimal(wallet.data)} {tr('diamonds')}</span></div>
        </div><div className="flex h-[76px] w-[76px] shrink-0 items-center justify-center rounded-[24px] bg-white/60 text-[#8e65e5] dark:bg-white/5 dark:text-[#b79aff]"><Glyph kind="wallet" className="h-12 w-12"/></div></div>
        {!pending && isAmount(available) && <p className="app-muted mt-3 text-[11px]">{tr('sharedDiamonds')}: {decimal(available)}</p>}
        {!pending && isAmount(available) && !usdEquivalent(available, rate) && <p className="app-muted mt-1 text-[11px]">{tr('rateUnavailable')}</p>}
      </section>
      <div className="grid grid-cols-2 gap-2"><button type="button" disabled={!canWithdraw} onClick={go('/me/referral/withdraw')} className="rounded-xl bg-[#ffd43b] px-3 py-3 text-sm font-bold text-[#171717] disabled:opacity-40">{tr('withdraw')}</button><button type="button" disabled={!canConvert} onClick={go('/me/referral/transfer')} className="rounded-xl border border-[#d8c7fa] bg-[#f5efff] px-3 py-3 text-sm font-bold text-[#7435df] disabled:opacity-40 dark:border-[#554078] dark:bg-[#28203b] dark:text-[#c4abff]">{tr('convert')}</button></div>
      {!canWithdraw && !canConvert && !pending && <p className="app-muted text-xs">{tr('actionsUnavailable')}</p>}
      <h2 className="app-title pt-1 text-[17px] font-extrabold">{tr('sources')}</h2>
      <SourceCard kind="referral" title={tr('referral')} subtitle={tr('referralSub')} label={tr('referralEarned')} value={referralEarned} rate={rate} pending={pending} action={tr('myReferral')} onAction={go('/me/referral')} tr={tr} primary/>
      <SourceCard kind="store" title={tr('store')} subtitle={tr('storeSub')} label={tr('storeEarned')} value={storeEarned} rate={rate} pending={pending} action={tr('myStore')} onAction={storePath ? go(storePath) : null} tr={tr}/>
      {!pending && !hasBreakdown && <p className="app-muted text-xs" role="status">{tr('breakdownUnavailable')}</p>}
      {!pending && issues.length > 0 && <SurfaceCard className="space-y-3 p-4">
        {issues.map(issue => <div key={issue.label} role="alert" className="space-y-1 text-xs">
          <p className="app-title font-semibold">{issue.label}</p>
          <p className="app-muted">{issue.message}</p>
          <code className="block break-all text-[11px] app-muted">{issue.code}</code>
        </div>)}
      </SurfaceCard>}
      {!pending && (retryableIssue || retryMissing) && <button type="button" onClick={retry} className="app-title w-full rounded-xl border border-[var(--shadow-border)] py-3 text-sm font-semibold">{tr('retry')}</button>}
    </main>
  </PageShell>
}
