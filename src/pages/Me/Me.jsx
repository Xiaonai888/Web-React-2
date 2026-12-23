import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { sellerOnboardingDestination } from '../../utils/sellerOnboardingReturn.js'
import { referralOnboardingDestination } from '../../utils/referralOnboardingReturn.js'
import { getDisplayLanguageId, useDisplayTranslation } from '../../utils/displayLanguage'
import { useAuthorPageNotifications } from '../../providers/AuthorPageNotificationProvider'
import ShadowInstallCard from '../../components/ShadowInstallCard.jsx'
import { registerTranslationNamespace } from '../../i18n/registerTranslations'
import MeSupportButton from '../../components/Me/MeSupportButton'
import DiamondPurchaseSuccessModal from '../../components/Shop/DiamondPurchaseSuccessModal'
import StoryLanguageOnboardingModal from '../../components/StoryLanguageOnboardingModal'
import { getCountryFeature, loadCountrySettings } from '../../utils/countrySettings'
import MenuRow from '../../components/Me/MeMenuRow'
import ProfileSwitcherSheet from '../../components/shared/ProfileSwitcherSheet'
import { readProfileSwitcherCache, rememberSwitcherSummary, rememberSwitcherFrame } from '../../services/profileSwitcherCache.js'
import { useSellerStore } from '../../providers/SellerStoreProvider.jsx'
import { sellerStorePath } from '../../utils/sellerNavigation.js'
import { applyTheme, getStoredTheme } from '../../utils/meTheme'
import { getActiveReaderToken, getActiveReaderUser, getReaderSessionIdentity, saveActiveReaderUser } from '../../utils/readerActiveAccount'
import { isReaderAccountResponseCurrent, subscribeReaderAccountChanges } from '../../utils/readerAccountSessionManager'
import { listRememberedReaderAccounts, forgetRememberedReaderAccount, rememberReaderAccount } from '../../utils/readerRememberedAccounts'
import { beginReaderAccountSwitch, clearReaderAccountSwitchIntent } from '../../utils/readerAccountSwitchIntent'
import ReaderAccountChooser from '../../components/reader-account/ReaderAccountChooser'
import { logoutActiveReader, readerLogoutErrorMessage } from '../../utils/readerLogout'
import {
  seoOnboardingDestination
} from '../../seo/seoReturnTo.js'

const SettingsSheet = lazy(() => import('../../components/Me/MeSettingsSheet'))

registerTranslationNamespace('meEarnings', {
  en: { title: 'Earnings' },
  km: { title: 'ចំណូល' },
  zh: { title: '收益' },
  ja: { title: '収益' },
  ko: { title: '수익' },
})

registerTranslationNamespace('mePage', {
  en: {
    khmerLanguage: 'Khmer',
    englishLanguage: 'English',
    chineseLanguage: 'Chinese',
    japaneseLanguage: 'Japanese',
    koreanLanguage: 'Korean',
    languageFlag: '{{language}} flag',
    closeLanguage: 'Close language',
    closeSettings: 'Close settings',
    closeProfileSwitcher: 'Close profile switcher',
    authorPage: 'Author Page',
    notification: '{{count}} notification',
    notifications: '{{count}} notifications',
    manageAccount: 'Manage Account',
    chooseReaderAccount: 'Change reader account',
    closeAccountChooser: 'Close account chooser',
    accountLoginNote: 'Switching reader accounts requires signing in to the selected account.',
    reader: 'Reader',
    switchingTo: 'Switching to',
    inbox: 'Inbox',
    switchProfile: 'Switch Profile',
    coin: 'Coin',
    premiumPerks: 'Premium Perks',
    go: 'Go',
    shadowMall: 'Shadow Mall',
    library: 'Library',
    myFrame: 'My Frame',
    game: 'Game',
    app: 'App',
    savedPosts: 'Saved Posts',
    authorDashboardShortcut: 'Author Dashboard shortcut',
  },
  km: {
    khmerLanguage: 'ខ្មែរ',
    englishLanguage: 'អង់គ្លេស',
    chineseLanguage: 'ចិន',
    japaneseLanguage: 'ជប៉ុន',
    koreanLanguage: 'កូរ៉េ',
    languageFlag: 'ទង់ជាតិ {{language}}',
    closeLanguage: 'បិទភាសា',
    closeSettings: 'បិទការកំណត់',
    closeProfileSwitcher: 'បិទការប្តូរ Profile',
    authorPage: 'ទំព័រអ្នកនិពន្ធ',
    notification: '{{count}} ការជូនដំណឹង',
    notifications: '{{count}} ការជូនដំណឹង',
    manageAccount: 'គ្រប់គ្រងគណនី',
    chooseReaderAccount: 'ប្ដូរគណនីអ្នកអាន',
    closeAccountChooser: 'បិទបញ្ជីគណនី',
    accountLoginNote: 'ដើម្បីប្ដូរគណនីអ្នកអាន សូមចូលគណនីដែលបានជ្រើសម្ដងទៀត។',
    reader: 'អ្នកអាន',
    switchingTo: 'កំពុងប្តូរទៅ',
    inbox: 'ប្រអប់សារ',
    switchProfile: 'ប្តូរ Profile',
    coin: 'Coin',
    premiumPerks: 'អត្ថប្រយោជន៍ Premium',
    go: 'ទៅ',
    shadowMall: 'Shadow Mall',
    library: 'បណ្ណាល័យ',
    myFrame: 'ស៊ុមរបស់ខ្ញុំ',
    game: 'ហ្គេម',
    app: 'កម្មវិធី',
    savedPosts: 'Post ដែលបានរក្សាទុក',
    authorDashboardShortcut: 'ផ្លូវកាត់ Author Dashboard',
  },
  zh: {
    khmerLanguage: '高棉语',
    englishLanguage: '英语',
    chineseLanguage: '中文',
    japaneseLanguage: '日语',
    koreanLanguage: '韩语',
    languageFlag: '{{language}}旗帜',
    closeLanguage: '关闭语言设置',
    closeSettings: '关闭设置',
    closeProfileSwitcher: '关闭个人资料切换',
    authorPage: '作者页面',
    notification: '{{count}} 条通知',
    notifications: '{{count}} 条通知',
    manageAccount: '管理账号',
    chooseReaderAccount: '切换读者账号',
    closeAccountChooser: '关闭账号列表',
    accountLoginNote: '切换读者账号需要重新登录所选账号。',
    reader: '读者',
    switchingTo: '正在切换到',
    inbox: '收件箱',
    switchProfile: '切换个人资料',
    coin: 'Coin',
    premiumPerks: 'Premium 权益',
    go: '前往',
    shadowMall: 'Shadow Mall',
    library: '书库',
    myFrame: '我的头像框',
    game: '游戏',
    app: '应用',
    savedPosts: '已保存帖子',
    authorDashboardShortcut: '作者控制台快捷方式',
  },
  ja: {
    khmerLanguage: 'クメール語',
    englishLanguage: '英語',
    chineseLanguage: '中国語',
    japaneseLanguage: '日本語',
    koreanLanguage: '韓国語',
    languageFlag: '{{language}}の旗',
    closeLanguage: '言語設定を閉じる',
    closeSettings: '設定を閉じる',
    closeProfileSwitcher: 'プロフィール切替を閉じる',
    authorPage: '作者ページ',
    notification: '{{count}} 件の通知',
    notifications: '{{count}} 件の通知',
    manageAccount: 'アカウント管理',
    chooseReaderAccount: '読者アカウントを切り替え',
    closeAccountChooser: 'アカウント一覧を閉じる',
    accountLoginNote: 'アカウントの切り替えには、選択したアカウントで再ログインしてください。',
    reader: '読者',
    switchingTo: '切り替え先',
    inbox: '受信箱',
    switchProfile: 'プロフィール切替',
    coin: 'Coin',
    premiumPerks: 'Premium 特典',
    go: '開く',
    shadowMall: 'Shadow Mall',
    library: 'ライブラリ',
    myFrame: 'マイフレーム',
    game: 'ゲーム',
    app: 'アプリ',
    savedPosts: '保存した投稿',
    authorDashboardShortcut: '作者ダッシュボードのショートカット',
  },
  ko: {
    khmerLanguage: '크메르어',
    englishLanguage: '영어',
    chineseLanguage: '중국어',
    japaneseLanguage: '일본어',
    koreanLanguage: '한국어',
    languageFlag: '{{language}} 국기',
    closeLanguage: '언어 설정 닫기',
    closeSettings: '설정 닫기',
    closeProfileSwitcher: '프로필 전환 닫기',
    authorPage: '작가 페이지',
    notification: '알림 {{count}}개',
    notifications: '알림 {{count}}개',
    manageAccount: '계정 관리',
    chooseReaderAccount: '독자 계정 전환',
    closeAccountChooser: '계정 목록 닫기',
    accountLoginNote: '독자 계정을 바꾸려면 선택한 계정으로 다시 로그인하세요.',
    reader: '독자',
    switchingTo: '전환 중',
    inbox: '받은편지함',
    switchProfile: '프로필 전환',
    coin: 'Coin',
    premiumPerks: 'Premium 혜택',
    go: '이동',
    shadowMall: 'Shadow Mall',
    library: '라이브러리',
    myFrame: '내 프레임',
    game: '게임',
    app: '앱',
    savedPosts: '저장한 게시물',
    authorDashboardShortcut: '작가 대시보드 바로가기',
  },
})

const API_BASE_URL = 'https://shadow-backend-kucw.onrender.com'


const DISPLAY_LOCALES = {
  km: 'km-KH',
  en: 'en-US',
  zh: 'zh-CN',
  ja: 'ja-JP',
  ko: 'ko-KR',
}

function formatDisplayNumber(value) {
  const number = Number(value || 0)
  const locale = DISPLAY_LOCALES[getDisplayLanguageId()] || 'en-US'
  return new Intl.NumberFormat(locale).format(number)
}

function getReaderToken() {
  return getActiveReaderToken()
}

function getStoredReaderUser() {
  return getActiveReaderUser()
}

function getPendingStoryOnboardingId() {
  const id = String(getStoredReaderUser()?.id || '')
  if (!getReaderToken() || !id) return ''

  try {
    const pending = localStorage.getItem(
      `shadow_story_onboarding_pending_v1:${id}`
    )
    const done = localStorage.getItem(
      `shadow_story_onboarding_done_v1:${id}`
    )
    return pending === '1' && done !== '1' ? id : ''
  } catch {
    return ''
  }
}

function saveReaderUser(user, requestToken) {
  return saveActiveReaderUser(user, requestToken)
}

function clearReaderSession() {
  localStorage.removeItem('shadow_reader_token')
  localStorage.removeItem('shadow_reader_user')
  sessionStorage.removeItem('shadow_reader_token')
  sessionStorage.removeItem('shadow_reader_user')
}

function isReaderAuthFailure(response, data) {
  const code = String(data?.code || '')

  if (
    import.meta.env.DEV &&
    [401, 403].includes(response.status)
  ) {
    const localToken = localStorage.getItem('shadow_reader_token')
    const sessionToken = sessionStorage.getItem('shadow_reader_token')
    const activeToken = getReaderToken()

    console.error('SHADOW_MINE_AUTH_ERROR', {
      time: new Date().toISOString(),
      endpoint: response.url.split('?')[0],
      status: response.status,
      code: code || 'UNKNOWN_AUTH_ERROR',
      localTokenExists: Boolean(localToken),
      sessionTokenExists: Boolean(sessionToken),
      activeTokenExists: Boolean(activeToken),
      tokensMatch: Boolean(
        localToken && sessionToken &&
        localToken === sessionToken
      ),
      activeMatchesLocal: Boolean(
        activeToken && activeToken === localToken
      ),
      activeMatchesSession: Boolean(
        activeToken && activeToken === sessionToken
      ),
    })
  }
  return (
    (response.status === 401 &&
      ['TOKEN_REQUIRED', 'TOKEN_EXPIRED', 'TOKEN_INVALID'].includes(code)) ||
    (response.status === 403 && code === 'WRONG_TOKEN_TYPE')
  )
}

const iconBox = 'flex h-9 w-9 shrink-0 items-center justify-center text-[#111827] dark:text-white'

function HeaderIcon({ icon, customIcon = null, label, to, onClick, badgeCount = 0 }) {
  const showBadge = Number(badgeCount) > 0
  const content = (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className="relative flex h-9 w-9 items-center justify-center rounded-full text-[#1f2430] active:scale-95 dark:bg-[#202331] dark:text-white"
    >
      {customIcon || <i className={`${icon} text-[22px]`} />}
      {showBadge ? (
        <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#ef4444] px-1 text-[9px] font-extrabold leading-none text-white ring-2 ring-white dark:ring-[#202331]">
          {badgeCount > 99 ? `${formatDisplayNumber(99)}+` : formatDisplayNumber(badgeCount)}
        </span>
      ) : null}
    </button>
  )

  return to ? <Link to={to}>{content}</Link> : content
}

function BalanceItem({ value, label, to, state }) {
  const content = (
    <div className="text-center">
      <div className="text-[15px] font-extrabold text-[#111827] dark:text-white">{value}</div>
      <div className="mt-1 text-[10.5px] font-normal text-[#8d94a1] dark:text-white/50">{label}</div>
    </div>
  )

  return to ? (
    <Link to={to} state={state} className="block active:scale-[0.98]">
      {content}
    </Link>
  ) : content
}

function QuickAction({ icon, title, subtitle, to, onClick }) {
  const body = (
    <div className="flex min-w-0 items-center gap-3">
      <div className={iconBox}>
        <i className={`${icon} text-[14px]`} />
      </div>

      <div className="min-w-0">
        <div className="line-clamp-1 text-[13.5px] font-normal text-[#111827] dark:text-white">
          {title}
        </div>

        <div className="mt-0.5 line-clamp-1 text-[11.5px] text-[#8d94a1] dark:text-white/50">
          {subtitle}
        </div>
      </div>
    </div>
  )

  const className =
    'min-w-0 flex-1 px-3.5 py-3.5 text-left active:scale-[0.99]'

  return to ? (
    <Link to={to} className={className}>
      {body}
    </Link>
  ) : (
    <button
      type="button"
      onClick={onClick}
      className={className}
    >
      {body}
    </button>
  )
}

function MeReaderAvatar({ avatarUrl, avatarLetter, displayName, frameUrl, loggedIn = true, compact = false }) {
  return (
    <span className="relative block h-full w-full">
      <span className={`absolute ${frameUrl ? 'inset-[17%]' : 'inset-0'} flex items-center justify-center overflow-hidden rounded-full bg-[#202638] text-white`}>
        {loggedIn && avatarUrl ? <img src={avatarUrl} alt={displayName} className="h-full w-full object-cover" /> : loggedIn ? <span className={`${compact ? 'text-[18px]' : 'text-[26px]'} font-extrabold`}>{avatarLetter}</span> : <i className="far fa-user text-[26px]" />}
      </span>
      {frameUrl ? <img src={frameUrl} alt="" className="pointer-events-none absolute inset-0 h-full w-full object-contain" /> : null}
    </span>
  )
}



export default function Me() {
  const navigate = useNavigate()
  const location = useLocation()
  const { t: tx } = useDisplayTranslation()
  const { authorUnreadCount } = useAuthorPageNotifications()
  const [settingsOpen, setSettingsOpen] = useState(() => new URLSearchParams(window.location.search).get('settings') === '1')
  const [settingsLoaded, setSettingsLoaded] = useState(settingsOpen)

const [storyOnboardingId, setStoryOnboardingId] = useState(
  getPendingStoryOnboardingId
)

const finishStoryOnboarding = (reason) => {
  if (!storyOnboardingId) return

  const activeReaderId = String(
    getStoredReaderUser()?.id || ''
  )

  if (activeReaderId !== storyOnboardingId) return

  try {
    localStorage.setItem(
      `shadow_story_onboarding_done_v1:${storyOnboardingId}`,
      '1'
    )
    localStorage.removeItem(
      `shadow_story_onboarding_pending_v1:${storyOnboardingId}`
    )
  } catch {}

  setStoryOnboardingId('')

  const destination =
  sellerOnboardingDestination(
    location.state,
    activeReaderId,
    reason
  ) ||
  seoOnboardingDestination(
    location.state,
    activeReaderId,
    reason
  ) ||
  referralOnboardingDestination(
    location.state,
    activeReaderId,
    reason
  )

  if (destination) {
    navigate(destination.path, {
      replace: true,
      state: destination.state
    })
  }
}
  const [profileSwitcherOpen, setProfileSwitcherOpen] = useState(
  () => new URLSearchParams(window.location.search).get('switch-account') === '1'
)
  const [authorLoading, setAuthorLoading] = useState(false)
  const [authorPage, setAuthorPage] = useState(null)
  const [profileDisplay, setProfileDisplay] = useState(() => readProfileSwitcherCache(getReaderToken()))
  const [checkingAuthorPage, setCheckingAuthorPage] = useState(Boolean(getReaderToken()))
  const [switchingProfile, setSwitchingProfile] = useState(false)
  const [inboxUnreadCount, setInboxUnreadCount] = useState(0)
  const [authorCommentUnreadCount, setAuthorCommentUnreadCount] = useState(0)
  const [storedUser, setStoredUser] = useState(() => getStoredReaderUser())
  const [checkingUser, setCheckingUser] = useState(Boolean(getReaderToken() && !getStoredReaderUser()))
  const [meSummaryLoaded, setMeSummaryLoaded] = useState(!getReaderToken())
  const [walletBalance, setWalletBalance] = useState({
    diamonds: 0,
    gems: 0,
    vouchers: 0,
  })

  const [, setAccountVersion] = useState(0)
  const token = getReaderToken()
  const activeTokenRef = useRef(token)
  const [accountChooserOpen, setAccountChooserOpen] = useState(false)
  const [rememberedAccounts, setRememberedAccounts] = useState(listRememberedReaderAccounts)
  const [libraryUnreadCount, setLibraryUnreadCount] = useState(0)
  const [diamondCreditNotice, setDiamondCreditNotice] = useState(null)
  const diamondCreditNoticeAckRef = useRef(null)
  const [activeProfileFrame, setActiveProfileFrame] = useState(() => {
    const url = readProfileSwitcherCache(getReaderToken()).frameUrl
    return url ? { image_url: url } : null
  })

  useEffect(() => {
    const currentUser = getStoredReaderUser()
    if (currentUser && localStorage.getItem('shadow_reader_token') === token &&
        isReaderAccountResponseCurrent(token, currentUser.id)) {
      rememberReaderAccount(currentUser)
      setRememberedAccounts(listRememberedReaderAccounts())
    }
  }, [token])

  useEffect(() => subscribeReaderAccountChanges(() => {
    const nextToken = getReaderToken()
    const nextUser = getStoredReaderUser()
    const isChanged = activeTokenRef.current !== nextToken
    activeTokenRef.current = nextToken
    setStoredUser(nextUser)
    setRememberedAccounts(listRememberedReaderAccounts())
    if (!isChanged) return
    setAccountVersion((version) => version + 1)
    setAuthorPage(null)
    const cachedProfile = readProfileSwitcherCache(nextToken)
    setProfileDisplay(cachedProfile)
    setInboxUnreadCount(0)
    setWalletBalance({ diamonds: 0, gems: 0, vouchers: 0 })
    setCheckingUser(Boolean(nextToken && !nextUser))
    setCheckingAuthorPage(Boolean(nextToken))
    setMeSummaryLoaded(!nextToken)
    setLibraryUnreadCount(0)
    setAuthorCommentUnreadCount(0)
    setDiamondCreditNotice(null)
    setActiveProfileFrame(cachedProfile.frameUrl ? { image_url: cachedProfile.frameUrl } : null)
    setStoryOnboardingId(getPendingStoryOnboardingId())
    setAccountChooserOpen(false)
    setProfileSwitcherOpen(false)
    setSwitchingProfile(false)
    setSettingsOpen(false)
  }), [])
const [appAllowed, setAppAllowed] = useState(true)
const [gameAllowed, setGameAllowed] = useState(true)
useEffect(() => {
  let active = true
  loadCountrySettings().then(data => {
    if (!active) return
    setAppAllowed(getCountryFeature(data, 'app', true))
    setGameAllowed(getCountryFeature(data, 'game', true))
  })
  return () => { active = false }
}, [token])

  useEffect(() => {
    if (!token) { setActiveProfileFrame(null); return undefined }
    const controller = new AbortController()
    fetch(`${API_BASE_URL}/api/profile-frames/selection`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: 'no-store',
      signal: controller.signal,
    }).then(response => response.ok ? response.json() : null).then(data => {
      if (controller.signal.aborted || !isReaderAccountResponseCurrent(token) || data?.ok !== true) return
      rememberSwitcherFrame(token, data)
      setActiveProfileFrame(data.frame || null)
    }).catch(() => {
      // Preserve the known display frame during temporary network failure.
    })
    return () => controller.abort()
  }, [token])

  useEffect(() => {
    if (!token) {
      setLibraryUnreadCount(0)
      return
    }

    const controller = new AbortController()
    let active = true

    async function loadLibraryUnreadCount() {
      try {
        const response = await fetch(
          `${API_BASE_URL}/api/reader/subscriptions/unread-today-count`,
          {
            headers: { Authorization: `Bearer ${token}` },
            cache: 'no-store',
            signal: controller.signal,
          }
        )

        if (!response.ok) return
        const data = await response.json()

        if (active && isReaderAccountResponseCurrent(token) && data.ok !== false) {
          setLibraryUnreadCount(
            Math.max(0, Math.floor(Number(data.unread_count) || 0))
          )
        }
      } catch {}
    }

    loadLibraryUnreadCount()

    return () => {
      active = false
      controller.abort()
    }
  }, [token])

  useEffect(() => {
    if (!token) {
      setDiamondCreditNotice(null)
      return
    }

    const controller = new AbortController()
    let active = true

    async function loadDiamondCreditNotice() {
      try {
        const response = await fetch(
          `${API_BASE_URL}/api/purchase/credit-notices/next`,
          {
            headers: { Authorization: `Bearer ${token}` },
            cache: 'no-store',
            signal: controller.signal,
          }
        )
        if (!response.ok) return

        const data = await response.json().catch(() => ({}))
        if (
          active &&
          isReaderAccountResponseCurrent(token) &&
          data.ok === true &&
          data.notice?.id &&
          Number(data.notice.diamonds) > 0
        ) {
          setDiamondCreditNotice(data.notice)
        }
      } catch {}
    }

    loadDiamondCreditNotice()

    return () => {
      active = false
      controller.abort()
    }
  }, [token])

  const isLoggedIn = Boolean(token)
  const isPremium = false

  const displayReader = storedUser || (isLoggedIn ? profileDisplay.summary?.reader : null)
  const displayName = displayReader?.name || (isLoggedIn ? tx('mePage.reader') : tx('clickToLogin'))
  const avatarUrl = displayReader?.avatar_url || displayReader?.avatarUrl || ''
  const avatarLetter = displayReader?.name?.charAt(0)?.toUpperCase() || 'S'
  const profileFrameUrl = (() => {
    try {
      const url = new URL(activeProfileFrame?.image_url)
      return url.protocol === 'https:' ? url.href : ''
    } catch { return '' }
  })()
  const authorPageName = authorPage?.page_name || authorPage?.name || tx('mePage.authorPage')
  const authorPageLogo = authorPage?.avatar_url || authorPage?.profile_image_url || authorPage?.logo_url || ''
  const hasAuthorPage = Boolean(authorPage?.page_username)
  const sellerContext = useSellerStore()

const hasSellerStore =
  sellerContext?.enabled === true &&
  sellerContext?.status === 'ready' &&
  sellerContext?.store?.status === 'active'

const displayAuthorPage = authorPage || (!meSummaryLoaded && isLoggedIn ? profileDisplay.summary?.author : null)
const canSwitchProfile = hasAuthorPage || hasSellerStore || Boolean(displayAuthorPage?.page_username)

const fromSellerSwitcher = Boolean(
  hasSellerStore &&
  sellerContext?.accountId &&
  location.state?.sellerSwitcherAccount === sellerContext.accountId &&
  new URLSearchParams(location.search).get('switch-account') === '1'
)
  const authorPageNotificationCount = authorUnreadCount

  useEffect(() => {
    document.body.classList.toggle(
      'settings-popup-open',
      settingsOpen || profileSwitcherOpen || switchingProfile || accountChooserOpen
    )

    return () => {
      document.body.classList.remove('settings-popup-open')
    }
  }, [settingsOpen, profileSwitcherOpen, switchingProfile, accountChooserOpen])

  useEffect(() => {
    applyTheme(getStoredTheme())
  }, [])

  useEffect(() => {
    let ignore = false
    const controller = new AbortController()

    async function loadMeSummary() {
      const currentToken = token
      const currentUser = getStoredReaderUser()

      if (!currentToken) {
        if (!ignore) {
          setStoredUser(null)
          setAuthorPage(null)
          setProfileDisplay({})
          setInboxUnreadCount(0)
          setWalletBalance({ diamonds: 0, gems: 0, vouchers: 0 })
          setCheckingUser(false)
          setCheckingAuthorPage(false)
          setMeSummaryLoaded(true)
        }
        return
      }

      if (!currentUser) setCheckingUser(true)
      setCheckingAuthorPage(true)
      setMeSummaryLoaded(false)

      try {
        const response = await fetch(`${API_BASE_URL}/api/users/me/summary`, {
          headers: { Authorization: `Bearer ${currentToken}` },
          cache: 'no-store',
          signal: controller.signal,
        })
        const data = await response.json().catch(() => ({}))

        if (ignore || !isReaderAccountResponseCurrent(currentToken)) return

        if (isReaderAuthFailure(response, data)) {
          if (getReaderToken() !== currentToken) return
          clearReaderSession()
          setProfileDisplay({})
          setActiveProfileFrame(null)
          activeTokenRef.current = ''
          setAccountVersion((version) => version + 1)
          setStoredUser(null)
          setAuthorPage(null)
          setInboxUnreadCount(0)
          setWalletBalance({ diamonds: 0, gems: 0, vouchers: 0 })
          setMeSummaryLoaded(true)
          return
        }

        if (!response.ok || data.ok === false || !data.user ||
            !isReaderAccountResponseCurrent(currentToken, data.user.id)) return

        rememberSwitcherSummary(currentToken, data)
        setProfileDisplay(readProfileSwitcherCache(currentToken))
        saveReaderUser(data.user, currentToken)
        if (localStorage.getItem('shadow_reader_token') === getReaderToken()) {
          rememberReaderAccount(data.user)
          setRememberedAccounts(listRememberedReaderAccounts())
        }
        setStoredUser(data.user)
        setStoryOnboardingId(getPendingStoryOnboardingId())
        setAuthorPage(data.has_author_page && data.author_page ? data.author_page : null)
        setInboxUnreadCount(Number(data.inbox_unread_count || 0))
        setWalletBalance({
          diamonds: Number(data.wallet?.diamond_balance || 0),
          gems: Number(data.wallet?.gem_balance || data.wallet?.coin_balance || 0),
          vouchers: Number(data.wallet?.voucher_balance || 0),
        })
        setMeSummaryLoaded(true)
      } catch {
        if (!ignore && isReaderAccountResponseCurrent(currentToken) && !currentUser) {
          setStoredUser(null)
        }
      } finally {
        if (!ignore && (!currentToken || isReaderAccountResponseCurrent(currentToken))) {
          setCheckingUser(false)
          setCheckingAuthorPage(false)
        }
      }
    }

    loadMeSummary()
    return () => {
      ignore = true
      controller.abort()
    }
  }, [token])

  useEffect(() => {
  if (!token || !hasAuthorPage) {
    setAuthorCommentUnreadCount(0)
    return
  }

  let ignore = false

  async function loadAuthorCommentUnreadCount() {
    try {
      const response = await fetch(
        `${API_BASE_URL}/api/comments/me/author-unread-count`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
          cache: 'no-store',
        }
      )

      const data = await response.json().catch(() => ({}))

      if (!ignore && isReaderAccountResponseCurrent(token) && response.ok && data.ok !== false) {
        setAuthorCommentUnreadCount(
          Math.max(0, Number(data.unread_count || 0))
        )
      }
    } catch {}
  }

  loadAuthorCommentUnreadCount()

  return () => {
    ignore = true
  }
}, [token, hasAuthorPage])

  const handleDismissDiamondCreditNotice = () => {
    if (!diamondCreditNotice || diamondCreditNoticeAckRef.current) return

    const noticeId = diamondCreditNotice.id
    const currentToken = getReaderToken()
    diamondCreditNoticeAckRef.current = noticeId
    setDiamondCreditNotice(null)

    if (!currentToken) {
      diamondCreditNoticeAckRef.current = null
      return
    }

    fetch(
      `${API_BASE_URL}/api/purchase/credit-notices/${encodeURIComponent(noticeId)}/seen`,
      {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${currentToken}` },
        cache: 'no-store',
        keepalive: true,
      }
    )
      .catch(() => {})
      .finally(() => {
        if (diamondCreditNoticeAckRef.current === noticeId) {
          diamondCreditNoticeAckRef.current = null
        }
      })
  }

  const handleLogout = async () => {
    const result = await logoutActiveReader()
    if (!result.ok) {
      window.alert(readerLogoutErrorMessage(getDisplayLanguageId()))
      return
    }
    if (result.navigate) navigate('/login', { replace: true })
  }

  const handleAuthorDashboard = async () => {
    if (authorLoading) return

    const currentToken = getReaderToken()

    if (!currentToken) {
      navigate('/login')
      return
    }

    if (checkingAuthorPage) return

    if (meSummaryLoaded) {
      navigate(
        hasAuthorPage
          ? '/author/dashboard'
          : '/event'
      )
      return
    }

    try {
      setAuthorLoading(true)

      const response = await fetch(
        `${API_BASE_URL}/api/authors/me`,
        {
          headers: {
            Authorization: `Bearer ${currentToken}`,
          },
        }
      )

      const data = await response
        .json()
        .catch(() => ({}))

      if (!isReaderAccountResponseCurrent(currentToken)) return

      if (isReaderAuthFailure(response, data)) {
        const localToken = localStorage.getItem('shadow_reader_token')
        const sessionToken = sessionStorage.getItem('shadow_reader_token')
        if ((localToken && localToken !== currentToken) ||
            (sessionToken && sessionToken !== currentToken)) return
        clearReaderSession()
        navigate('/login', { replace: true })
        return
      }

      if (
        response.ok &&
        data.has_author_page
      ) {
        setAuthorPage(
          data.author_page || null
        )
        navigate('/author/dashboard')
        return
      }

      navigate('/event')
    } catch {
      if (isReaderAccountResponseCurrent(currentToken)) navigate('/event')
    } finally {
      setAuthorLoading(false)
    }
  }


  const handleOpenProfileArea = () => {
  if (!isLoggedIn) {
    navigate('/login')
    return
  }

  navigate('/profile')
}

const handleOpenProfileSwitcher = (event) => {
  event.stopPropagation()

  if (!isLoggedIn) {
    navigate('/login')
    return
  }

  if (canSwitchProfile) {
  setProfileSwitcherOpen(true)
}
}

  const handleViewAuthorPage = () => {
  if (!authorPage?.page_username) {
    // A cached profile is a display hint, not an authorization decision.
    return
  }

  setProfileSwitcherOpen(false)
  setSwitchingProfile(true)

  window.setTimeout(() => {
    navigate('/author/page')
  }, 800)
}
  const handleOwnAccount = () => {
    setProfileSwitcherOpen(false)
    navigate('/profile')
  }

  const handleManageAccount = () => {
    setProfileSwitcherOpen(false)
    navigate('/profile/settings?from=me-switcher')
  }

  const openReaderAccountChooser = () => {
    setRememberedAccounts(listRememberedReaderAccounts())
    setAccountChooserOpen(true)
  }

  const chooseReaderAccount = (account) => {
    if (!beginReaderAccountSwitch(account, '/me')) return
    setAccountChooserOpen(false)
    navigate('/login', { state: { returnTo: '/me' } })
  }

  const addReaderAccount = () => {
    clearReaderAccountSwitchIntent()
    setAccountChooserOpen(false)
    navigate('/login', { state: { returnTo: '/me' } })
  }

  const removeRememberedAccount = (account) => {
    forgetRememberedReaderAccount(account.id)
    setRememberedAccounts(listRememberedReaderAccounts())
  }

  return (
    <div className="min-h-screen bg-[#fafafa] pb-[100px] dark:bg-[#0d0f16]">
      {settingsLoaded ? (
        <Suspense fallback={null}>
          <SettingsSheet open={settingsOpen} onClose={() => setSettingsOpen(false)} isLoggedIn={isLoggedIn} />
        </Suspense>
      ) : null}

<StoryLanguageOnboardingModal
  open={Boolean(storyOnboardingId)}
  onFinish={finishStoryOnboarding}
/>
      <DiamondPurchaseSuccessModal
        open={Boolean(diamondCreditNotice) && !settingsOpen && !profileSwitcherOpen && !switchingProfile}
        confirmed={Boolean(diamondCreditNotice)}
        diamonds={diamondCreditNotice?.diamonds || 0}
        bonusCoins={diamondCreditNotice?.bonus_coins || 0}
        bonusVouchers={diamondCreditNotice?.bonus_vouchers || 0}
        paymentMethod={diamondCreditNotice?.payment_method || 'payway'}
        delayed
        onClose={handleDismissDiamondCreditNotice}
      />
      {switchingProfile ? (
  <div className="fixed inset-0 z-[9999] flex flex-col items-center justify-center bg-white px-6 text-center dark:bg-[#0d0f16]">
    <div className="relative flex h-[86px] w-[86px] items-center justify-center">
      <div className="absolute inset-0 rounded-full border-2 border-[#e5e7eb] border-t-[#9ca3af] animate-spin" />
      <div className="flex h-[64px] w-[64px] items-center justify-center overflow-hidden rounded-full bg-white shadow-sm ring-1 ring-black/10 dark:bg-white/10 dark:ring-white/10">
        {authorPageLogo ? (
          <img src={authorPageLogo} alt={authorPageName} className="h-full w-full object-cover" />
        ) : (
          <span className="text-[20px] font-extrabold text-[#111827] dark:text-white">
            {authorPageName.charAt(0).toUpperCase()}
          </span>
        )}
      </div>
    </div>

    <div className="mt-5 text-[18px] font-medium text-[#111827] dark:text-white">
      {tx('mePage.switchingTo')}
    </div>
    <div className="mt-1 line-clamp-2 max-w-[280px] text-[18px] font-semibold text-[#111827] dark:text-white">
      {authorPageName}
    </div>

   <img
  src="/assets/Icons/Logo Shadow 2.svg"
  alt="Shadow"
  className="absolute bottom-14 h-auto w-[150px] object-contain"
/>
  </div>
) : null}
      {accountChooserOpen ? (
        <div className="fixed inset-0 z-[150] flex items-end justify-center sm:items-center">
          <button type="button" className="absolute inset-0 bg-black/40" aria-label={tx('mePage.closeAccountChooser')} onClick={() => setAccountChooserOpen(false)} />
          <div className="relative max-h-[88vh] w-full max-w-md overflow-y-auto rounded-t-[24px] bg-white p-4 pb-8 shadow-2xl sm:rounded-[24px] dark:bg-[#12141d]">
            <div className="mb-3 flex items-center justify-end">
              <button type="button" onClick={() => setAccountChooserOpen(false)} aria-label={tx('mePage.closeAccountChooser')} className="flex h-9 w-9 items-center justify-center rounded-full bg-[#f1f2f5] text-[#111827] dark:bg-white/10 dark:text-white">
                <i className="fa-solid fa-xmark" />
              </button>
            </div>
            <ReaderAccountChooser
              accounts={rememberedAccounts}
              activeUserId={getReaderSessionIdentity(token)?.userId || ''}
              onChoose={chooseReaderAccount}
              onRemove={removeRememberedAccount}
              onAdd={addReaderAccount}
            />
            <p className="px-2 pt-3 text-[12px] text-[#7b8190] dark:text-white/60">{tx('mePage.accountLoginNote')}</p>
          </div>
        </div>
      ) : null}
      <ProfileSwitcherSheet
  open={profileSwitcherOpen}
  activeProfile={fromSellerSwitcher ? 'seller' : 'reader'}
showAuthorPage={Boolean(displayAuthorPage?.page_username)}
onClose={(reason) => {
  setProfileSwitcherOpen(false)

  if (
    new URLSearchParams(location.search).get('switch-account') !== '1'
  ) return

  if (reason === 'navigate') return

  if (fromSellerSwitcher) {
    navigate(
      sellerStorePath(sellerContext.store.slug),
      { replace: true }
    )
    return
  }

  navigate('/me', { replace: true })
}}
        displayName={displayName}
        avatarUrl={avatarUrl}
        avatarLetter={avatarLetter}
        frameUrl={profileFrameUrl}
        authorPage={displayAuthorPage}
        authorNotificationCount={authorPageNotificationCount}
        onOwnAccount={handleOwnAccount}
        onAuthorPage={handleViewAuthorPage}
        onManageAccount={handleManageAccount}
      />

      <main className="mx-auto max-w-5xl px-4 pt-4">
        <section className="px-3 pb-4 pt-1">
          <div className="flex justify-end gap-2">
  <MeSupportButton />
  <HeaderIcon
    to="/inbox"
    label={tx('mePage.inbox')}
    badgeCount={inboxUnreadCount}
    customIcon={
      <svg
        viewBox="0 0 24 24"
        className="h-[22px] w-[22px]"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <rect x="3.5" y="5.5" width="17" height="13" rx="1.5" />
        <path d="m4.5 7 7.5 6 7.5-6" />
      </svg>
    }
  />

  <HeaderIcon
    label={tx('settings')}
    onClick={() => { setSettingsLoaded(true); setSettingsOpen(true) }}
    customIcon={
      <svg
        viewBox="0 0 24 24"
        className="h-[22px] w-[22px]"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <circle cx="12" cy="12" r="3" />
        <path d="M19.4 15a1.7 1.7 0 0 0 .34 1.87l.05.05-2.87 2.87-.05-.05A1.7 1.7 0 0 0 15 19.4a1.7 1.7 0 0 0-1 1.55V21h-4v-.05A1.7 1.7 0 0 0 9 19.4a1.7 1.7 0 0 0-1.87.34l-.05.05-2.87-2.87.05-.05A1.7 1.7 0 0 0 4.6 15a1.7 1.7 0 0 0-1.55-1H3v-4h.05A1.7 1.7 0 0 0 4.6 9a1.7 1.7 0 0 0-.34-1.87l-.05-.05 2.87-2.87.05.05A1.7 1.7 0 0 0 9 4.6a1.7 1.7 0 0 0 1-1.55V3h4v.05A1.7 1.7 0 0 0 15 4.6a1.7 1.7 0 0 0 1.87-.34l.05-.05 2.87 2.87-.05.05A1.7 1.7 0 0 0 19.4 9a1.7 1.7 0 0 0 1.55 1H21v4h-.05A1.7 1.7 0 0 0 19.4 15Z" />
      </svg>
    }
  />
</div>

          <div className="mt-3 flex w-full items-center gap-4 text-left">
  <button
    type="button"
    onClick={handleOpenProfileArea}
    className="h-[72px] w-[72px] shrink-0 active:scale-[0.99]"
  >
    <MeReaderAvatar avatarUrl={avatarUrl} avatarLetter={avatarLetter} displayName={displayName} frameUrl={profileFrameUrl} loggedIn={isLoggedIn} />
  </button>

  <div className="min-w-0 flex-1 pt-1.5">
    <button type="button" onClick={handleOpenProfileArea} className="block max-w-full text-left active:scale-[0.99]">
      <h1 className="line-clamp-1 text-[21px] font-extrabold tracking-tight text-[#111827] dark:text-white">
        {isLoggedIn ? (
          <>
            {checkingUser && !displayReader?.name ? tx('loadingAccount') : displayName}
            {isPremium ? (
              <span className="ml-2 inline-flex translate-y-[-1px] items-center justify-center text-[#f6b800]">
                <i className="fa-solid fa-crown text-[15px]" />
              </span>
            ) : null}
          </>
        ) : (
          tx('clickToLogin')
        )}
      </h1>
    </button>

    {!isLoggedIn ? (
  <p className="mt-1 line-clamp-1 text-[12px] text-[#8d94a1] dark:text-white/50">
    {tx('loginToSave')}
  </p>
) : checkingAuthorPage && !profileDisplay.summary && !canSwitchProfile ? (
  <div className="mt-2 h-3 w-24 rounded-full bg-[#eef0f4] dark:bg-white/10" />
) : canSwitchProfile ? (
  <button
    type="button"
    onClick={handleOpenProfileSwitcher}
    className="mt-1 flex items-center gap-1.5 text-[12px] font-normal text-[#8d94a1] dark:text-white/50 active:scale-[0.99]"
  >
    <span>{tx('mePage.switchProfile')}</span>
    <i className="fa-solid fa-chevron-down text-[9px]" />
  </button>
) : (
  <button
    type="button"
    onClick={handleOpenProfileArea}
    className="mt-1 inline-flex items-center gap-1 text-[12px] font-semibold text-[#8d94a1] dark:text-white/50 active:scale-[0.99]"
  >
    <span>{tx('viewProfile')}</span>
    <i className="fa-solid fa-chevron-right text-[9px]" />
  </button>
)}
  </div>
</div>

          <div className="mt-4 grid grid-cols-3 divide-x divide-[#f3f3f3] px-2 py-1 dark:divide-white/10">
            <BalanceItem value={formatDisplayNumber(walletBalance.diamonds)} label={tx('diamond')} to="/shop" state={{ activeTab: 'Purchase', from: '/me' }} />
            <BalanceItem value={formatDisplayNumber(walletBalance.gems)} label={tx('mePage.coin')} to="/tasks" />
            <BalanceItem value={formatDisplayNumber(walletBalance.vouchers)} label={tx('voucher')} />
          </div>

        </section>

        <section className="mt-2 overflow-hidden rounded-[14px] bg-white dark:bg-[#171923]">
          <div className="relative grid grid-cols-2">
  <span className="pointer-events-none absolute left-1/2 top-1/2 h-7 w-px -translate-x-1/2 -translate-y-1/2 bg-[#e5e7eb] dark:bg-white/10" />
  <QuickAction to="/wallet" icon="fa-solid fa-wallet" title={tx('wallet')} subtitle={tx('walletSub')} />
  <QuickAction to="/tasks" icon="far fa-calendar-check" title={tx('checkIn')} subtitle={tx('checkInSub')} />
</div>
        </section>

        <section className="mt-3 overflow-hidden rounded-[14px] bg-white dark:bg-[#171923]">
          <button
            type="button"
            onClick={handleAuthorDashboard}
            className="flex w-full items-center justify-between gap-4 px-4 py-4 text-left active:scale-[0.99]"
          >
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center text-[#111827] dark:text-white">
                <i className="fa-solid fa-pen-nib text-[14px]" />
              </div>
              <div className="min-w-0">
                <div className="line-clamp-1 text-[14px] font-normal text-[#111827] dark:text-white">{tx('authorDashboard.title')}</div>
                <div className="mt-0.5 line-clamp-1 text-[11.5px] text-[#8d94a1] dark:text-white/50">{tx('authorDashboardSub')}</div>
              </div>
            </div>
            <i className="fa-solid fa-chevron-right shrink-0 text-[11px] text-[#c6c9d1] dark:text-white/35" />
          </button>
        </section>

        <section className="mt-3 overflow-hidden rounded-[14px] bg-white dark:bg-[#171923]">
          <div>
            <Link
  to="/premium"
  className="relative flex h-[50px] w-full items-center justify-between overflow-hidden bg-[#303030] px-3.5 active:scale-[0.99]"
>
  <span className="pointer-events-none absolute inset-y-0 left-[38%] w-[34%] -skew-x-[28deg] bg-[#3d3d3d]" />

  <div className="relative z-10 flex items-center gap-2">
    <img
      src="/assets/Icons/Crown.svg"
      alt=""
      className="h-6 w-6 shrink-0 object-contain"
    />
    <span className="text-[16px] font-bold italic text-white">
      Premium
    </span>
  </div>

  <div className="relative z-10 flex items-center gap-2">
    <span className="whitespace-nowrap text-[10px] font-semibold text-[#f6d445]">
      {tx('mePage.premiumPerks')}
    </span>
    <span className="flex h-7 min-w-[48px] items-center justify-center rounded-[6px] bg-[#ffd600] px-2.5 text-[12px] font-bold text-[#202020]">
      {tx('mePage.go')}
    </span>
  </div>
</Link>

<MenuRow
  onClick={() => navigate('/shop', { state: { returnTo: '/me' } })}
  customIcon={<svg viewBox="0 0 24 24" className="h-[16px] w-[16px]" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="M3 4h2l2 11h10l2-8H6" /><circle cx="9" cy="19" r="1" /><circle cx="17" cy="19" r="1" /></svg>}
  title={tx('mePage.shadowMall')}
  divider
/>
<MenuRow
  onClick={() => {
    if (!isLoggedIn) {
      navigate('/login', { state: { returnTo: '/me' } })
      return
    }
    navigate('/me/earnings')
  }}
  customIcon={
    <svg
      viewBox="0 0 24 24"
      className="h-[16px] w-[16px]"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="9" />
      <path d="M12 6.5v11M15 8.5h-4.5a1.75 1.75 0 0 0 0 3.5h3a1.75 1.75 0 0 1 0 3.5H9" />
    </svg>
  }
  title={tx('meEarnings.title')}
  divider
/>

            <MenuRow
  to="/comments"
  icon="far fa-comment-dots"
  title={tx('myComments')}
  extra={
    hasAuthorPage && authorCommentUnreadCount > 0 ? (
      <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[#ef4444] px-1.5 text-[10px] font-extrabold leading-none text-white">
        {authorCommentUnreadCount > 99 ? '99+' : authorCommentUnreadCount}
      </span>
    ) : null
  }
  divider
/>
            <MenuRow
  to="/library?source=me"
  customIcon={
    <img
      src="/assets/Icons/Library.svg"
      alt=""
      className="h-[16px] w-[16px] object-contain"
    />
  }
  title={tx('mePage.library')}
  extra={libraryUnreadCount > 0 ? (
    <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[#ef4444] px-1.5 text-[10px] font-extrabold leading-none text-white">
      {libraryUnreadCount > 99 ? '99+' : formatDisplayNumber(libraryUnreadCount)}
    </span>
  ) : null}
  divider
/>
            <MenuRow
  to="/my-frame"
  icon="fa-regular fa-image"
  title={tx('mePage.myFrame')}
  divider
/>
            {appAllowed && (
  <MenuRow
    to="/app"
    customIcon={<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1"><path d="M4 4h6v6H4z M14 4h6v6h-6z M4 14h6v6H4z M14 14h6v6h-6z" /></svg>}
    title={tx('mePage.app')}
    divider
  />
)}
            {gameAllowed && (
  <MenuRow
    to="/game"
    icon="fa-solid fa-gamepad"
    title={tx('mePage.game')}
    divider
  />
)}
            <MenuRow to="/saved-posts" icon="far fa-bookmark" title={tx('mePage.savedPosts')} divider />
            <MenuRow to="/feedback" icon="far fa-pen-to-square" title={tx('feedback')} divider />
            <MenuRow to="/help" icon="far fa-circle-question" title={tx('helpCenter')} divider />
            <MenuRow
              to="/about"
              customIcon={
                <span className="flex h-[14px] w-[14px] items-center justify-center rounded-full border-[1.4px] border-current text-[9px] font-bold leading-none">
                  i
                </span>
              }
              title={tx('aboutUs')}

            />
          </div>
        </section>

        {isLoggedIn ? (
          <section className="mt-3 overflow-hidden rounded-[14px] bg-white dark:bg-[#171923]">
            <MenuRow
              onClick={handleLogout}
              icon="fa-solid fa-right-from-bracket"
              title={tx('logout')}
              danger
            />
          </section>
                ) : null}

        <ShadowInstallCard />
      </main>

      <button
        type="button"
        onClick={handleAuthorDashboard}
        aria-label={tx('mePage.authorDashboardShortcut')}
        className="fixed bottom-[92px] right-5 z-[70] flex h-12 w-12 items-center justify-center rounded-full bg-[#f6b800] text-[17px] text-[#111827] active:scale-95 dark:text-[#111827]"
      >
        <i className="fa-solid fa-pen-nib" />
      </button>
    </div>
  )
}
