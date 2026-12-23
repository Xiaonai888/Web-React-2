import { getStoryBadge } from '../utils/storyBadge'
import { getStoryLanguageId } from '../utils/storyLanguage'
import useStoryLanguageId from '../hooks/useStoryLanguageId'
import { recordAuthorPostClick } from '../services/authorPostInsightsApi'
import { getSmartAdVersion, watchSmartAdVersion } from '../services/smartAdClient'
import {
  getCachedSmartAdReadingProgress,
  smartAdCachedStoryPriority,
} from '../services/smartAdReadingProgressGuard'
import { openDiscoverSmartAd, trackDiscoverSmartAdImpression, requestDiscoverSmartAdBatch } from '../services/smartAdDiscoverAdapter'
import {
  getHomeCacheKey,
  loadHomeCache,
  saveHomeCache,
} from '../utils/homeDataCache'
import { Fragment, useEffect, useMemo, useRef, useState } from 'react'
import { Send, Search } from 'lucide-react'
import { useUnreadSenderCount } from '../services/chatUnreadSenderCount'
import {
  Link,
  useLocation,
  useNavigate,
} from 'react-router-dom'
import DiscoverStorySection from '../components/discover/DiscoverStorySection'
import DiscoverSpecialPromotionSection from '../components/discover/DiscoverSpecialPromotionSection'
import CommentsModal from '../components/story-detail/CommentsModal'
import DiscoverTrendingStoriesSection from '../components/discover/DiscoverTrendingStoriesSection'
import DiscoverAuthorsYouMayLikeSection from '../components/discover/DiscoverAuthorsYouMayLikeSection'
import DiscoverReadersYouMayLikeSection from '../components/discover/DiscoverReadersYouMayLikeSection'
import DiscoverReelsSection from '../components/discover/DiscoverReelsSection'
import DiscoverNewUpdatedStoriesSection from '../components/discover/DiscoverNewUpdatedStoriesSection'
import DiscoverYouMightLikeSection from '../components/discover/DiscoverYouMightLikeSection'
import DiscoverCompletedStoriesSection from '../components/discover/DiscoverCompletedStoriesSection'
import AuthorPostOptionsSheet, {
  filterAuthorPostsByLocalPreferences,
} from '../components/discover/AuthorPostOptionsSheet'
import ShadowMallAdOptionsSheet, {
  hideShadowMallAdLocally,
  isShadowMallAdHidden,
} from '../components/discover/ShadowMallAdOptionsSheet'
import ReaderPostComposer from '../components/reader-posts/ReaderPostComposer'
import ReaderPostCard from '../components/reader-posts/ReaderPostCard'
import ShadowMallPromotionSocial from '../components/discover/ShadowMallPromotionSocial'
import DiscoverInsightsTracker from '../components/discover/DiscoverInsightsTracker'
import AuthorPostEchoAction from '../components/author-posts/AuthorPostEchoAction'
import ReactionAction from '../components/social/reactions/ReactionAction'
import ReactionSummary from '../components/social/reactions/ReactionSummary'
import AuthorDiscoverPostText from '../components/author-posts/AuthorDiscoverPostText'
import HiddenWordsSpoilerText from '../components/common/HiddenWordsSpoilerText'
import {
  getReaderHiddenWords,
  subscribeReaderHiddenWords,
} from '../services/readerHiddenWordsApi'
import {
  ProfessionalSinglePostImage,
  CollapsiblePostText,
} from '../components/common/ProfessionalPostContent'
import { getDisplayLanguageId, getDisplayText, useDisplayTranslation } from '../utils/displayLanguage'
import { registerTranslationNamespace } from '../i18n/registerTranslations'
import DiscoverAuthorStorePromotionSection from '../components/discover/DiscoverSmartPdfPromotionSection'
import { traceRequestOrigin } from '../utils/requestOriginDiagnostics'

function discoverFetch(input, init, trigger = 'unknown') {
  return traceRequestOrigin(
    { source_file: 'src/pages/DiscoverPage.jsx', trigger },
    input,
    init
  )
}

registerTranslationNamespace('discoverPage', {
  en: { justNow: 'Just now', minutesAgo: '{{count}}m', hoursAgo: '{{count}}h', daysAgo: '{{count}}d', author: 'Author', authorPost: '{{author}} post', music: 'Music', search: 'Search', chat: 'Chat', openAuthor: 'Open {{name}}', failedAuthorPosts: 'Failed to load author posts', failedReaderPosts: 'Failed to load reader posts', loginFirst: 'Please login first', failedReaction: 'Failed to update reaction', failedFollow: 'Failed to follow author', following: 'Following...', follow: 'Follow', more: 'More', comments: '{{count}} comments', echoes: '{{count}} echoes', like: 'Like', comment: 'Comment', noPosts: 'No posts yet', noPostsText: 'Follow authors to see their latest posts here.', findAuthors: 'Find authors', couldNotLoad: 'Could not load posts', connectionRetry: 'Check your connection and try again.', retry: 'Retry', failedPromotions: 'Failed to load Shadow Mall promotions', failedSaleStatus: 'Failed to load story sale statuses', failedSocialStatus: 'Failed to load promotion social statuses', failedPurchaseStatus: 'Failed to check purchase status', failedPurchase: 'Failed to purchase story', alreadyOwned: 'You already own this story.', purchaseSuccess: 'Story purchased successfully.', ad: 'Ad', sponsoredOptions: 'More sponsored options', hidePromotion: 'Hide sponsored promotion', promotionAlt: 'Shadow Mall promotion', moreCaption: 'more', off: 'OFF', checking: 'Checking...', readStory: 'Read Story', topUp: 'Top up', buyNow: 'Buy now', shopNow: 'Shop now', confirmStoryPurchase: 'Confirm story purchase', closePurchase: 'Close purchase confirmation', confirmPurchase: 'Confirm purchase', thisStory: 'this story', purchasePrefix: 'Purchase', purchaseSuffix: 'and permanently unlock all current and future episodes.', price: 'Price', balance: 'Your balance', cancel: 'Cancel', purchasing: 'Purchasing...', confirm: 'Confirm', loading: 'Loading', loadMorePosts: 'Load more posts', authorPostComments: 'Author post comments' },
  km: { justNow: 'ទើបតែឥឡូវនេះ', minutesAgo: '{{count}}នាទី', hoursAgo: '{{count}}ម៉ោង', daysAgo: '{{count}}ថ្ងៃ', author: 'អ្នកនិពន្ធ', authorPost: 'Post របស់ {{author}}', music: 'តន្ត្រី', search: 'ស្វែងរក', chat: 'Chat', openAuthor: 'បើក {{name}}', failedAuthorPosts: 'មិនអាចផ្ទុក Post អ្នកនិពន្ធបានទេ', failedReaderPosts: 'មិនអាចផ្ទុក Post អ្នកអានបានទេ', loginFirst: 'សូម Login ជាមុន', failedReaction: 'មិនអាច Update Reaction បានទេ', failedFollow: 'មិនអាច Follow អ្នកនិពន្ធបានទេ', following: 'កំពុង Follow...', follow: 'Follow', more: 'បន្ថែម', comments: '{{count}} មតិ', echoes: '{{count}} Echo', like: 'ចូលចិត្ត', comment: 'មតិ', noPosts: 'មិនទាន់មាន Post', noPostsText: 'Follow អ្នកនិពន្ធដើម្បីមើល Post ថ្មីៗនៅទីនេះ។', findAuthors: 'រកអ្នកនិពន្ធ', couldNotLoad: 'មិនអាចផ្ទុក Post បានទេ', connectionRetry: 'ពិនិត្យអ៊ីនធឺណិត ហើយសាកម្តងទៀត។', retry: 'សាកម្តងទៀត', failedPromotions: 'មិនអាចផ្ទុក Promotion របស់ Shadow Mall បានទេ', failedSaleStatus: 'មិនអាចពិនិត្យស្ថានភាពលក់រឿងបានទេ', failedSocialStatus: 'មិនអាចផ្ទុកស្ថានភាព Promotion បានទេ', failedPurchaseStatus: 'មិនអាចពិនិត្យស្ថានភាពការទិញបានទេ', failedPurchase: 'មិនអាចទិញរឿងបានទេ', alreadyOwned: 'អ្នកមានរឿងនេះរួចហើយ។', purchaseSuccess: 'បានទិញរឿងដោយជោគជ័យ។', ad: 'ពាណិជ្ជកម្ម', sponsoredOptions: 'ជម្រើសពាណិជ្ជកម្មបន្ថែម', hidePromotion: 'លាក់ Promotion នេះ', promotionAlt: 'Promotion របស់ Shadow Mall', moreCaption: 'បន្ថែម', off: 'បញ្ចុះ', checking: 'កំពុងពិនិត្យ...', readStory: 'អានរឿង', topUp: 'បញ្ចូល Diamond', buyNow: 'ទិញឥឡូវនេះ', shopNow: 'ទៅហាង', confirmStoryPurchase: 'បញ្ជាក់ការទិញរឿង', closePurchase: 'បិទការបញ្ជាក់ទិញ', confirmPurchase: 'បញ្ជាក់ការទិញ', thisStory: 'រឿងនេះ', purchasePrefix: 'ទិញ', purchaseSuffix: 'និងដោះសោជាអចិន្ត្រៃយ៍គ្រប់ភាគបច្ចុប្បន្ន និងភាគថ្មីនាពេលអនាគត។', price: 'តម្លៃ', balance: 'Diamond របស់អ្នក', cancel: 'បោះបង់', purchasing: 'កំពុងទិញ...', confirm: 'បញ្ជាក់', loading: 'កំពុងផ្ទុក', loadMorePosts: 'ផ្ទុក Post បន្ថែម', authorPostComments: 'មតិលើ Post អ្នកនិពន្ធ' },
  zh: { justNow: '刚刚', minutesAgo: '{{count}}分钟前', hoursAgo: '{{count}}小时前', daysAgo: '{{count}}天前', author: '作者', authorPost: '{{author}} 的帖子', music: '音乐', search: '搜索', chat: '聊天', openAuthor: '打开 {{name}}', failedAuthorPosts: '无法加载作者帖子', failedReaderPosts: '无法加载读者帖子', loginFirst: '请先登录', failedReaction: '无法更新反应', failedFollow: '无法关注作者', following: '关注中...', follow: '关注', more: '更多', comments: '{{count}} 条评论', echoes: '{{count}} 次 Echo', like: '赞', comment: '评论', noPosts: '暂无帖子', noPostsText: '关注作者后可在这里看到他们的最新帖子。', findAuthors: '发现作者', couldNotLoad: '无法加载帖子', connectionRetry: '请检查网络后重试。', retry: '重试', failedPromotions: '无法加载 Shadow Mall 推广', failedSaleStatus: '无法加载故事销售状态', failedSocialStatus: '无法加载推广互动状态', failedPurchaseStatus: '无法检查购买状态', failedPurchase: '无法购买故事', alreadyOwned: '你已经拥有这个故事。', purchaseSuccess: '故事购买成功。', ad: '广告', sponsoredOptions: '更多推广选项', hidePromotion: '隐藏推广', promotionAlt: 'Shadow Mall 推广', moreCaption: '更多', off: '优惠', checking: '检查中...', readStory: '阅读故事', topUp: '充值', buyNow: '立即购买', shopNow: '去购买', confirmStoryPurchase: '确认购买故事', closePurchase: '关闭购买确认', confirmPurchase: '确认购买', thisStory: '这个故事', purchasePrefix: '购买', purchaseSuffix: '并永久解锁当前和未来的所有章节。', price: '价格', balance: '你的余额', cancel: '取消', purchasing: '购买中...', confirm: '确认', loading: '加载中', loadMorePosts: '加载更多帖子', authorPostComments: '作者帖子评论' },
  ja: { justNow: 'たった今', minutesAgo: '{{count}}分前', hoursAgo: '{{count}}時間前', daysAgo: '{{count}}日前', author: '作者', authorPost: '{{author}} の投稿', music: '音楽', search: '検索', chat: 'チャット', openAuthor: '{{name}} を開く', failedAuthorPosts: '作者の投稿を読み込めませんでした', failedReaderPosts: '読者の投稿を読み込めませんでした', loginFirst: '先にログインしてください', failedReaction: 'リアクションを更新できませんでした', failedFollow: '作者をフォローできませんでした', following: 'フォロー中...', follow: 'フォロー', more: 'その他', comments: 'コメント {{count}}件', echoes: 'Echo {{count}}件', like: 'いいね', comment: 'コメント', noPosts: '投稿はまだありません', noPostsText: '作者をフォローすると最新投稿がここに表示されます。', findAuthors: '作者を探す', couldNotLoad: '投稿を読み込めませんでした', connectionRetry: '接続を確認してもう一度お試しください。', retry: '再試行', failedPromotions: 'Shadow Mall のプロモーションを読み込めませんでした', failedSaleStatus: 'ストーリー販売状態を読み込めませんでした', failedSocialStatus: 'プロモーションの状態を読み込めませんでした', failedPurchaseStatus: '購入状態を確認できませんでした', failedPurchase: 'ストーリーを購入できませんでした', alreadyOwned: 'このストーリーはすでに所有しています。', purchaseSuccess: 'ストーリーを購入しました。', ad: '広告', sponsoredOptions: 'スポンサーオプション', hidePromotion: 'プロモーションを非表示', promotionAlt: 'Shadow Mall プロモーション', moreCaption: 'もっと見る', off: 'OFF', checking: '確認中...', readStory: 'ストーリーを読む', topUp: 'チャージ', buyNow: '今すぐ購入', shopNow: 'ショップへ', confirmStoryPurchase: 'ストーリー購入を確認', closePurchase: '購入確認を閉じる', confirmPurchase: '購入を確認', thisStory: 'このストーリー', purchasePrefix: '購入:', purchaseSuffix: '現在および今後のすべてのエピソードを永久にアンロックします。', price: '価格', balance: '残高', cancel: 'キャンセル', purchasing: '購入中...', confirm: '確認', loading: '読み込み中', loadMorePosts: 'さらに投稿を読み込む', authorPostComments: '作者投稿のコメント' },
  ko: { justNow: '방금', minutesAgo: '{{count}}분 전', hoursAgo: '{{count}}시간 전', daysAgo: '{{count}}일 전', author: '작가', authorPost: '{{author}}의 게시물', music: '음악', search: '검색', chat: '채팅', openAuthor: '{{name}} 열기', failedAuthorPosts: '작가 게시물을 불러오지 못했습니다', failedReaderPosts: '독자 게시물을 불러오지 못했습니다', loginFirst: '먼저 로그인해 주세요', failedReaction: '리액션을 업데이트하지 못했습니다', failedFollow: '작가를 팔로우하지 못했습니다', following: '팔로우 중...', follow: '팔로우', more: '더 보기', comments: '댓글 {{count}}개', echoes: 'Echo {{count}}개', like: '좋아요', comment: '댓글', noPosts: '아직 게시물이 없습니다', noPostsText: '작가를 팔로우하면 최신 게시물이 여기에 표시됩니다.', findAuthors: '작가 찾기', couldNotLoad: '게시물을 불러오지 못했습니다', connectionRetry: '연결 상태를 확인하고 다시 시도해 주세요.', retry: '다시 시도', failedPromotions: 'Shadow Mall 프로모션을 불러오지 못했습니다', failedSaleStatus: '스토리 판매 상태를 불러오지 못했습니다', failedSocialStatus: '프로모션 상태를 불러오지 못했습니다', failedPurchaseStatus: '구매 상태를 확인하지 못했습니다', failedPurchase: '스토리를 구매하지 못했습니다', alreadyOwned: '이미 이 스토리를 보유하고 있습니다.', purchaseSuccess: '스토리를 구매했습니다.', ad: '광고', sponsoredOptions: '광고 옵션 더 보기', hidePromotion: '프로모션 숨기기', promotionAlt: 'Shadow Mall 프로모션', moreCaption: '더 보기', off: '할인', checking: '확인 중...', readStory: '스토리 읽기', topUp: '충전', buyNow: '지금 구매', shopNow: '쇼핑하기', confirmStoryPurchase: '스토리 구매 확인', closePurchase: '구매 확인 닫기', confirmPurchase: '구매 확인', thisStory: '이 스토리', purchasePrefix: '구매:', purchaseSuffix: '현재 및 앞으로 공개될 모든 에피소드를 영구적으로 잠금 해제합니다.', price: '가격', balance: '내 잔액', cancel: '취소', purchasing: '구매 중...', confirm: '확인', loading: '불러오는 중', loadMorePosts: '게시물 더 불러오기', authorPostComments: '작가 게시물 댓글' },
})

const DISPLAY_LOCALES = { en: 'en-US', km: 'km-KH', zh: 'zh-CN', ja: 'ja-JP', ko: 'ko-KR' }

function discoverText(key, options) {
  return getDisplayText(`discoverPage.${key}`, options)
}
const API_BASE_URL =
  import.meta.env.VITE_API_URL ||
  'https://shadow-backend-kucw.onrender.com'
const DISCOVER_MAIN_FEED_CACHE_MAX_AGE_MS =
  5 * 60 * 1000
const DISCOVER_SHADOW_MALL_CACHE_MAX_AGE_MS =
  365 * 24 * 60 * 60 * 1000
const DISCOVER_SHADOW_MALL_FALLBACK_MAX_AGE_MS =
  15 * 60 * 1000
const DISCOVER_SHADOW_MALL_REVISION_INTERVAL_MS =
  30 * 1000
const DISCOVER_SHADOW_MALL_SALE_STATUS_CACHE_MAX_AGE_MS =
  60 * 1000
const DISCOVER_SHADOW_MALL_SOCIAL_STATUS_CACHE_MAX_AGE_MS =
  2 * 60 * 1000
const DISCOVER_CACHE_WRITE_DELAY_MS = 120
const DISCOVER_AUTHOR_FEED_INITIAL_LIMIT = 30
const SHADOW_MALL_AD_PAGE_SIZE = 20
const SHADOW_MALL_AD_ROTATION_HISTORY_LIMIT = 5000

const discoverFeedInflightRequests =
  new Map()
const discoverBoostSessionCache = new Map()
const DISCOVER_BOOST_RECEIPT_CACHE_MS = 75 * 1000
const DISCOVER_BOOST_EMPTY_RECHECK_MS = 5 * 60 * 1000
const DISCOVER_VERSION_CHECK_INTERVAL_MS = 60 * 1000
let discoverFeedVersion = null
let discoverFeedVersionCheckedAt = 0
let discoverFeedVersionRequest = null
let discoverFeedVersionEntryKey = null

async function fetchDiscoverFeedVersion(entryKey = '') {
  if (discoverFeedVersionRequest) return discoverFeedVersionRequest

  const sameEntry =
    entryKey && entryKey === discoverFeedVersionEntryKey
  if (
    sameEntry &&
    Date.now() - discoverFeedVersionCheckedAt < DISCOVER_VERSION_CHECK_INTERVAL_MS
  ) {
    return discoverFeedVersion
  }

  const request = runDiscoverFeedRequest(
    'discover-content-version',
    async () => {
      const response = await discoverFetch(
        `${API_BASE_URL}/api/public/content-versions?keys=discover`,
        { cache: 'default' },
        'unknown'
      )
      if (!response.ok) throw new Error('Version request failed')
      const data = await response.json()
      if (data?.ok === false) throw new Error('Version request failed')
      const version = Number(data?.versions?.discover?.version)
      if (!Number.isSafeInteger(version) || version < 1) return null
      return version
    }
  ).catch(() => null)

  discoverFeedVersionRequest = request

  try {
    const version = await request
    discoverFeedVersion = version
    discoverFeedVersionCheckedAt = Date.now()
    discoverFeedVersionEntryKey = entryKey
    return version
  } finally {
    if (discoverFeedVersionRequest === request) {
      discoverFeedVersionRequest = null
    }
  }
}

function getDiscoverFeedScope(token) {
  if (!token) return 'anon'

  let hash = 2166136261

  for (
    let index = 0;
    index < token.length;
    index += 1
  ) {
    hash ^= token.charCodeAt(index)
    hash = Math.imul(hash, 16777619)
  }

  return `reader-${(hash >>> 0).toString(36)}`
}


// Preserve the EXACT same feed while returning from an Auto Story Ad.
// This cache lives only in the current tab's JS memory (no Supabase writes).
// The Router location key prevents restoring an older unrelated Discover visit.
const discoverVisitSnapshots = new Map()
const DISCOVER_VISIT_SNAPSHOT_TTL_MS = 60 * 60 * 1000
const DISCOVER_VISIT_SNAPSHOT_LIMIT = 3

function discoverVisitSnapshotKey(token, locationKey) {
  return `${getShadowMallAdRotationStorageKey(token)}:${String(locationKey || '')}`
}

function readReturningDiscoverSnapshot(token, locationKey) {
  if (!locationKey) return null
  try {
    if (sessionStorage.getItem('shadow_discover_auto_ad_return_y') === null) return null
  } catch { return null }
  const key = discoverVisitSnapshotKey(token, locationKey)
  const snapshot = discoverVisitSnapshots.get(key)
  if (!snapshot) return null
  if (Date.now() - snapshot.savedAt > DISCOVER_VISIT_SNAPSHOT_TTL_MS) {
    discoverVisitSnapshots.delete(key)
    return null
  }
  return snapshot
}

function rememberDiscoverVisitSnapshot(token, locationKey, snapshot) {
  if (!locationKey) return
  const key = discoverVisitSnapshotKey(token, locationKey)
  discoverVisitSnapshots.delete(key)
  discoverVisitSnapshots.set(key, { ...snapshot, savedAt: Date.now() })
  for (const [storedKey, entry] of discoverVisitSnapshots) {
    if (Date.now() - entry.savedAt > DISCOVER_VISIT_SNAPSHOT_TTL_MS) {
      discoverVisitSnapshots.delete(storedKey)
    }
  }
  while (discoverVisitSnapshots.size > DISCOVER_VISIT_SNAPSHOT_LIMIT) {
    discoverVisitSnapshots.delete(discoverVisitSnapshots.keys().next().value)
  }
}

function getDiscoverBoostSession(token) {
  if (!token) return null
  const key = getDiscoverFeedScope(token)
  const cached = discoverBoostSessionCache.get(key)
  if (!cached) return null

  const ttl = cached.posts.length || cached.books.length
    ? DISCOVER_BOOST_RECEIPT_CACHE_MS
    : DISCOVER_BOOST_EMPTY_RECHECK_MS
  if (Date.now() - cached.savedAt >= ttl) {
    discoverBoostSessionCache.delete(key)
    return null
  }

  return cached
}

function saveDiscoverBoostSession(token, posts, books) {
  if (!token) return
  const key = getDiscoverFeedScope(token)
  if (!discoverBoostSessionCache.has(key) && discoverBoostSessionCache.size >= 8) {
    discoverBoostSessionCache.delete(discoverBoostSessionCache.keys().next().value)
  }
  discoverBoostSessionCache.set(key, {
    posts: Array.isArray(posts) ? posts : [],
    books: Array.isArray(books) ? books : [],
    savedAt: Date.now(),
  })
}

function getDiscoverFeedCacheKey(
  token,
  section,
  limit
) {
  return getHomeCacheKey({
    section,
    scope: getDiscoverFeedScope(token),
    params: {
      limit,
      schema: 1,
    },
  })
}

function getShadowMallAdRotationId(promotion) {
  const id = String(promotion?.id ?? '').trim()
  if (!id) return ''
  return `${id}:${Math.max(1, Number(promotion?.visibility_version) || 1)}`
}

function getShadowMallAdRotationStorageKey(token) {
  let identity = token
  if (token) {
    try {
      const payload = token.split('.')[1]
      const decoded = JSON.parse(atob(payload.replace(/-/g, '+').replace(/_/g, '/')))
      identity = String(decoded.sub || decoded.user_id || decoded.id || token)
    } catch {
      identity = token
    }
  }
  return `shadow_discover_ad_rotation_v1:${getDiscoverFeedScope(identity)}`
}

function readShadowMallAdRotationHistory(token) {
  try {
    const stored = JSON.parse(
      localStorage.getItem(getShadowMallAdRotationStorageKey(token)) || '[]'
    )
    return Array.isArray(stored)
      ? stored.filter((id) => typeof id === 'string').slice(-SHADOW_MALL_AD_ROTATION_HISTORY_LIMIT)
      : []
  } catch {
    return []
  }
}

function markShadowMallAdViewed(token, promotion) {
  const id = getShadowMallAdRotationId(promotion)
  if (!id) return

  try {
    const history = readShadowMallAdRotationHistory(token)
    const next = [...history.filter((previous) => previous !== id), id]
      .slice(-SHADOW_MALL_AD_ROTATION_HISTORY_LIMIT)
    localStorage.setItem(
      getShadowMallAdRotationStorageKey(token),
      JSON.stringify(next)
    )
  } catch {
    return
  }
}

function rotateShadowMallAds(promotions, history) {
  const viewedOrder = new Map(history.map((id, index) => [id, index]))
  return promotions
    .map((promotion, index) => ({ promotion, index }))
    .sort((left, right) => {
      const leftViewed = viewedOrder.get(getShadowMallAdRotationId(left.promotion))
      const rightViewed = viewedOrder.get(getShadowMallAdRotationId(right.promotion))
      if (leftViewed === undefined && rightViewed !== undefined) return -1
      if (leftViewed !== undefined && rightViewed === undefined) return 1
      if (leftViewed !== undefined && rightViewed !== undefined) {
        return leftViewed - rightViewed
      }
      const pinDifference = Number(Boolean(right.promotion.is_pinned)) - Number(Boolean(left.promotion.is_pinned))
      return pinDifference || left.index - right.index
    })
    .map(({ promotion }) => promotion)
}

function getShadowMallPromotionsCacheKey() {
  return getHomeCacheKey({
    section: 'discover-promotions',
    scope: 'public',
    params: {
      limit: SHADOW_MALL_AD_PAGE_SIZE,
      schema: 4,
    },
  })
}

function getShadowMallPrivateStatusCacheKey(
  token,
  promotions,
  section
) {
  if (!token) return ''

  const promotionSignature = [
    ...new Set(
      (promotions || [])
        .map((promotion) => {
          const id = String(
            promotion?.id || ''
          ).trim()

          if (!id) return ''

          return `${id}:${Number(
            promotion?.visibility_version || 1
          )}`
        })
        .filter(Boolean)
    ),
  ]
    .sort()
    .join(',')

  if (!promotionSignature) return ''

  return getHomeCacheKey({
    section,
    scope: getDiscoverFeedScope(token),
    params: {
      promotions: promotionSignature,
      schema: 1,
    },
  })
}

function createDiscoverCacheSignature(value) {
  try {
    return JSON.stringify(value)
  } catch {
    return ''
  }
}

async function runDiscoverFeedRequest(
  key,
  request
) {
  if (
    discoverFeedInflightRequests.has(key)
  ) {
    return discoverFeedInflightRequests.get(
      key
    )
  }

  const promise = Promise.resolve().then(
    request
  )

  discoverFeedInflightRequests.set(
    key,
    promise
  )

  try {
    return await promise
  } finally {
    if (
      discoverFeedInflightRequests.get(
        key
      ) === promise
    ) {
      discoverFeedInflightRequests.delete(
        key
      )
    }
  }
}


function getAuthToken() {
  return (
    localStorage.getItem('shadow_reader_token') ||
    sessionStorage.getItem('shadow_reader_token') ||
    ''
  )
}

const POST_TOKEN_PATTERN = /(https?:\/\/[^\s]+|#[\p{L}\p{N}\p{M}_]+)/giu
const POST_URL_ONLY_PATTERN = /^https?:\/\/[^\s]+$/i
const POST_HASHTAG_ONLY_PATTERN = /^#[\p{L}\p{N}\p{M}_]+$/u
function renderPostTextWithLinks(text, postId, hiddenWords = []) {
  return String(text || '').split(POST_TOKEN_PATTERN).map((part, index) => {
    if (POST_URL_ONLY_PATTERN.test(part)) return <a key={`${part}-${index}`} href={part} target="_blank" rel="noopener noreferrer" onClick={(event) => { event.stopPropagation(); void recordAuthorPostClick(postId, part) }} className="break-all text-[#1877f2]">{part}</a>
    if (POST_HASHTAG_ONLY_PATTERN.test(part)) return <a key={`${part}-${index}`} href={`/discover/search?q=${encodeURIComponent(part)}&type=posts`} onClick={(e) => e.stopPropagation()} className="text-[#1877f2]">{part}</a>
        if (!hiddenWords.length) return part
    return (
      <HiddenWordsSpoilerText
        key={`text-${index}`}
        text={part}
        words={hiddenWords}
        sourceType="author_post"
      />
    )
  })
}

function formatPostTime(value) {
  const timestamp = new Date(value || 0).getTime()
  if (!timestamp) return discoverText('justNow')

  const difference = Math.max(0, Date.now() - timestamp)
  const minutes = Math.floor(difference / 60000)
  const hours = Math.floor(minutes / 60)
  const days = Math.floor(hours / 24)

  if (minutes < 1) return discoverText('justNow')
  if (minutes < 60) return discoverText('minutesAgo', { count: minutes })
  if (hours < 24) return discoverText('hoursAgo', { count: hours })
  if (days < 7) return discoverText('daysAgo', { count: days })

  const locale = DISPLAY_LOCALES[getDisplayLanguageId()] || DISPLAY_LOCALES.en
  return new Intl.DateTimeFormat(locale, { month: 'short', day: 'numeric' }).format(new Date(timestamp))
}

function mergeUniquePosts(current, incoming) {
  const seen = new Set()
  const merged = []

  for (const post of [...current, ...incoming]) {
    if (!post?.id || seen.has(post.id)) continue

    seen.add(post.id)
    merged.push(post)
  }

  return merged
}

async function fetchFollowedPosts(token, cursor = '', trigger = 'unknown') {
  const params = new URLSearchParams({ limit: String(DISCOVER_AUTHOR_FEED_INITIAL_LIMIT) })
  if (typeof IntersectionObserver !== 'undefined') {
    params.set('boost_book_tracking', '1')
  }

  if (cursor) {
    params.set('cursor', cursor)
  }

  const response = await discoverFetch(
    `${API_BASE_URL}/api/authors/discover/posts/feed?${params.toString()}`,
    {
      headers: {
        Authorization: `Bearer ${token}`,
      },
      cache: 'no-store',
    },
    trigger
  )

  const data = await response.json().catch(() => ({}))

  if (!response.ok || data.ok === false) {
    throw new Error(
      data.message || discoverText('failedAuthorPosts')
    )
  }

  return data
}

async function fetchReaderPosts(token, trigger = 'unknown') {
  if (!token) {
    return {
      posts: [],
    }
  }

  const response = await discoverFetch(
    `${API_BASE_URL}/api/reader-posts/feed?limit=20`,
    {
      headers: {
        Authorization: `Bearer ${token}`,
      },
      cache: 'no-store',
    },
    trigger
  )

  const data = await response
    .json()
    .catch(() => ({}))

  if (!response.ok || data.ok === false) {
    throw new Error(
      data.message ||
        discoverText('failedReaderPosts')
    )
  }

  return data
}

function getDiscoverRecommendationScore(
  entry,
  snapshotTime
) {
  const post = entry?.post || {}

  const postTime = new Date(
    entry?.kind === 'reader_post'
      ? post.publish_at ||
          post.updated_at ||
          post.created_at ||
          0
      : post.created_at ||
          post.updated_at ||
          0
  ).getTime()

  const ageMs =
    Number.isFinite(postTime)
      ? Math.max(
          0,
          snapshotTime - postTime
        )
      : 30 *
        24 *
        60 *
        60 *
        1000

  const ageDays =
    ageMs /
    (24 * 60 * 60 * 1000)

  const likes = Math.max(
    0,
    Number(post.like_count || 0)
  )

  const comments = Math.max(
    0,
    Number(post.comment_count || 0)
  )

  const echoes = Math.max(
    0,
    Number(post.echo_count || 0)
  )

  const engagement =
    likes +
    comments * 2 +
    echoes * 3

  const engagementScore =
    Math.log1p(engagement) * 12

  const recencyScore =
    Math.max(
      0,
      18 - ageDays * 0.6
    )

  const isFollowing =
    entry?.kind === 'author_post'
      ? Boolean(
          post.is_following ??
            post.author_page
              ?.is_following
        )
      : Boolean(
          post.user?.is_following
        )

  const discoveryBoost =
    isFollowing ? 0 : 2

  const ownerBoost =
    post.is_owner ? -12 : 0

  return (
  engagementScore +
  recencyScore +
  discoveryBoost +
  ownerBoost
)
}

function buildDiscoverTimeline(
  authorPosts,
  readerPosts
) {
  const snapshotTime = Date.now()
  const newestPostId = [
    ...(Array.isArray(authorPosts)
      ? authorPosts
      : []),
    ...(Array.isArray(readerPosts)
      ? readerPosts
      : []),
  ]
    .filter((post) => post && !post.is_owner)
    .sort(
      (left, right) =>
        new Date(
          right.publish_at ||
            right.updated_at ||
            right.created_at ||
            0
        ).getTime() -
        new Date(
          left.publish_at ||
            left.updated_at ||
            left.created_at ||
            0
        ).getTime()
    )[0]?.id

  const items = [
    ...(Array.isArray(authorPosts)
      ? authorPosts.map((post) => ({
          kind: 'author_post',
          post,
        }))
      : []),
    ...(Array.isArray(readerPosts)
      ? readerPosts.map((post) => ({
          kind: 'reader_post',
          post,
        }))
      : []),
  ].sort((left, right) => {
  const leftPriority = Number(left.post?.feed_priority || 0)
  const rightPriority = Number(right.post?.feed_priority || 0)

  if (leftPriority !== rightPriority) {
    return rightPriority - leftPriority
  }

  if (leftPriority > 0 && rightPriority > 0) {
    const rightTime = new Date(right.post?.created_at || 0).getTime()
    const leftTime = new Date(left.post?.created_at || 0).getTime()
    if (rightTime !== leftTime) return rightTime - leftTime
  }

  if (left.post?.id === newestPostId) return -1
if (right.post?.id === newestPostId) return 1
    const leftScore =
      getDiscoverRecommendationScore(
        left,
        snapshotTime
      )

    const rightScore =
      getDiscoverRecommendationScore(
        right,
        snapshotTime
      )

    const scoreDifference =
      rightScore - leftScore

    if (
      Math.abs(scoreDifference) >
      0.000001
    ) {
      return scoreDifference
    }

    const rightTime = new Date(
      right.kind === 'reader_post'
        ? right.post?.publish_at ||
            right.post?.updated_at ||
            right.post?.created_at ||
            0
        : right.post?.created_at ||
            right.post?.updated_at ||
            0
    ).getTime()

    const leftTime = new Date(
      left.kind === 'reader_post'
        ? left.post?.publish_at ||
            left.post?.updated_at ||
            left.post?.created_at ||
            0
        : left.post?.created_at ||
            left.post?.updated_at ||
            0
    ).getTime()

    if (rightTime !== leftTime) {
      return rightTime - leftTime
    }

    return String(
      right.post?.id || ''
    ).localeCompare(
      String(left.post?.id || '')
    )
  })

  let authorIndex = -1

  return items.map((item, index) => {
    if (item.kind === 'author_post') {
      authorIndex += 1

      return {
        ...item,
        timelineIndex: index,
        authorIndex,
      }
    }

    return {
      ...item,
      timelineIndex: index,
      authorIndex: null,
    }
  })
}

function getDiscoverRotationPostTime(entry) {
  const post = entry?.post || {}
  const timestamp = entry?.kind === 'reader_post'
    ? post.publish_at || post.created_at
    : post.created_at || post.published_at

  const time = new Date(timestamp || 0).getTime()
  return Number.isFinite(time) ? time : 0
}

function getDiscoverRotationAuthorKey(entry) {
  const post = entry?.post || {}
  const actorId =
    post.user_id ||
    post.author_page?.user_id ||
    post.author_page_id ||
    post.id

  return String(actorId || '')
}

function rotateDiscoverTimeline(timeline, rotationIndex) {
  if (!Array.isArray(timeline) || timeline.length < 2) {
    return timeline
  }

  const featured = timeline.filter(
    (entry) =>
      Number(entry.post?.feed_priority || 0) > 0 &&
      !entry.post?.is_owner
  )
  const ordinary = timeline.filter(
    (entry) =>
      Number(entry.post?.feed_priority || 0) <= 0 ||
      entry.post?.is_owner
  )
  const recentCutoff = Date.now() - 72 * 60 * 60 * 1000
  const recent = ordinary
    .filter(
      (entry) =>
        !entry.post?.is_owner &&
        getDiscoverRotationPostTime(entry) >= recentCutoff
    )
    .sort(
      (first, second) =>
        getDiscoverRotationPostTime(second) -
        getDiscoverRotationPostTime(first)
    )
  const older = ordinary.filter(
    (entry) =>
      !entry.post?.is_owner &&
      getDiscoverRotationPostTime(entry) < recentCutoff
  )
  const own = ordinary.filter(
    (entry) => Boolean(entry.post?.is_owner)
  )

  function rotatePool(entries) {
    if (entries.length < 2) return [...entries]
    const offset = rotationIndex % entries.length
    return [
      ...entries.slice(offset),
      ...entries.slice(0, offset),
    ]
  }

  const pools = {
    recent: rotatePool(recent),
    older: rotatePool(older),
    own: rotatePool(own),
    featured: [...featured],
  }
  const result = []
  const newest = pools.recent.shift() || null
  let normalCount = 0
  let nextFeaturedAfter = 2

  function addFromPool(pool) {
    const last = result[result.length - 1]
    const lastActor = last
      ? getDiscoverRotationAuthorKey(last)
      : ''
    const alternateIndex = pool.findIndex(
      (entry) => getDiscoverRotationAuthorKey(entry) !== lastActor
    )
    const index = alternateIndex < 0 ? 0 : alternateIndex
    const [entry] = pool.splice(index, 1)
    result.push(entry)
  }

  if (newest) {
    result.push(newest)
    normalCount += 1
  }

  while (
    pools.recent.length ||
    pools.older.length ||
    pools.own.length ||
    pools.featured.length
  ) {
    const hasNormal = Boolean(
      pools.recent.length || pools.older.length || pools.own.length
    )

    if (
      pools.featured.length &&
      (normalCount >= nextFeaturedAfter || !hasNormal)
    ) {
      addFromPool(pools.featured)
      nextFeaturedAfter += 5
      continue
    }

    const showOwn = Boolean(
      pools.own.length &&
      (normalCount % 10 === 9 ||
        (!pools.recent.length && !pools.older.length))
    )
    const showOlder = Boolean(
      pools.older.length &&
      (normalCount % 5 === 4 || !pools.recent.length)
    )
    const pool = showOwn
      ? pools.own
      : showOlder
        ? pools.older
        : pools.recent.length
          ? pools.recent
          : pools.older.length
            ? pools.older
            : pools.own

    addFromPool(pool)
    normalCount += 1
  }

  let authorIndex = -1
  return result.map((entry, index) => ({
    ...entry,
    timelineIndex: index,
    authorIndex:
      entry.kind === 'author_post' ? ++authorIndex : null,
  }))
}

async function fetchShadowMallPromotionsRevision(trigger = 'unknown') {
  const response = await discoverFetch(
    `${API_BASE_URL}/api/shadow-mall/promotions?meta=1`,
    { cache: 'no-store' },
    trigger
  )
  const data = await response.json().catch(() => ({}))
  if (!response.ok || data.ok === false || typeof data.revision !== 'string') {
    throw new Error('Failed to check Shadow Mall promotions revision')
  }
  return data.revision
}

async function fetchShadowMallPromotionsPage(page = 1, trigger = 'unknown') {
  const response = await discoverFetch(
    `${API_BASE_URL}/api/shadow-mall/promotions?page=${page}&limit=${SHADOW_MALL_AD_PAGE_SIZE}`,
    { cache: 'no-store' },
    trigger
  )
  const data = await response.json().catch(() => ({}))
  if (!response.ok || data.ok === false) {
    throw new Error(data.message || discoverText('failedPromotions'))
  }
  const promotions = Array.isArray(data.promotions) ? data.promotions : []
  return {
    promotions,
    nextPage: page + 1,
    hasNext: Boolean(data.has_next) && promotions.length > 0,
  }
}

async function fetchShadowMallStorySaleStatuses(
  token,
  promotions,
  trigger = 'unknown'
) {
  const ids = [
    ...new Set(
      (promotions || [])
        .filter(
          (item) =>
            item?.promotion_type ===
              'story_sale' &&
            item?.story_id &&
            item?.id
        )
        .map((item) =>
          String(item.id)
        )
    ),
  ].slice(0, 100)

  if (!token || !ids.length) {
    return null
  }

  const params = new URLSearchParams({
    ids: ids.join(','),
  })

  const response = await discoverFetch(
    `${API_BASE_URL}/api/shadow-mall/promotions/story-sale/statuses?${params.toString()}`,
    {
      headers: {
        Authorization: `Bearer ${token}`,
      },
      cache: 'no-store',
    },
    trigger
  )

  const data = await response
    .json()
    .catch(() => ({}))

  if (!response.ok || data.ok === false) {
    throw new Error(
      data.message ||
        discoverText('failedSaleStatus')
    )
  }

  return data.statuses || {}
}

async function fetchShadowMallPromotionSocialStatuses(
  token,
  promotions,
  trigger = 'unknown'
) {
  const ids = [
    ...new Set(
      (promotions || [])
        .map((item) => item?.id)
        .filter(Boolean)
        .map(String)
    ),
  ].slice(0, 100)

  if (!token || !ids.length) {
    return null
  }

  const params = new URLSearchParams({
    ids: ids.join(','),
  })

  const response = await discoverFetch(
    `${API_BASE_URL}/api/shadow-mall/promotions/social-statuses?${params.toString()}`,
    {
      headers: {
        Authorization: `Bearer ${token}`,
      },
      cache: 'no-store',
    },
    trigger
  )

  const data = await response
    .json()
    .catch(() => ({}))

  if (!response.ok || data.ok === false) {
    throw new Error(
      data.message ||
        discoverText('failedSocialStatus')
    )
  }

  return data.statuses || {}
}

async function loadShadowMallPrivateStatuses({
  token,
  promotions,
  section,
  maxAgeMs,
  fetcher,
  trigger = 'unknown',
}) {
  const cacheKey =
    getShadowMallPrivateStatusCacheKey(
      token,
      promotions,
      section
    )

  if (!cacheKey) {
    return {
      statuses: null,
      loaded: false,
    }
  }

  const cached = await loadHomeCache(
    cacheKey,
    {
      maxAgeMs,
      allowExpired: true,
    }
  )

  const cachedStatuses =
    cached?.data &&
    typeof cached.data === 'object' &&
    !Array.isArray(cached.data)
      ? cached.data
      : null

  if (
    cached?.isFresh &&
    cachedStatuses
  ) {
    return {
      statuses: cachedStatuses,
      loaded: true,
    }
  }

  try {
    const statuses =
      await runDiscoverFeedRequest(
        `shadow-mall-private:${cacheKey}`,
        () =>
          fetcher(
            token,
            promotions,
            trigger
          )
      )

    if (
      statuses &&
      typeof statuses === 'object' &&
      !Array.isArray(statuses)
    ) {
      await saveHomeCache(
        cacheKey,
        statuses,
        {
          maxAgeMs,
        }
      )

      return {
        statuses,
        loaded: true,
      }
    }
  } catch {
    return {
      statuses: cachedStatuses,
      loaded: Boolean(cachedStatuses),
    }
  }

  return {
    statuses: cachedStatuses,
    loaded: Boolean(cachedStatuses),
  }
}

async function patchShadowMallPrivateStatusCache({
  token,
  promotions,
  section,
  maxAgeMs,
  promotionId,
  changes,
}) {
  const cacheKey =
    getShadowMallPrivateStatusCacheKey(
      token,
      promotions,
      section
    )

  const id = String(
    promotionId || ''
  ).trim()

  if (!cacheKey || !id) return

  const cached = await loadHomeCache(
    cacheKey,
    {
      maxAgeMs,
      allowExpired: true,
    }
  )

  if (
    !cached?.isFresh ||
    !cached?.data ||
    typeof cached.data !== 'object' ||
    Array.isArray(cached.data)
  ) {
    return
  }

  const statuses = {
    ...cached.data,
  }

  statuses[id] = {
    ...(statuses[id] || {}),
    ...(changes || {}),
  }

  await saveHomeCache(
    cacheKey,
    statuses,
    {
      maxAgeMs,
    }
  )
}

async function setFollowedPostReaction(
  token,
  postId,
  reactionType = 'love'
) {
  if (!token) {
    throw new Error(discoverText('loginFirst'))
  }

  const response = await discoverFetch(
    `${API_BASE_URL}/api/authors/me/posts/${encodeURIComponent(postId)}/react`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        reaction_type: reactionType,
      }),
    },
    'user_action'
  )

  const data = await response.json().catch(() => ({}))

  if (!response.ok || data.ok === false) {
    throw new Error(data.message || discoverText('failedReaction'))
  }

  return data
}



function MusicHeaderIcon() {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M9 18V5l10-2v13" /><circle cx="6" cy="18" r="3" /><circle cx="16" cy="16" r="3" />
    </svg>
  )
}

function SearchHeaderIcon() {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
      <circle cx="10.5" cy="10.5" r="6.5" />
      <path d="m15.5 15.5 4 4" />
    </svg>
  )
}

function ChatHeaderIcon() {
  const { count: unreadSenders } = useUnreadSenderCount({ enabled: false })

  return (
    <span className="relative inline-flex h-6 w-6 items-center justify-center">
      <Send size={20} strokeWidth={2.1} aria-hidden="true" />
      {unreadSenders > 0 ? (
        <span
          className="pointer-events-none absolute -right-2 -top-2 flex h-[18px] min-w-[18px] items-center justify-center rounded-full border-2 bg-[#ef4444] px-1 text-[8px] font-bold leading-none text-white"
          style={{ borderColor: 'var(--shadow-nav-bg)' }}
          aria-hidden="true"
        >
          {unreadSenders > 99 ? '99+' : unreadSenders}
        </span>
      ) : null}
    </span>
  )
}

function Header({ hidden }) {
  return (
    <header
      className="fixed left-0 right-0 top-0 z-[100000] border-b border-gray-50 bg-white transition-transform duration-200 ease-out dark:border-[var(--shadow-border)] dark:bg-[var(--shadow-nav-bg)]"
      style={{ transform: hidden ? 'translateY(-100%)' : 'translateY(0)' }}
    >
      <div className="mx-auto flex h-[58px] w-full max-w-[620px] items-center justify-between px-4">
        <Link to="/" className="flex h-9 w-[92px] items-center overflow-visible">
          <img
  src="/assets/Icons/Logo Shadow 2.webp"
  alt="Shadow"
  className="block h-full w-full object-contain object-left dark:hidden"
  loading="eager"
  decoding="async"
/>

<img
  src="/assets/Icons/Logo Shadow 4.webp"
  alt="Shadow"
  className="hidden h-full w-full object-contain object-left dark:block"
  loading="eager"
  decoding="async"
/>
        </Link>

        <div className="flex items-center gap-5">
          <Link
  to="/music"
  className="flex h-6 w-6 items-center justify-center text-[#111827] transition-transform active:scale-95 dark:text-[var(--shadow-text-primary)]"
  aria-label={discoverText('music')}
>
  <MusicHeaderIcon />
</Link>

          <Link
            to="/discover/search"
            className="flex h-6 w-6 items-center justify-center text-[#111827] transition-transform active:scale-95 dark:text-[var(--shadow-text-primary)]"
            aria-label={discoverText('search')}
          >
            <Search size={20} strokeWidth={1.8} aria-hidden="true" />
          </Link>

          <Link
  to="/chat"
  state={{ hideReaderFooter: true, fromDiscover: true }}
  className="flex h-6 w-6 items-center justify-center text-[#111827] transition-transform active:scale-95 dark:text-[var(--shadow-text-primary)]"
  aria-label={discoverText('chat')}
>
  <ChatHeaderIcon />
</Link>
        </div>
      </div>
    </header>
  )
}

function RealPostImageGrid({
  images,
  authorName,
  onImageClick,
}) {
  const urls = Array.isArray(images)
    ? images.filter(Boolean).slice(0, 5)
    : []

  if (!urls.length) return null

  const alt = discoverText('authorPost', { author: authorName || discoverText('author') })

  if (urls.length === 1) {
  return (
    <ProfessionalSinglePostImage
  src={urls[0]}
  alt={alt}
  onClick={() =>
    onImageClick?.(0)
  }
/>
  )
}

  if (urls.length === 2) {
    return (
      <div className="grid grid-cols-2 gap-[2px] bg-gray-100 dark:bg-[var(--shadow-bg-elevated)]">
        {urls.map(
  (url, index) => (
    <button
      key={url}
      type="button"
      onClick={() =>
        onImageClick?.(index)
      }
      className="block w-full"
    >
      <img
        src={url}
        alt={alt}
        loading="lazy"
        decoding="async"
        className="h-[260px] w-full object-cover sm:h-[310px]"
      />
    </button>
  )
)}
      </div>
    )
  }

  if (urls.length === 3) {
    return (
      <div className="grid h-[340px] grid-cols-2 gap-[2px] bg-gray-100 dark:bg-[var(--shadow-bg-elevated)] sm:h-[400px]">
        <button
  type="button"
  onClick={() =>
    onImageClick?.(0)
  }
  className="h-full w-full"
>
  <img
    src={urls[0]}
    alt={alt}
    loading="lazy"
    decoding="async"
    className="h-full w-full object-cover"
  />
</button>

        <div className="grid min-h-0 grid-rows-2 gap-[2px]">
          {urls
  .slice(1)
  .map(
    (url, index) => (
      <button
        key={url}
        type="button"
        onClick={() =>
          onImageClick?.(
            index + 1
          )
        }
        className="h-full min-h-0 w-full"
      >
        <img
          src={url}
          alt={alt}
          loading="lazy"
          decoding="async"
          className="h-full min-h-0 w-full object-cover"
        />
      </button>
    )
  )}
        </div>
      </div>
    )
  }

  const visibleUrls = urls.slice(0, 4)
  const hiddenCount = Math.max(0, urls.length - 4)

  return (
    <div className="grid grid-cols-2 gap-[2px] bg-gray-100 dark:bg-[var(--shadow-bg-elevated)]">
      {visibleUrls.map((url, index) => (
  <button
    key={url}
    type="button"
    onClick={() =>
      onImageClick?.(index)
    }
    className="relative block w-full"
  >
    <img
      src={url}
      alt={alt}
      loading="lazy"
      decoding="async"
      className="h-[210px] w-full object-cover sm:h-[250px]"
    />

    {index === 3 &&
    hiddenCount > 0 ? (
      <div className="absolute inset-0 flex items-center justify-center bg-black/55 text-[28px] font-black text-white">
        +{hiddenCount}
      </div>
    ) : null}
    </button>
))}
    </div>
  )
}



function RealFollowedPostCard({
  post,
  token,
  onReactionUpdated,
  onFollowChanged,
  onComment,
  onMore,
  hiddenWords = [],
  onSponsoredClick,
}) {
  const navigate = useNavigate()
  const location = useLocation()
  const author = post.author_page || {}
  const authorName = author.page_name || discoverText('author')
  const pageUsername = author.page_username || ''
  const pageUrl = pageUsername
    ? `/author/page/${encodeURIComponent(pageUsername)}`
    : '#'
  const firstLetter =
    authorName.trim().slice(0, 1).toUpperCase() || 'A'

  function openFullPost() {
  if (!post?.id) return
  onSponsoredClick?.()

  navigate(
    `/author/post/${encodeURIComponent(
      post.id
    )}?source=${postSource}`,
    {
      state: {
        backgroundLocation: location,
      },
    }
  )
}

function openPhotoPost(index) {
  if (!post?.id) return
  onSponsoredClick?.()

  navigate(
    `/author/post/${encodeURIComponent(
      post.id
    )}?photo=${index}&source=${postSource}`,
    {
      state: {
        backgroundLocation: location,
      },
    }
  )
}

  const [reactionBusy, setReactionBusy] = useState(false)
const [reactionError, setReactionError] = useState('')
const [followBusy, setFollowBusy] = useState(false)
const [followError, setFollowError] = useState('')

const isFollowing = Boolean(
  post.is_following ??
    author.is_following
)

const postSource =
  isFollowing ? 'follower_feed' : 'suggested'

const isOwner = Boolean(
  post.is_owner ??
    author.is_owner
)

  


  async function followAuthor(event) {
  event?.stopPropagation()

  if (
    followBusy ||
    isFollowing ||
    isOwner ||
    !pageUsername ||
    !author.id
  ) {
    return
  }

  try {
    setFollowBusy(true)
    setFollowError('')

    const response = await discoverFetch(
      `${API_BASE_URL}/api/authors/page/${encodeURIComponent(
        pageUsername
      )}/follow`,
    {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
  },
  body: JSON.stringify({ source_post_id: post.id }),
},
      'user_action'
    )

    const data = await response
      .json()
      .catch(() => ({}))

    if (!response.ok || data.ok === false) {
      throw new Error(
        data.message ||
          discoverText('failedFollow')
      )
    }

    onFollowChanged?.(
      author.id,
      true
    )
  } catch (error) {
    setFollowError(
      error.message ||
        discoverText('failedFollow')
    )
  } finally {
    setFollowBusy(false)
  }
}
  
  async function chooseReaction(reactionType) {
    if (reactionBusy) return

    try {
      setReactionBusy(true)
      setReactionError('')

      const data = await setFollowedPostReaction(
        token,
        post.id,
        reactionType
      )

      onReactionUpdated?.(post.id, data)
    } catch (error) {
      setReactionError(
        error.message || discoverText('failedReaction')
      )
    } finally {
      setReactionBusy(false)
    }
  }

  return (
    <article className="overflow-hidden bg-white dark:bg-[var(--shadow-bg-surface)] shadow-sm ring-1 ring-gray-100 dark:ring-[var(--shadow-border)] sm:rounded-[22px]">
      <div
  onClick={openFullPost}
  className="flex cursor-pointer items-start gap-2 px-4 pb-3 pt-4"
>
        <Link
  to={pageUrl}
  onClick={(event) => {
    event.stopPropagation()
    onSponsoredClick?.()
  }}
  className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#111827] text-[14px] font-black text-white"
          aria-label={discoverText('openAuthor', { name: authorName })}
        >
          {author.avatar_url ? (
            <img
              src={author.avatar_url}
              alt={authorName}
              loading="lazy"
              decoding="async"
              className="h-full w-full object-cover"
            />
          ) : (
            firstLetter
          )}
        </Link>

        <div className="-ml-1 min-w-0 flex-1">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
  <div className="min-w-0 text-[14px] leading-5">
    <Link
  to={pageUrl}
  onClick={(event) => {
    event.stopPropagation()
    onSponsoredClick?.()
  }}
  className="break-words font-semibold text-[#111827] dark:text-[var(--shadow-text-primary)]"
>
      {authorName}
    </Link>

    {!isFollowing && !isOwner ? (
      <>
        <span className="px-1 text-[#65676b] dark:text-[var(--shadow-text-secondary)]">
          ·
        </span>

        <button
          type="button"
          disabled={followBusy}
          onClick={followAuthor}
          className="font-semibold text-[#1877f2] active:opacity-60 disabled:opacity-60"
        >
          {followBusy
            ? discoverText('following')
            : discoverText('follow')}
        </button>
      </>
    ) : null}
  </div>

  <div className="mt-0.5 flex items-center gap-1 text-[11px] font-normal text-gray-400 dark:text-[var(--shadow-text-tertiary)]">
    <span>{formatPostTime(post.created_at)}</span>
    {post.sponsored ? (
      <>
        <span>·</span>
        <span className="rounded-full bg-[#f6b800]/15 px-1.5 py-0.5 font-semibold text-[#9a6b00] dark:text-[#facc15]">
          {discoverText('ad')}
        </span>
      </>
    ) : null}
    <span>·</span>
    <i className="fa-solid fa-earth-americas text-[10px]" />
  </div>
</div>

            <button
  type="button"
  onClick={(event) => {
    event.stopPropagation()
    onMore?.(post)
  }}
              className="flex h-8 w-8 items-center justify-center rounded-full text-gray-400 dark:text-[var(--shadow-text-tertiary)] active:bg-gray-100"
              aria-label={discoverText('more')}
            >
              <i className="fa-solid fa-ellipsis" />
            </button>
          </div>
        </div>
      </div>

      {post.content ? (
  <div className="px-4 pb-3">
    <AuthorDiscoverPostText
      text={post.content}
      renderText={(value) =>
  renderPostTextWithLinks(value, post.id, hiddenWords)
}
      className="text-[14px] font-normal leading-6 text-[#111827] dark:text-[var(--shadow-text-primary)]"
    />
  </div>
) : null}

      <RealPostImageGrid
  images={post.image_urls}
  authorName={authorName}
  onImageClick={openPhotoPost}
/>

      <div className="border-t border-gray-100 dark:border-[var(--shadow-border)] bg-white dark:bg-[var(--shadow-bg-surface)] px-4 pb-1">
  <div className="flex items-center justify-between py-2 text-[12px] text-[#65676b] dark:text-[var(--shadow-text-secondary)]">
    <button
      type="button"
      onClick={() =>
        navigate(
          `/interactions/author_post/${post.id}/likes`,
          {
            state: {
              sourceName: authorName,
            },
          }
        )
      }
      className="active:opacity-60"
    >
      <ReactionSummary
  summary={post.reaction_summary}
  likeCount={post.like_count}
  myReaction={post.my_reaction}
/>
    </button>

    <div className="flex items-center gap-4">
      <button
        type="button"
        onClick={() => onComment?.(post)}
        className="active:opacity-60"
      >
        {discoverText('comments', { count: Number(post.comment_count || 0) })}
      </button>

      <span>
        {discoverText('echoes', { count: Number(post.echo_count || 0) })}
      </span>
    </div>
  </div>

  <div className="grid h-11 grid-cols-3 items-stretch text-[14px] font-normal text-[#65676b] dark:text-[var(--shadow-text-secondary)]">
    <ReactionAction
      reactionType={post.my_reaction}
      count={post.like_count}
      busy={reactionBusy}
      showBusySpinner
      showCount={false}
      onReact={chooseReaction}
      idleLabel={discoverText('like')}
      className="h-full w-full"
      buttonClassName="h-full w-full justify-center gap-2 text-[#65676b] dark:text-[var(--shadow-text-secondary)] active:bg-[#f2f2f2] dark:text-[var(--shadow-text-secondary)] dark:active:bg-[var(--shadow-bg-hover)]"
    />

    <button
      type="button"
      onClick={() => onComment?.(post)}
      className="flex h-full w-full items-center justify-center gap-2 active:bg-[#f2f2f2] dark:active:bg-[var(--shadow-bg-hover)]"
    >
      <i className="fa-regular fa-comment text-[18px]" />
      <span>{discoverText('comment')}</span>
    </button>

    <AuthorPostEchoAction
      post={post}
      author={author}
      className="h-full w-full justify-center gap-2 active:bg-[#f2f2f2] dark:active:bg-[var(--shadow-bg-hover)] [&>span]:inline"
    />
  </div>
</div>

      {followError || reactionError ? (
  <div className="border-t border-red-100 bg-red-50 px-4 py-2 text-center text-[11px] font-bold text-red-600 dark:border-red-400/20 dark:bg-red-400/10 dark:text-red-300">
    {followError || reactionError}
  </div>
) : null}
    </article>
  )
}


async function reportDiscoverBoostEngagement(token, post, eventType, details = {}) {
  if (!token || !post?.id || !post?.boost_receipt) return
  if (eventType !== 'impression' && eventType !== 'click') return

  const payload = {
    receipt: post.boost_receipt,
    post_id: post.id,
    event_type: eventType,
  }

  if (eventType === 'impression') {
    const visibleMs = Number(details.visibleMs)
    const visibleRatio = Number(details.visibleRatio)
    if (!Number.isFinite(visibleMs) || visibleMs < 1000 || !Number.isFinite(visibleRatio) || visibleRatio < 0.5) return
    payload.visible_ms = Math.min(120000, Math.floor(visibleMs))
    payload.visible_ratio = Math.min(1, visibleRatio)
  }

  try {
    await discoverFetch(`${API_BASE_URL}/api/authors/discover/posts/boost-engagement`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
      keepalive: true,
      cache: 'no-store',
    }, eventType === 'click' ? 'user_action' : 'timer')
  } catch {}
}

function DiscoverBoostPostCard({
  post,
  token,
  hiddenWords,
  onReactionUpdated,
  onFollowChanged,
  onComment,
  onMore,
}) {
  const containerRef = useRef(null)
  const clickedReceiptRef = useRef('')

  useEffect(() => {
    const element = containerRef.current
    if (!element || !token || !post?.boost_receipt || typeof IntersectionObserver === 'undefined') return undefined

    let intersectionRatio = 0
    let visibleSince = 0
    let impressionReported = false
    let timer = null

    const stopTimer = () => {
      if (timer !== null) window.clearTimeout(timer)
      timer = null
      visibleSince = 0
    }

    const checkVisibility = () => {
      if (impressionReported || intersectionRatio < 0.5 || document.hidden) {
        stopTimer()
        return
      }

      if (!visibleSince) visibleSince = Date.now()
      if (timer !== null) return

      const remaining = Math.max(0, 1000 - (Date.now() - visibleSince))
      timer = window.setTimeout(() => {
        timer = null
        if (intersectionRatio < 0.5 || document.hidden || impressionReported) {
          stopTimer()
          return
        }

        const visibleMs = Date.now() - visibleSince
        if (visibleMs < 1000) {
          checkVisibility()
          return
        }

        impressionReported = true
        void reportDiscoverBoostEngagement(token, post, 'impression', {
          visibleMs,
          visibleRatio: intersectionRatio,
        })
      }, remaining + 30)
    }

    const observer = new IntersectionObserver(
      (entries) => {
        intersectionRatio = entries[0]?.intersectionRatio || 0
        checkVisibility()
      },
      { threshold: [0, 0.5, 1] }
    )

    observer.observe(element)
    document.addEventListener('visibilitychange', checkVisibility)

    return () => {
      observer.disconnect()
      document.removeEventListener('visibilitychange', checkVisibility)
      stopTimer()
    }
  }, [post?.id, post?.boost_receipt, token])

  function handleSponsoredClick() {
    if (!post?.boost_receipt || clickedReceiptRef.current === post.boost_receipt) return
    clickedReceiptRef.current = post.boost_receipt
    void reportDiscoverBoostEngagement(token, post, 'click')
  }

  return (
    <div ref={containerRef}>
      <RealFollowedPostCard
        post={post}
        token={token}
        hiddenWords={hiddenWords}
        onReactionUpdated={onReactionUpdated}
        onFollowChanged={onFollowChanged}
        onComment={onComment}
        onMore={onMore}
        onSponsoredClick={handleSponsoredClick}
      />
    </div>
  )
}

async function reportDiscoverBoostBookEngagement(token, book, eventType, details = {}) {
  if (!token || !book?.id || !book?.boost_receipt || book.boost_delivery_ready !== true) return false
  if (book.content_type !== 'story' && book.content_type !== 'product') return false
  if (eventType !== 'impression' && eventType !== 'click') return false

  const payload = {
    receipt: book.boost_receipt,
    content_id: book.id,
    content_type: book.content_type,
    event_type: eventType,
  }

  if (eventType === 'impression') {
    const visibleMs = Number(details.visibleMs)
    const visibleRatio = Number(details.visibleRatio)
    if (!Number.isFinite(visibleMs) || visibleMs < 1000
      || !Number.isFinite(visibleRatio) || visibleRatio < 0.5) return false
    payload.visible_ms = Math.min(120000, Math.floor(visibleMs))
    payload.visible_ratio = Math.min(1, visibleRatio)
  }

  try {
    const response = await discoverFetch(`${API_BASE_URL}/api/authors/discover/books/boost-engagement`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
      keepalive: true,
      cache: 'no-store',
    }, eventType === 'click' ? 'user_action' : 'timer')
    return response.ok
  } catch {
    return false
  }
}

function DiscoverBoostBookCard({ book, token }) {
  const containerRef = useRef(null)
  const clickedReceiptRef = useRef('')

  useEffect(() => {
    const element = containerRef.current
    if (!element || !token || !book?.boost_receipt || book.boost_delivery_ready !== true
      || typeof IntersectionObserver === 'undefined') return undefined

    let intersectionRatio = 0
    let visibleSince = 0
    let impressionReported = false
    let reportInFlight = false
    let attempts = 0
    let timer = null
    let disposed = false

    const stopTimer = () => {
      if (timer !== null) window.clearTimeout(timer)
      timer = null
      visibleSince = 0
    }

    const checkVisibility = () => {
      if (disposed || impressionReported || reportInFlight || attempts >= 3
        || intersectionRatio < 0.5 || document.hidden) {
        stopTimer()
        return
      }
      if (!visibleSince) visibleSince = Date.now()
      if (timer !== null) return

      const remaining = Math.max(0, 1000 - (Date.now() - visibleSince))
      timer = window.setTimeout(async () => {
        timer = null
        if (intersectionRatio < 0.5 || document.hidden || impressionReported) {
          stopTimer()
          return
        }
        const visibleMs = Date.now() - visibleSince
        if (visibleMs < 1000) {
          checkVisibility()
          return
        }
        reportInFlight = true
        attempts += 1
        const recorded = await reportDiscoverBoostBookEngagement(token, book, 'impression', {
          visibleMs,
          visibleRatio: intersectionRatio,
        })
        if (disposed) return
        reportInFlight = false
        if (recorded) {
          impressionReported = true
        } else if (attempts < 3 && intersectionRatio >= 0.5 && !document.hidden) {
          timer = window.setTimeout(() => {
            timer = null
            checkVisibility()
          }, 2000)
        }
      }, remaining + 30)
    }

    const observer = new IntersectionObserver(
      (entries) => {
        intersectionRatio = entries[0]?.intersectionRatio || 0
        checkVisibility()
      },
      { threshold: [0, 0.5, 1] }
    )
    observer.observe(element)
    document.addEventListener('visibilitychange', checkVisibility)

    return () => {
      disposed = true
      observer.disconnect()
      document.removeEventListener('visibilitychange', checkVisibility)
      stopTimer()
    }
  }, [book?.id, book?.boost_receipt, book?.boost_delivery_ready, token])

  const username = String(book?.author_page?.page_username || '').trim()
  const target = book.content_type === 'story'
    ? `/story/${encodeURIComponent(book.id)}`
    : username
      ? `/author/page/${encodeURIComponent(username)}/store/product/${encodeURIComponent(book.id)}`
      : ''
  if (!target) return null

  function handleSponsoredClick() {
    if (!token || !book?.boost_receipt || clickedReceiptRef.current === book.boost_receipt) return
    clickedReceiptRef.current = book.boost_receipt
    void reportDiscoverBoostBookEngagement(token, book, 'click')
  }

  return (
    <article ref={containerRef} className="overflow-hidden bg-white dark:bg-[var(--shadow-bg-surface)] ring-1 ring-gray-100 dark:ring-[var(--shadow-border)] sm:rounded-[12px]">
      <Link to={target} onClick={handleSponsoredClick} className="flex gap-4 p-4">
        <img src={book.cover_url} alt={book.title} loading="lazy" decoding="async" className="h-36 w-24 shrink-0 rounded-[8px] object-cover" />
        <div className="flex min-w-0 flex-1 flex-col justify-between">
          <div>
            <div className="mb-2 text-[11px] text-gray-500 dark:text-[var(--shadow-text-tertiary)]">{discoverText('ad')}</div>
            <div className="line-clamp-3 text-[16px] font-bold text-[#111827] dark:text-[var(--shadow-text-primary)]">{book.title}</div>
            <div className="mt-2 truncate text-[12px] text-gray-500 dark:text-[var(--shadow-text-secondary)]">{book.author_page?.page_name || ''}</div>
          </div>
          <span className="mt-3 self-start rounded-[8px] bg-[#111827] px-4 py-2 text-[12px] font-semibold text-white dark:bg-[var(--shadow-bg-elevated)] dark:text-[var(--shadow-text-primary)]">
            {book.content_type === 'story' ? discoverText('readStory') : discoverText('shopNow')}
          </span>
        </div>
      </Link>
    </article>
  )
}

function RealPostSkeleton() {
  return (
    <article className="overflow-hidden bg-white dark:bg-[var(--shadow-bg-surface)] shadow-sm ring-1 ring-gray-100 dark:ring-[var(--shadow-border)] sm:rounded-[22px]">
      <div className="flex animate-pulse items-start gap-3 p-4">
        <div className="h-11 w-11 shrink-0 rounded-full bg-gray-200 dark:bg-[var(--shadow-bg-elevated)]" />

        <div className="min-w-0 flex-1">
          <div className="h-4 w-32 rounded bg-gray-200 dark:bg-[var(--shadow-bg-elevated)]" />
          <div className="mt-2 h-3 w-24 rounded bg-gray-100 dark:bg-[var(--shadow-bg-elevated)]" />
          <div className="mt-5 h-3 w-full rounded bg-gray-100 dark:bg-[var(--shadow-bg-elevated)]" />
          <div className="mt-2 h-3 w-4/5 rounded bg-gray-100 dark:bg-[var(--shadow-bg-elevated)]" />
        </div>
      </div>

      <div className="h-[230px] animate-pulse bg-gray-100 dark:bg-[var(--shadow-bg-elevated)]" />
    </article>
  )
}

function RealFeedEmptyState() {
  return (
    <article className="bg-white dark:bg-[var(--shadow-bg-surface)] p-7 text-center shadow-sm ring-1 ring-gray-100 dark:ring-[var(--shadow-border)] sm:rounded-[22px]">
      <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#f1edfb] text-[#7c3aed] dark:bg-[#7c3aed]/15 dark:text-[#b8a2ff]">
        <i className="fa-solid fa-user-plus text-xl" />
      </div>

      <div className="mt-4 text-[17px] font-black text-[#111827] dark:text-[var(--shadow-text-primary)]">
        {discoverText('noPosts')}
      </div>

      <div className="mx-auto mt-2 max-w-[300px] text-[13px] font-semibold leading-6 text-gray-500 dark:text-[var(--shadow-text-secondary)]">
        {discoverText('noPostsText')}
      </div>

      <Link
        to="/authors/top"
        className="mt-5 inline-flex items-center justify-center rounded-full bg-[#111827] px-5 py-2.5 text-[12px] font-black text-white active:scale-[0.98]"
      >
        {discoverText('findAuthors')}
      </Link>
    </article>
  )
}

function RealFeedErrorState({ onRetry }) {
  return (
    <article className="bg-white dark:bg-[var(--shadow-bg-surface)] p-7 text-center shadow-sm ring-1 ring-gray-100 dark:ring-[var(--shadow-border)] sm:rounded-[22px]">
      <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-red-50 text-red-500 dark:bg-red-400/10 dark:text-red-300">
        <i className="fa-solid fa-triangle-exclamation text-xl" />
      </div>

      <div className="mt-4 text-[17px] font-black text-[#111827] dark:text-[var(--shadow-text-primary)]">
        {discoverText('couldNotLoad')}
      </div>

      <div className="mx-auto mt-2 max-w-[300px] text-[13px] font-semibold leading-6 text-gray-500 dark:text-[var(--shadow-text-secondary)]">
        {discoverText('connectionRetry')}
      </div>

      <button
        type="button"
        onClick={onRetry}
        className="mt-5 rounded-full bg-[#111827] px-5 py-2.5 text-[12px] font-black text-white active:scale-[0.98]"
      >
        {discoverText('retry')}
      </button>
    </article>
  )
}

function PromotionLink({ to, className, children }) {
  const destination = String(to || '/shop').trim() || '/shop'
  const url = new URL(destination, window.location.origin)
  const internalHosts = new Set([
    window.location.hostname,
    'shadowerabook.site',
    'www.shadowerabook.site',
  ])

  if (internalHosts.has(url.hostname)) {
    return (
      <Link
        to={`${url.pathname}${url.search}${url.hash}`}
        className={className}
      >
        {children}
      </Link>
    )
  }

  return (
    <a
      href={destination}
      target="_blank"
      rel="noopener noreferrer"
      className={className}
    >
      {children}
    </a>
  )
}

function DiamondPrice({
  value,
  oldPrice = false,
}) {
  return (
    <span
      className={`inline-flex items-center gap-1 whitespace-nowrap ${
        oldPrice
          ? 'text-[11px] font-semibold text-gray-400 dark:text-[var(--shadow-text-tertiary)] line-through'
          : 'text-[15px] font-black text-[#111827] dark:text-[var(--shadow-text-primary)]'
      }`}
    >
      <span>{Number(value || 0)}</span>
      <img
        src="/assets/Icons/Diamond.svg"
        alt="Diamond"
        className={
          oldPrice
            ? 'h-[13px] w-[13px] object-contain opacity-70'
            : 'h-[16px] w-[16px] object-contain'
        }
      />
    </span>
  )
}

function FireSolidIcon() {
  return (
    <svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor" aria-hidden="true">
      <path d="M12 22c4.4 0 8-3.1 8-8 0-2.1-.8-4.1-2-5.5 0 2.5-1.5 4-3 4.5.5-4-2-8-6-11 0 3.5-2 5.5-3.5 7C4 10.5 4 12.5 4 14c0 4.9 3.6 8 8 8Z" />
      <path d="M9.5 17.5c0 1.5 1.1 2.5 2.5 2.5s2.5-1 2.5-2.5c0-1-.5-1.9-1.3-2.6 0 1-.6 1.6-1.2 1.8.1-1.5-.8-2.8-2.1-3.8.1 1.5-.4 2.4-.4 4.6Z" />
    </svg>
  )
}

// Impression order is stored only for this reader and 6-hour Cambodia slot.
// When the feed mounts again, unseen ads appear first, followed by seen ads
// in oldest-viewed-first order. Existing rendered cards never jump mid-scroll.
// Public, shared catalog: only this page fetches catalog records. Reader-specific
// ranking, impressions and interests remain in the reader's browser.
// SHADOW_DISCOVER_SMART_AD_SHARED_V1
const SMART_AD_BATCH_SIZE = 10
const SMART_AD_HISTORY_LIMIT = 20000

function smartAdReaderKey(token, part) {
  const keyPart = part === 'queue'
    ? `queue:${getStoryLanguageId()}`
    : part
  return `shadow_smart_auto_ads_v2:${getShadowMallAdRotationStorageKey(token)}:${keyPart}`
}

function smartAdTailStorageKey(visitKey) {
  return `shadow_smart_auto_ad_tail_v1:${visitKey}`
}

function readSmartAdTailShown(visitKey) {
  try {
    const value = Number(sessionStorage.getItem(smartAdTailStorageKey(visitKey)) || 0)
    return Number.isSafeInteger(value) && value >= 0 ? value : 0
  } catch { return 0 }
}

function saveSmartAdTailShown(visitKey, shown) {
  try { sessionStorage.setItem(smartAdTailStorageKey(visitKey), String(shown)) } catch {}
}

function readSmartAdJson(key, fallback, storage = localStorage) {
  try {
    const value = JSON.parse(storage.getItem(key) || 'null')
    return value === null ? fallback : value
  } catch { return fallback }
}

function writeSmartAdJson(key, value, storage = localStorage) {
  try { storage.setItem(key, JSON.stringify(value)) } catch {}
}

function readSmartAdSeen(token, slotKey) {
  const ids = readSmartAdJson(smartAdReaderKey(token, `seen:${slotKey}`), [])
  return Array.isArray(ids)
    ? ids.filter((id) => typeof id === 'string').slice(-SMART_AD_HISTORY_LIMIT)
    : []
}

function markSmartAdSeen(token, slotKey, storyId) {
  const id = String(storyId || '')
  const ids = readSmartAdSeen(token, slotKey)
  if (!id || ids.includes(id)) return new Set(ids)
  const next = [...ids, id].slice(-SMART_AD_HISTORY_LIMIT)
  writeSmartAdJson(smartAdReaderKey(token, `seen:${slotKey}`), next)
  return new Set(next)
}

function recordSmartAdInterest(token, ad) {
  const genre = String(ad?.main_genre || ad?.genre || '').trim().toLowerCase()
  if (!genre) return
  const key = smartAdReaderKey(token, 'genres')
  const stored = readSmartAdJson(key, {})
  const weights = stored && typeof stored === 'object' && !Array.isArray(stored) ? stored : {}
  const next = { ...weights, [genre]: Math.min(40, Math.max(0, Number(weights[genre]) || 0) + 3) }
  writeSmartAdJson(key, next)
}

function readSmartAdQueue(token) {
  const queue = readSmartAdJson(smartAdReaderKey(token, 'queue'), null)
  if (!queue || queue.version !== 3 || !Array.isArray(queue.batches)) return null
  return queue
}

function persistSmartAdQueue(token, queue) {
  writeSmartAdJson(smartAdReaderKey(token, 'queue'), queue)
}

function isSmartAdBatchFinished(batch, viewed, slotKey) {
  return Array.isArray(batch) && batch.length > 0 && batch.every((ad) =>
    viewed.has(String(ad.story_id)) || isShadowMallAdHidden(asAutoStoryAdOption(ad, slotKey))
  )
}

async function createNextSmartAdBatch(queue, token, slotKey, catalogVersion, visitKey, progressRows) {
  if (queue.atEnd) {
    const stored = Array.isArray(queue.loopCatalog) && queue.loopCatalog.length
      ? queue.loopCatalog : queue.batches.flat()
    const sourceLength = Number.isSafeInteger(queue.loopSourceLength) && queue.loopSourceLength > 0
      ? Math.min(queue.loopSourceLength, stored.length) : stored.length

    const unique = new Set()
    const eligible = stored.slice(0, sourceLength).filter((ad) => {
      const id = String(ad?.story_id || '')
      if (!id || unique.has(id) || isShadowMallAdHidden(asAutoStoryAdOption(ad, slotKey))) return false
      if (smartAdCachedStoryPriority(ad, progressRows) === 2) return false
      unique.add(id)
      return true
    })

    const pool = [
      ...eligible.filter((ad) => smartAdCachedStoryPriority(ad, progressRows) === 0),
      ...eligible.filter((ad) => smartAdCachedStoryPriority(ad, progressRows) === 1),
    ]

    if (!pool.length) return { batch: [], cursor: '', atEnd: true }

    const offset = Number.isSafeInteger(queue.loopOffset) && queue.loopOffset < pool.length
      ? Math.max(0, queue.loopOffset) : 0

    if (offset === 0) writeSmartAdJson(smartAdReaderKey(token, `seen:${slotKey}`), [])

    const batch = pool.slice(offset, offset + SMART_AD_BATCH_SIZE)

    return {
      batch,
      cursor: '',
      atEnd: true,
      loopSourceLength: sourceLength,
      loopOffset: offset + batch.length >= pool.length ? 0 : offset + batch.length,
    }
  }

  return requestDiscoverSmartAdBatch({
    queue,
    slotKey,
    catalogVersion,
    visitKey,
    interests: readSmartAdJson(smartAdReaderKey(token, 'genres'), {}) || {},
  })
}

function sortAutoAdsByImpressions(ads, history) {
  const seenOrder = new Map(history.map((id, index) => [id, index]))
  return ads.map((ad, index) => ({ ad, index })).sort((a, b) => {
    const av = seenOrder.get(String(a.ad.story_id))
    const bv = seenOrder.get(String(b.ad.story_id))
    if (av === undefined && bv !== undefined) return -1
    if (bv === undefined && av !== undefined) return 1
    return av !== undefined && bv !== undefined ? av - bv : a.index - b.index
  }).map(({ ad }) => ad)
}

function asAutoStoryAdOption(ad, day) {
  return {
    id: `auto-story:${ad.story_id}`,
    is_auto_story_ad: true,
    visibility_version: Number(String(day || '').replace(/\D/g, '')) || 1,
    title: ad.title || '',
    description: ad.description || '',
    sponsor: ad.author_name || 'Shadow',
    profile_image_url: ad.author_avatar_url || '',
    image_url: ad.preview_image_url || ad.cover_url || '',
    link_url: `/story/${encodeURIComponent(ad.story_id)}`,
  }
}

function AutoStoryAdCard({ ad, day, onMore, onImpression, onStoryOpen, isFollowing = false, isOwner = false, onFollowChanged }) {
  const navigate = useNavigate()
  const cardRef = useRef(null)
  const impressionRef = useRef(onImpression)
  impressionRef.current = onImpression
  const [followBusy, setFollowBusy] = useState(false)
  const [followedHere, setFollowedHere] = useState(false)
  const [followError, setFollowError] = useState('')
  const [firstEpisodeOpening, setFirstEpisodeOpening] = useState(false)
  const [firstEpisodeError, setFirstEpisodeError] = useState('')
  const authorUsername = String(ad.author_username || '').trim()
  const authorUrl = authorUsername
    ? `/author/page/${encodeURIComponent(authorUsername)}`
    : ''
  const followed = isFollowing || followedHere
  const badge = getStoryBadge({
    story_status: ad.story_status,
    total_episodes: ad.episode_count,
  })
  const description = String(ad.description || '').trim()
  const date = new Date(ad.last_update_at || 0)
  const updateLabel = Number.isFinite(date.getTime()) && date.getTime() > 0
    ? new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' }).format(date)
    : ''
  const name = ad.author_name || discoverText('author')
  const genre = String(ad.main_genre || '').trim()
  const tags = Array.isArray(ad.tags)
    ? ad.tags.filter((tag) => typeof tag === 'string' && tag.trim() && tag.toLowerCase() !== genre.toLowerCase()).slice(0, 3)
    : []
  const option = asAutoStoryAdOption(ad, day)

  useEffect(() => {
    const element = cardRef.current
    if (!element || !ad.story_id || typeof IntersectionObserver === 'undefined') return undefined
    let timer = null
    let observed = false
    let visible = false
    const clear = () => { if (timer !== null) window.clearTimeout(timer); timer = null }
    const schedule = () => {
      if (observed || !visible || document.hidden || timer !== null) return
      timer = window.setTimeout(() => {
        timer = null
        if (!visible || document.hidden || observed) return
        observed = true
        impressionRef.current?.(ad)
        observer.disconnect()
      }, 1000)
    }
    const observer = new IntersectionObserver(([entry]) => {
      visible = Boolean(entry?.isIntersecting && entry.intersectionRatio >= 0.4)
      if (visible) schedule()
      else clear()
    }, { threshold: [0, 0.4, 0.75] })
    observer.observe(element)
    const visibilityHandler = () => { if (document.hidden) clear(); else schedule() }
    document.addEventListener('visibilitychange', visibilityHandler)
    return () => {
      clear()
      observer.disconnect()
      document.removeEventListener('visibilitychange', visibilityHandler)
    }
  }, [ad.story_id, day])

  const rememberPosition = () => {
    try {
      // Keep the original Discover scroll position while opening an episode.
      // Returning with browser Back restores the same React Router location
      // key, so the Smart Ad queue does not reshuffle on this return visit.
      sessionStorage.setItem('shadow_discover_auto_ad_return_y', String(window.scrollY))
    } catch {}
    onStoryOpen?.(ad)
  }

  async function openFirstEpisode() {
    if (firstEpisodeOpening || !ad.story_id) return
    setFirstEpisodeOpening(true)
    setFirstEpisodeError('')
    try {
      const readerPath = await openDiscoverSmartAd(ad.story_id, day)
      rememberPosition()
      navigate(readerPath, { state: { returnSource: 'discover_auto_ad' } })
    } catch (error) {
      console.warn('DISCOVER_AUTO_AD_OPEN_EPISODE_ERROR', error?.message || 'Unavailable')
      setFirstEpisodeError(discoverText('couldNotLoad'))
    } finally {
      setFirstEpisodeOpening(false)
    }
  }

  async function followAuthor() {
    if (!authorUsername || followBusy || followed || isOwner) return
    const token = getAuthToken()
    if (!token) {
      navigate('/login')
      return
    }

    setFollowBusy(true)
    setFollowError('')
    try {
      const response = await discoverFetch(
        `${API_BASE_URL}/api/authors/page/${encodeURIComponent(authorUsername)}/follow`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({}),
        },
        'user_action'
      )
      const data = await response.json().catch(() => ({}))
      if (!response.ok || data.ok === false) {
        throw new Error(data.message || discoverText('failedFollow'))
      }
      setFollowedHere(true)
      onFollowChanged?.(ad.author_id)
    } catch (error) {
      setFollowError(error.message || discoverText('failedFollow'))
    } finally {
      setFollowBusy(false)
    }
  }

  const avatar = ad.author_avatar_url ? (
    <img src={ad.author_avatar_url} alt="" className="h-10 w-10 rounded-full object-cover" loading="lazy" decoding="async" />
  ) : (
    <span className="flex h-10 w-10 items-center justify-center rounded-full bg-gray-100 text-sm font-semibold text-gray-600">
      {name.charAt(0).toUpperCase()}
    </span>
  )

  return (
    <article ref={cardRef} className="my-1 overflow-hidden bg-white text-[#111827] shadow-sm ring-1 ring-gray-100 dark:bg-[var(--shadow-bg-surface)] dark:text-[var(--shadow-text-primary)] dark:ring-[var(--shadow-border)] sm:my-1.5 sm:rounded-[12px]">
      <header className="flex items-start gap-3 px-4 pb-2 pt-4">
        {authorUrl ? (
          <Link to={authorUrl} className="h-10 w-10 shrink-0" aria-label={discoverText('openAuthor', { name })}>{avatar}</Link>
        ) : (
          <span className="h-10 w-10 shrink-0">{avatar}</span>
        )}
        <div className="min-w-0 flex-1">
          <div className="flex min-w-0 flex-wrap items-center gap-1 text-[14px]">
            {authorUrl ? (
              <Link to={authorUrl} className="max-w-full truncate font-semibold">{name}</Link>
            ) : (
              <span className="truncate font-semibold">{name}</span>
            )}
            {authorUsername && !followed && !isOwner ? (
              <>
                <span className="px-1 text-gray-400">·</span>
                <button
                  type="button"
                  onClick={followAuthor}
                  disabled={followBusy}
                  className="font-semibold text-[#1877f2] disabled:opacity-50"
                >
                  {followBusy ? discoverText('following') : discoverText('follow')}
                </button>
              </>
            ) : null}
          </div>
          {followError ? <div className="mt-1 text-[11px] text-red-600">{followError}</div> : null}
          <div className="mt-0.5 flex flex-wrap items-center gap-1 text-[11px] text-gray-500 dark:text-[var(--shadow-text-tertiary)]">
            {updateLabel ? <span>{updateLabel} Last Update</span> : null}
            {updateLabel ? <span>·</span> : null}
            <i className="fa-solid fa-earth-americas text-[10px]" aria-hidden="true" />
            <span>Ad</span>
          </div>
        </div>
        <button type="button" onClick={() => onMore?.(option)} aria-label={discoverText('sponsoredOptions')}
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-gray-500 hover:bg-gray-100 dark:hover:bg-white/10">
          <i className="fa-solid fa-ellipsis" aria-hidden="true" />
        </button>
      </header>
      
{description ? (
  <div className="px-4 pb-3">
    <AuthorDiscoverPostText
      text={description}
      className="text-[14px] leading-[1.55] text-[#111827] dark:text-[var(--shadow-text-primary)]"
    />
  </div>
) : null}

      <button type="button" onClick={openFirstEpisode} disabled={firstEpisodeOpening} aria-busy={firstEpisodeOpening} aria-label={`${discoverText('readStory')}: ${ad.title || ''}`} className="block w-full cursor-pointer text-left disabled:cursor-wait">
        <div className="relative aspect-video overflow-hidden bg-gray-100 dark:bg-white/5">
          {ad.preview_image_url || ad.cover_url ? (
            <img src={ad.preview_image_url || ad.cover_url} alt={ad.title || ''} loading="lazy" decoding="async" className="h-full w-full object-cover" />
          ) : (
            <div className="flex h-full items-center justify-center text-gray-400"><i className="fa-solid fa-book-open text-3xl" /></div>
          )}
          {badge ? (
            <span className={`absolute left-3 top-3 rounded-md px-2.5 py-1 text-[11px] font-extrabold text-white shadow-sm ${badge === 'new' ? 'bg-[#16a34a]' : badge === 'end' ? 'bg-[#64748b]' : 'bg-[#2563eb]'}`}>
              {badge === 'new' ? 'NEW' : badge === 'end' ? 'END' : 'UP'}
            </span>
          ) : null}
        </div>
        <div className="flex items-center gap-3 bg-white px-4 py-3 dark:bg-[var(--shadow-bg-surface)]">
          <div className="min-w-0 flex-1">
            <div className="line-clamp-2 text-[15px] font-semibold leading-5">{ad.title}</div>
            <div className="mt-2 flex items-center gap-3 text-[12px] text-gray-500 dark:text-[var(--shadow-text-tertiary)]">
              <span className="inline-flex items-center gap-1.5">
                
<i className="fas fa-list-ul shrink-0 text-[11px] opacity-80" aria-hidden="true" />

                {Number(ad.episode_count || 0)} Episodes
              </span>
              <span className="inline-flex items-center gap-1"><span className="text-[#EF4444]"><FireSolidIcon /></span>{Number(ad.total_likes || 0).toLocaleString()}</span>
            </div>
            {genre || tags.length ? (
              
<div className="mt-2 flex flex-wrap gap-2">
  {genre ? <span className="shrink-0 rounded-full bg-[var(--shadow-bg-soft)] px-4 py-2 text-[12px] font-medium text-[var(--shadow-text-primary)]">{genre}</span> : null}
  {tags.map((tag) => <span key={tag} className="shrink-0 rounded-full bg-[var(--shadow-bg-soft)] px-4 py-2 text-[12px] font-medium text-[var(--shadow-text-primary)]">{tag}</span>)}
</div>

            ) : null}
          </div>
        </div>
      </button>
      {firstEpisodeOpening ? (
        <div className="px-4 pb-3 text-[12px] text-gray-500" role="status">
          <i className="fa-solid fa-circle-notch mr-2 animate-spin" aria-hidden="true" />
          {discoverText('loading')}
        </div>
      ) : null}
      {firstEpisodeError ? (
        <p className="px-4 pb-3 text-[12px] text-red-600" role="alert">
          {firstEpisodeError}
        </p>
      ) : null}
    </article>
  )
}

function AdsCard({
  item,
  onMore,
  onHide,
  onStorySaleStatusChanged,
  onImpression,
}) {
  const navigate = useNavigate()
  const token = getAuthToken()
  const adElementRef = useRef(null)
  const onImpressionRef = useRef(onImpression)
  onImpressionRef.current = onImpression

  useEffect(() => {
    const element = adElementRef.current
    if (!element || !item?.id || typeof IntersectionObserver === 'undefined') return undefined

    let exposureTimer = null
    let recorded = false
    let inViewport = false
    const clearExposureTimer = () => {
      if (exposureTimer !== null) window.clearTimeout(exposureTimer)
      exposureTimer = null
    }
    const scheduleExposure = () => {
      if (recorded || !inViewport || document.visibilityState !== 'visible' || exposureTimer !== null) return
      exposureTimer = window.setTimeout(() => {
        exposureTimer = null
        if (!inViewport || document.visibilityState !== 'visible') return
        recorded = true
        onImpressionRef.current?.(item)
        observer.disconnect()
      }, 900)
    }
    const observer = new IntersectionObserver((entries) => {
      const entry = entries[0]
      inViewport = Boolean(entry?.isIntersecting && entry.intersectionRatio >= 0.35)
      if (!inViewport) clearExposureTimer()
      else scheduleExposure()
    }, { threshold: [0, 0.35, 0.75] })

    observer.observe(element)
    const handleVisibilityChange = () => {
      if (document.visibilityState !== 'visible') clearExposureTimer()
      else scheduleExposure()
    }
    document.addEventListener('visibilitychange', handleVisibilityChange)
    return () => {
      clearExposureTimer()
      observer.disconnect()
      document.removeEventListener('visibilitychange', handleVisibilityChange)
    }
  }, [item?.id, item?.visibility_version])

  const isStorySale =
    item?.promotion_type === 'story_sale' &&
    Boolean(item?.story_id)
  const storyUrl = `/story/${item?.story_id || ''}`
  const destination = isStorySale
    ? storyUrl
    : item.link_url || '/shop'

  const [captionExpanded, setCaptionExpanded] =
    useState(false)
  const saleStatusLoaded = Boolean(
  item?.story_sale_status_loaded
)

const [saleStatus, setSaleStatus] =
  useState(
    item?.story_sale_status || null
  )
  const [statusLoading, setStatusLoading] =
    useState(false)
  const [purchaseBusy, setPurchaseBusy] =
    useState(false)
  const [confirmOpen, setConfirmOpen] =
    useState(false)
  const [message, setMessage] =
    useState('')
  const [errorMessage, setErrorMessage] =
    useState('')

  const description = String(item.description || '')
  const hasMoreDescription =
    description.length > 110

  const originalPrice = Number(
    saleStatus?.price?.original ??
      item?.original_price_diamonds ??
      0
  )
  const salePrice = Number(
    saleStatus?.price?.sale ??
      item?.sale_price_diamonds ??
      0
  )
  const walletBalance = Number(
    saleStatus?.wallet?.diamond_balance ?? 0
  )
  const owned = Boolean(saleStatus?.owned)
  const insufficientDiamonds = Boolean(
    token &&
      saleStatus &&
      walletBalance < salePrice
  )

  const discountPercent =
    originalPrice > 0 &&
    salePrice > 0 &&
    salePrice <= originalPrice
      ? Math.round(
          ((originalPrice - salePrice) /
            originalPrice) *
            100
        )
      : 0

  useEffect(() => {
    if (saleStatusLoaded) {
  setSaleStatus(
    item?.story_sale_status || null
  )
  setStatusLoading(false)
  return undefined
}
    if (!isStorySale || !token || !item?.id) {
      setSaleStatus(null)
      setStatusLoading(false)
      return undefined
    }

    let active = true
    const controller = new AbortController()

    async function loadSaleStatus() {
      try {
        setStatusLoading(true)
        setErrorMessage('')

        const response = await discoverFetch(
          `${API_BASE_URL}/api/shadow-mall/promotions/${encodeURIComponent(
            item.id
          )}/story-sale/status`,
          {
            headers: {
              Authorization: `Bearer ${token}`,
            },
            cache: 'no-store',
            signal: controller.signal,
          },
          'mount'
        )
        const data = await response
          .json()
          .catch(() => ({}))

        if (!response.ok || data.ok === false) {
          throw new Error(
            data.message ||
              discoverText('failedPurchaseStatus')
          )
        }

        if (active) {
          setSaleStatus(data)
        }
      } catch (error) {
        if (
          active &&
          error.name !== 'AbortError'
        ) {
          setErrorMessage(
            error.message ||
              discoverText('failedPurchaseStatus')
          )
        }
      } finally {
        if (active) {
          setStatusLoading(false)
        }
      }
    }

    loadSaleStatus()

    return () => {
      active = false
      controller.abort()
    }
  }, [
  isStorySale,
  item?.id,
  item?.story_sale_status,
  saleStatusLoaded,
  token,
])

  useEffect(() => {
    if (!confirmOpen) return undefined

    const previousOverflow =
      document.body.style.overflow
    document.body.style.overflow = 'hidden'

    return () => {
      document.body.style.overflow =
        previousOverflow
    }
  }, [confirmOpen])

  function openLogin() {
    navigate('/login')
  }

  function openTopUp() {
    navigate('/shop/mall/purchase')
  }

  function handleStoryAction() {
    setMessage('')
    setErrorMessage('')

    if (!token) {
      openLogin()
      return
    }

    if (owned) {
      navigate(
        saleStatus?.story_url || storyUrl
      )
      return
    }

    if (insufficientDiamonds) {
      openTopUp()
      return
    }

    setConfirmOpen(true)
  }

  async function confirmPurchase() {
    if (
      purchaseBusy ||
      !token ||
      !item?.id
    ) {
      return
    }

    try {
      setPurchaseBusy(true)
      setMessage('')
      setErrorMessage('')

      const response = await discoverFetch(
        `${API_BASE_URL}/api/shadow-mall/promotions/${encodeURIComponent(
          item.id
        )}/story-sale/purchase`,
        {
          method: 'POST',
          headers: {
            'Content-Type':
              'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({}),
        },
        'user_action'
      )
      const data = await response
        .json()
        .catch(() => ({}))

      if (
        response.status === 401 ||
        data.code === 'LOGIN_REQUIRED'
      ) {
        setConfirmOpen(false)
        openLogin()
        return
      }

      if (
        response.status === 402 ||
        data.code ===
          'INSUFFICIENT_DIAMONDS'
      ) {
        setConfirmOpen(false)
        setSaleStatus((current) => ({
          ...(current || {}),
          wallet:
            data.wallet ||
            current?.wallet ||
            null,
        }))
        setErrorMessage(
          `You need ${Number(
            data.need || 0
          )} more Diamonds.`
        )
        return
      }

      if (!response.ok || data.ok === false) {
        throw new Error(
          data.message ||
            discoverText('failedPurchase')
        )
      }

      setConfirmOpen(false)

      const nextSaleStatus = {
        ...(saleStatus || {}),
        owned: true,
        purchased: !data.already_owned,
        button_state: 'read',
        story_url:
          data.story_url ||
          saleStatus?.story_url ||
          storyUrl,
        purchase: {
          id: data.purchase_id || null,
          paid_price_diamonds:
            data.paid_price_diamonds ||
            salePrice,
        },
        wallet:
          data.wallet ||
          saleStatus?.wallet ||
          null,
      }

      setSaleStatus(nextSaleStatus)
      onStorySaleStatusChanged?.(
        item.id,
        nextSaleStatus
      )
      setMessage(
        data.already_owned
          ? discoverText('alreadyOwned')
          : discoverText('purchaseSuccess')
      )

      window.dispatchEvent(
        new CustomEvent(
          'shadow-wallet-updated',
          {
            detail: data.wallet || null,
          }
        )
      )
    } catch (error) {
      setErrorMessage(
        error.message ||
          discoverText('failedPurchase')
      )
    } finally {
      setPurchaseBusy(false)
    }
  }

  return (
    <>
      <article
        ref={adElementRef}
        id={`shadow-mall-promotion-${item.id}`}
        className="overflow-hidden bg-white dark:bg-[var(--shadow-bg-surface)] ring-1 ring-gray-100 dark:ring-[var(--shadow-border)] sm:rounded-[12px]"
      >
        <div className="flex items-center gap-3 px-4 py-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#111827] text-white">
            {item.profile_image_url ? (
              <img
                src={item.profile_image_url}
                alt={
                  item.sponsor ||
                  'Shadow Mall'
                }
                className="h-full w-full object-cover"
                loading="lazy"
                decoding="async"
              />
            ) : (
              <i className="fa-solid fa-store text-[14px]" />
            )}
          </div>

          <div className="min-w-0 flex-1">
            <div className="truncate text-[14px] font-semibold text-[#111827] dark:text-[var(--shadow-text-primary)]">
              {item.sponsor || 'Shadow Mall'}
            </div>

            <div className="mt-0.5 flex items-center gap-1 text-[11px] font-normal text-gray-400 dark:text-[var(--shadow-text-tertiary)]">
              <span>{discoverText('ad')}</span>
              <span>·</span>
              <i className="fa-solid fa-earth-americas text-[10px]" />
            </div>
          </div>

          <button
            type="button"
            onClick={() => onMore?.(item)}
            className="flex h-8 w-8 items-center justify-center rounded-full text-gray-400 dark:text-[var(--shadow-text-tertiary)] active:bg-gray-100"
            aria-label={discoverText('sponsoredOptions')}
          >
            <i className="fa-solid fa-ellipsis text-[13px]" />
          </button>

          <button
            type="button"
            onClick={() => onHide?.(item)}
            className="flex h-8 w-8 items-center justify-center rounded-full text-gray-400 dark:text-[var(--shadow-text-tertiary)] active:bg-gray-100"
            aria-label={discoverText('hidePromotion')}
          >
            <i className="fa-solid fa-xmark text-[16px]" />
          </button>
        </div>

        {item.title || description ? (
          <div className="px-4 pb-3 text-[13px] font-normal leading-5 text-[#111827] dark:text-[var(--shadow-text-primary)]">
            {item.title ? (
              <span className="font-semibold">
                {item.title}
              </span>
            ) : null}

            {description ? (
              <>
                {item.title ? (
                  <span> · </span>
                ) : null}

                <span
  onClick={() => hasMoreDescription && setCaptionExpanded((v) => !v)}
  className={hasMoreDescription ? 'cursor-pointer' : ''}
>
                  {captionExpanded ||
                  !hasMoreDescription
                    ? description
                    : `${description
                        .slice(0, 110)
                        .trim()}...`}
                </span>

                {hasMoreDescription && !captionExpanded ? (
                  <button
                    type="button"
                    onClick={() =>
                      setCaptionExpanded(
                        (current) => !current
                      )
                    }
                    className="ml-1 font-semibold text-gray-500 dark:text-[var(--shadow-text-secondary)]"
                  >
                    {discoverText('moreCaption')}
                  </button>
                ) : null}
              </>
            ) : null}
          </div>
        ) : null}

        <PromotionLink
          to={destination}
          className="block"
        >
          <div className="relative aspect-square w-full overflow-hidden bg-[#111827]">
            {item.image_url ? (
              <img
                src={item.image_url}
                alt={
                  item.title ||
                  item.sponsor ||
                  discoverText('promotionAlt')
                }
                className="h-full w-full object-cover"
                loading="lazy"
                decoding="async"
              />
            ) : (
              <>
                <div className="absolute inset-0 bg-gradient-to-br from-[#111827] via-[#4c1d95] to-[#f59e0b]" />
                <div className="absolute -right-16 -top-14 h-48 w-48 rounded-full bg-white/10" />
                <div className="absolute -bottom-20 -left-14 h-56 w-56 rounded-full bg-black/20" />

                <div className="absolute inset-x-5 bottom-6">
                  <div className="max-w-[360px] text-[25px] font-black leading-[1.16] text-white">
                    {item.title}
                  </div>

                  <div className="mt-3 max-w-[390px] text-[13px] font-medium leading-5 text-white/80">
                    {item.description}
                  </div>
                </div>
              </>
            )}
          </div>
        </PromotionLink>

        {isStorySale ? (
          <div className="border-b border-gray-100 dark:border-[var(--shadow-border)] bg-white dark:bg-[var(--shadow-bg-surface)] px-4 py-3">
            <div className="flex min-h-[48px] items-center justify-between gap-3">
              <div className="min-w-0 flex-1">
                <div className="flex min-w-0 items-center gap-2">
                  <span className="truncate text-[14px] font-semibold text-[#111827] dark:text-[var(--shadow-text-primary)]">
                    {item.sponsor ||
                      'Shadow Mall'}
                  </span>

                  {discountPercent > 0 ? (
                    <span className="shrink-0 text-[10px] font-black text-[#dc2626]">
                      -{discountPercent}% {discoverText('off')}
                    </span>
                  ) : null}
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-2.5">
                <div className="flex items-center gap-1.5">
                  {originalPrice >
                  salePrice ? (
                    <DiamondPrice
                      value={originalPrice}
                      oldPrice
                    />
                  ) : null}

                  <DiamondPrice
                    value={salePrice}
                  />
                </div>

                <button
  type="button"
  data-discover-promotion-action="true"
  disabled={
    statusLoading ||
    purchaseBusy
  }
  onClick={handleStoryAction}
                  className="flex h-9 shrink-0 items-center justify-center rounded-[8px] bg-[#111827] px-3.5 text-[12px] font-bold text-white active:bg-black disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {statusLoading
                    ? discoverText('checking')
                    : owned
                      ? discoverText('readStory')
                      : insufficientDiamonds
                        ? discoverText('topUp')
                        : discoverText('buyNow')}
                </button>
              </div>
            </div>

            {message ? (
              <div className="mt-2 text-[11px] font-semibold text-[#15803d]">
                {message}
              </div>
            ) : null}

            {errorMessage ? (
              <div className="mt-2 flex items-center justify-between gap-3 text-[11px] font-semibold text-[#dc2626]">
                <span>{errorMessage}</span>

                {insufficientDiamonds ? (
                  <button
                    type="button"
                    onClick={openTopUp}
                    className="shrink-0 font-black text-[#111827] dark:text-[var(--shadow-text-primary)]"
                  >
                    {discoverText('topUp')}
                  </button>
                ) : null}
              </div>
            ) : null}
          </div>
        ) : (
          <div className="flex min-h-[58px] items-center justify-between gap-4 px-4 py-2.5">
            <div className="min-w-0 flex-1 truncate text-[14px] font-semibold text-[#111827] dark:text-[var(--shadow-text-primary)]">
              {item.sponsor || 'Shadow Mall'}
            </div>

            <PromotionLink
              to={destination}
              className="flex h-9 shrink-0 items-center justify-center rounded-[8px] bg-[#eef0f4] px-4 text-[12px] font-semibold text-[#111827] dark:bg-[var(--shadow-bg-elevated)] dark:text-[var(--shadow-text-primary)] active:bg-[#e5e7eb]"
            >
              {item.button_text ||
                item.cta ||
                discoverText('shopNow')}
            </PromotionLink>
          </div>
        )}

        <ShadowMallPromotionSocial
          promotion={item}
        />
      </article>

      {confirmOpen ? (
        <div
          className="fixed inset-0 z-[1000000] flex items-end justify-center bg-black/45 sm:items-center sm:p-5"
          role="dialog"
          aria-modal="true"
          aria-label={discoverText('confirmStoryPurchase')}
        >
          <button
            type="button"
            aria-label={discoverText('closePurchase')}
            className="absolute inset-0"
            onClick={() =>
              !purchaseBusy &&
              setConfirmOpen(false)
            }
          />

          <section className="relative z-10 w-full max-w-[420px] rounded-t-[22px] bg-white dark:bg-[var(--shadow-bg-surface)] p-5 shadow-2xl sm:rounded-[22px]">
            <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-gray-200 dark:bg-[var(--shadow-bg-elevated)] sm:hidden" />

            <h2 className="m-0 text-[18px] font-black text-[#111827] dark:text-[var(--shadow-text-primary)]">
              {discoverText('confirmPurchase')}
            </h2>

            <p className="mt-2 text-[13px] font-medium leading-5 text-gray-500 dark:text-[var(--shadow-text-secondary)]">
              {discoverText('purchasePrefix')}{' '}
              <span className="font-bold text-[#111827] dark:text-[var(--shadow-text-primary)]">
                {item.title || discoverText('thisStory')}
              </span>{' '}
              {discoverText('purchaseSuffix')}
            </p>

            <div className="mt-4 rounded-[16px] bg-[#f8fafc] p-4 dark:bg-[var(--shadow-bg-elevated)] ring-1 ring-gray-100 dark:ring-[var(--shadow-border)]">
              <div className="flex items-center justify-between gap-4">
                <span className="text-[12px] font-semibold text-gray-500 dark:text-[var(--shadow-text-secondary)]">
                  {discoverText('price')}
                </span>

                <DiamondPrice
                  value={salePrice}
                />
              </div>

              {saleStatus ? (
                <div className="mt-3 flex items-center justify-between gap-4 border-t border-gray-200 dark:border-[var(--shadow-border)] pt-3">
                  <span className="text-[12px] font-semibold text-gray-500 dark:text-[var(--shadow-text-secondary)]">
                    {discoverText('balance')}
                  </span>

                  <DiamondPrice
                    value={walletBalance}
                  />
                </div>
              ) : null}
            </div>

            <div className="mt-5 grid grid-cols-2 gap-3">
              <button
                type="button"
                disabled={purchaseBusy}
                onClick={() =>
                  setConfirmOpen(false)
                }
                className="h-11 rounded-[12px] border border-gray-200 dark:border-[var(--shadow-border)] bg-white dark:bg-[var(--shadow-bg-surface)] text-[13px] font-bold text-[#111827] dark:text-[var(--shadow-text-primary)] disabled:opacity-60"
              >
                {discoverText('cancel')}
              </button>

              <button
                type="button"
                disabled={purchaseBusy}
                onClick={confirmPurchase}
                className="h-11 rounded-[12px] bg-[#111827] text-[13px] font-bold text-white active:bg-black disabled:opacity-60"
              >
                {purchaseBusy
                  ? discoverText('purchasing')
                  : discoverText('confirm')}
              </button>
            </div>
          </section>
        </div>
      ) : null}
    </>
  )
}



function applyAuthorPostLocalState(
  posts,
  postOverrides,
  followOverrides
) {
  return filterAuthorPostsByLocalPreferences(
    Array.isArray(posts) ? posts : []
  ).map((post) => {
    const postId = String(
      post?.id || ''
    )

    const override =
      postOverrides.get(postId) || null

    let nextPost = override
      ? {
          ...post,
          ...override,
          author_page: {
            ...(post.author_page || {}),
            ...(override.author_page || {}),
          },
        }
      : post

    const authorId = String(
      nextPost?.author_page?.id || ''
    )

    if (
      authorId &&
      followOverrides.has(authorId)
    ) {
      const isFollowing = Boolean(
        followOverrides.get(authorId)
      )

      nextPost = {
        ...nextPost,
        is_following: isFollowing,
        author_page: {
          ...(nextPost.author_page || {}),
          is_following: isFollowing,
        },
      }
    }

    return nextPost
  })
}

function mergeReaderPostOverride(
  post,
  override
) {
  if (!override) return post

  return {
    ...(post || {}),
    ...override,
    user: {
      ...(post?.user || {}),
      ...(override?.user || {}),
    },
  }
}

function applyReaderPostLocalState(
  posts,
  postOverrides,
  hiddenIds,
  localOrder
) {
  const result = []
  const seen = new Set()

  function append(post) {
    const id = String(
      post?.id || ''
    )

    if (
      !id ||
      seen.has(id) ||
      hiddenIds.has(id)
    ) {
      return
    }

    const override =
      postOverrides.get(id) || null

    result.push(
      mergeReaderPostOverride(
        post,
        override
      )
    )
    seen.add(id)
  }

  for (const id of localOrder) {
    const override =
      postOverrides.get(String(id))

    if (override) {
      append(override)
    }
  }

  for (
    const post of
      Array.isArray(posts) ? posts : []
  ) {
    append(post)
  }

  return result
}

function countAuthorPostComments(comments = []) {
  return comments.reduce(
    (total, comment) =>
      total +
      1 +
      countAuthorPostComments(
        Array.isArray(comment?.replies) ? comment.replies : []
      ),
    0
  )
}

function DeferredDiscoverSection({
  children,
}) {
  const markerRef = useRef(null)
  const [ready, setReady] =
    useState(false)

  useEffect(() => {
    if (ready) return undefined

    const element = markerRef.current

    if (!element) return undefined

    if (
      typeof IntersectionObserver ===
      'undefined'
    ) {
      setReady(true)
      return undefined
    }

    const observer =
      new IntersectionObserver(
        (entries) => {
          if (
            entries.some(
              (entry) =>
                entry.isIntersecting
            )
          ) {
            setReady(true)
            observer.disconnect()
          }
        },
        {
          rootMargin: '500px 0px',
          threshold: 0.01,
        }
      )

    observer.observe(element)

    return () => observer.disconnect()
  }, [ready])

  return (
    <div
      ref={markerRef}
      className="min-h-px"
    >
      {ready ? children : null}
    </div>
  )
}

function ShadowMallAdsLoadTrigger({ enabled, count, onLoadMore }) {
  const elementRef = useRef(null)
  const callbackRef = useRef(onLoadMore)
  callbackRef.current = onLoadMore

  useEffect(() => {
    const element = elementRef.current
    if (!enabled || !element) return undefined
    if (typeof IntersectionObserver === 'undefined') return undefined
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        callbackRef.current?.()
      }
    }, { rootMargin: '400px 0px', threshold: 0 })
    observer.observe(element)
    return () => observer.disconnect()
  }, [enabled, count])

  return enabled ? <div ref={elementRef} className="h-px w-full" /> : null
}

export default function DiscoverPage() {
  useDisplayTranslation()
  const storyLanguage = useStoryLanguageId()
  const location = useLocation()
  const discoverLocationKey = location.state?.backgroundLocation?.pathname === '/discover'
    ? location.state.backgroundLocation.key || location.key
    : location.key
  const [barsHidden, setBarsHidden] = useState(false)
  const distributionRootRef = useRef(null)
const [reservedStoryIds, setReservedStoryIds] = useState([])

useEffect(() => {
  const root = distributionRootRef.current
  if (!root) return

  let timer = null

  function collectStoryIds() {
    const ids = new Set()

    for (const card of root.querySelectorAll(
      '[data-story-id], a[href]'
    )) {
      if (
        card.closest('[data-distribution-exclude]')
      ) continue

      const directId = card.getAttribute('data-story-id')

      if (directId) {
        ids.add(directId)
      } else if (card.tagName === 'A') {
        try {
          const url = new URL(
            card.href,
            window.location.origin
          )

          if (
            url.origin !== window.location.origin
          ) continue

          const match = url.pathname.match(
            /^\/story\/([^/]+)\/?$/
          )

          if (match?.[1]) {
            ids.add(decodeURIComponent(match[1]))
          }
        } catch {}
      }

      if (ids.size >= 1000) break
    }

    const next = [...ids].sort()

    setReservedStoryIds((previous) =>
      previous.length === next.length &&
      previous.every((id, index) => id === next[index])
        ? previous
        : next
    )
  }

  const observer = new MutationObserver((records) => {
    const relevant = records.some((record) => {
      const element =
        record.target instanceof Element
          ? record.target
          : record.target.parentElement

      return !element?.closest(
        '[data-distribution-exclude]'
      )
    })

    if (!relevant || timer !== null) return

    timer = window.setTimeout(() => {
      timer = null
      collectStoryIds()
    }, 300)
  })

  observer.observe(root, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ['href', 'data-story-id'],
  })

  collectStoryIds()

  return () => {
    observer.disconnect()

    if (timer !== null) {
      window.clearTimeout(timer)
    }
  }
}, [])
  const lastScrollYRef = useRef(0)
  const discoverScrollYRef = useRef(0)
  const discoverRestoringScrollRef = useRef(false)
    const [token, setToken] = useState(getAuthToken)
  const returningFeedSnapshot = useMemo(
    () => readReturningDiscoverSnapshot(token, discoverLocationKey),
    [token, discoverLocationKey]
  )
  const [hiddenWords, setHiddenWords] = useState([])

  useEffect(() => {
    let active = true
    setHiddenWords([])

    if (!token) return () => { active = false }

    const refresh = () => {
      getReaderHiddenWords()
        .then((words) => {
          if (active) setHiddenWords(words)
        })
        .catch(() => {
          if (active) setHiddenWords([])
        })
    }

    refresh()
    const unsubscribe = subscribeReaderHiddenWords(refresh)

    return () => {
      active = false
      unsubscribe()
    }
  }, [token])

  useEffect(() => {
    const updateToken = () => {
      const next = getAuthToken()
      setToken((previous) => previous === next ? previous : next)
    }
    window.addEventListener('storage', updateToken)
    window.addEventListener('focus', updateToken)
    window.addEventListener('pageshow', updateToken)
    window.addEventListener('shadow:auth-changed', updateToken)
    document.addEventListener('visibilitychange', updateToken)
    return () => {
      window.removeEventListener('storage', updateToken)
      window.removeEventListener('focus', updateToken)
      window.removeEventListener('pageshow', updateToken)
      window.removeEventListener('shadow:auth-changed', updateToken)
      document.removeEventListener('visibilitychange', updateToken)
    }
  }, [])

  const [realPosts, setRealPosts] = useState(() => returningFeedSnapshot?.realPosts || [])
  const [boostPosts, setBoostPosts] = useState(() => returningFeedSnapshot?.boostPosts || [])
  const [boostBooks, setBoostBooks] = useState(() => returningFeedSnapshot?.boostBooks || [])
  const [realPostsCursor, setRealPostsCursor] = useState(() => returningFeedSnapshot?.realPostsCursor || null)
  const [realPostsHasMore, setRealPostsHasMore] = useState(() => Boolean(returningFeedSnapshot?.realPostsHasMore))
  const [realPostsLoading, setRealPostsLoading] = useState(() => !returningFeedSnapshot)
  const [realPostsLoadingMore, setRealPostsLoadingMore] = useState(false)
  const [realPostsError, setRealPostsError] = useState('')
  const [readerPosts, setReaderPosts] = useState(() => returningFeedSnapshot?.readerPosts || [])
  const [readerPostsLoading, setReaderPostsLoading] = useState(() => !returningFeedSnapshot)
  const [readerPostsError, setReaderPostsError] = useState('')
  const [shadowMallPromotions, setShadowMallPromotions] = useState([])
  const shadowMallPromotionsRef =
    useRef([])
  const shadowMallAdHistoryRef = useRef(null)
  const shadowMallAdIdentityRef = useRef(token)
  const shadowMallAdsSeenThisVisitRef = useRef(new Set())
  const shadowMallAdLoadMoreRef = useRef(null)
  const [shadowMallAdPagination, setShadowMallAdPagination] = useState({
    hasNext: false,
    nextPage: 1,
  })

  const [discoverAdControl, setDiscoverAdControl] = useState(() => returningFeedSnapshot?.discoverAdControl || null)
  const [autoHiddenRevision, setAutoHiddenRevision] = useState(0)
  const [autoFollowedAuthorIds, setAutoFollowedAuthorIds] = useState(() => new Set())

  useEffect(() => {
    setAutoFollowedAuthorIds(new Set())
  }, [token])

useEffect(() => {
  let alive = true
  let pending = false
  let checkedAt = 0
  let boundaryTimer = null

  async function syncAdControl(force = false, trigger = 'unknown') {
    if (!alive || pending || document.hidden || (!force && Date.now() - checkedAt < 60000)) return
    pending = true
    checkedAt = Date.now()
    try {
      const response = await discoverFetch(`${API_BASE_URL}/api/shadow-mall/ad-control`, { cache: 'no-store' }, trigger)
      const data = await response.json().catch(() => ({}))
      if (!response.ok || data.ok !== true || !['manual', 'auto'].includes(data.mode)) {
        throw new Error('Invalid Ad control response')
      }
      if (!alive) return
      const next = {
        mode: data.mode,
        day: data.day || '',
        slot_key: data.slot_key || data.day || '',
        next_refresh_at: data.next_refresh_at || null,
        ads: Array.isArray(data.ads) ? data.ads.slice(0, 10) : [],
      }
      setDiscoverAdControl((previous) => {
        if (previous?.mode === next.mode && previous?.slot_key === next.slot_key &&
            JSON.stringify(previous?.ads || []) === JSON.stringify(next.ads)) return previous
        return next
      })

      if (boundaryTimer !== null) window.clearTimeout(boundaryTimer)
      boundaryTimer = null
      const nextTime = Date.parse(next.next_refresh_at || '')
      if (next.mode === 'auto' && Number.isFinite(nextTime)) {
        // Spread refreshes across clients, but never retry in a one-second
        // loop if the browser clock is ahead of the backend clock.
        const remaining = nextTime - Date.now()
        const jitter = Math.floor(Math.random() * 20000)
        const delay = remaining > 0
          ? remaining + 1000 + jitter
          : 60000 + jitter
        boundaryTimer = window.setTimeout(() => { void syncAdControl(true, 'timer') }, delay)
      }
    } catch {
      if (alive) setDiscoverAdControl(null)
    } finally {
      pending = false
    }
  }

  void syncAdControl(false, 'mount')
  const timer = window.setInterval(() => { void syncAdControl(false, 'timer') }, 5 * 60 * 1000)
  const refresh = (trigger) => { if (!document.hidden) void syncAdControl(false, trigger) }
  const onFocus = () => refresh('focus')
  const onVisibilityChange = () => refresh('visibility')
  window.addEventListener('focus', onFocus)
  document.addEventListener('visibilitychange', onVisibilityChange)
  return () => {
    alive = false
    window.clearInterval(timer)
    if (boundaryTimer !== null) window.clearTimeout(boundaryTimer)
    window.removeEventListener('focus', onFocus)
    document.removeEventListener('visibilitychange', onVisibilityChange)
  }
}, [])
  
  if (shadowMallAdHistoryRef.current === null || shadowMallAdIdentityRef.current !== token) {
    shadowMallAdIdentityRef.current = token
    shadowMallAdHistoryRef.current = readShadowMallAdRotationHistory(token)
    shadowMallAdsSeenThisVisitRef.current = new Set()
  }

  function handleShadowMallAdImpression(promotion) {
    const id = getShadowMallAdRotationId(promotion)
    if (!id || shadowMallAdsSeenThisVisitRef.current.has(id)) return
    shadowMallAdsSeenThisVisitRef.current.add(id)
    markShadowMallAdViewed(token, promotion)
  }

  const authorFeedCacheReadyRef = useRef(false)
  const readerFeedCacheReadyRef = useRef(false)
  const authorFeedCacheSignatureRef = useRef('')
  const readerFeedCacheSignatureRef = useRef('')
  const authorFeedVersionRef = useRef(null)
  const readerFeedVersionRef = useRef(null)
  const authorPostOverridesRef =
    useRef(new Map())
  const authorFollowOverridesRef =
    useRef(new Map())
  const readerPostOverridesRef =
    useRef(new Map())
  const hiddenReaderPostIdsRef =
    useRef(new Set())
  const localReaderPostOrderRef =
    useRef([])

  useEffect(() => {
    shadowMallPromotionsRef.current =
      shadowMallPromotions
  }, [shadowMallPromotions])

  const uniqueShadowMallPromotions = useMemo(() => {
    const seenIds = new Set()

    const unique = shadowMallPromotions.filter((promotion) => {
      const promotionId = String(
        promotion?.id ?? ''
      ).trim()

      if (!promotionId || seenIds.has(promotionId)) {
        return false
      }

      seenIds.add(promotionId)
      return true
    })

    return unique
  }, [shadowMallPromotions])

  const [sharedSmartAdVersion, setSharedSmartAdVersion] = useState(null)
  useEffect(() => {
    if (discoverAdControl?.mode !== 'auto') {
      setSharedSmartAdVersion(null)
      return undefined
    }
    let alive = true
    const accept = (data) => {
      if (alive && data?.ok === true) setSharedSmartAdVersion(data)
    }
    void getSmartAdVersion().then(accept).catch(() => {
      if (alive) setSharedSmartAdVersion(null)
    })
    const stop = watchSmartAdVersion((next) => accept(next), { intervalMs: 60000 })
    return () => { alive = false; stop() }
  }, [discoverAdControl?.mode])

  const autoAdSlotKey = sharedSmartAdVersion?.slot_key || discoverAdControl?.slot_key || discoverAdControl?.day || ''
  const smartAdScope = `${getShadowMallAdRotationStorageKey(token)}:${storyLanguage}`
  const smartAdVisitKey = `${smartAdScope}:${location.key}`
  const [smartAdTailState, setSmartAdTailState] = useState(() => ({
    visitKey: smartAdVisitKey,
    shown: readSmartAdTailShown(smartAdVisitKey),
  }))
  const smartAdTailShown = smartAdTailState.visitKey === smartAdVisitKey
    ? smartAdTailState.shown
    : readSmartAdTailShown(smartAdVisitKey)
  const [smartAdQueueState, setSmartAdQueueState] = useState(null)
  const smartAdQueueRef = useRef(null)
  const smartAdRequestRef = useRef(null)
  const smartAdActiveVisitRef = useRef('')
    const smartAdGenerationRef = useRef(0)

  const [smartAdReadingState, setSmartAdReadingState] = useState({
    visitKey: '',
    rows: new Map(),
  })

  const smartAdReadingReady = smartAdReadingState.visitKey === smartAdVisitKey
  const smartAdReadingRows = smartAdReadingState.rows

  useEffect(() => {
    if (discoverAdControl?.mode !== 'auto' || !sharedSmartAdVersion?.slot_key) return undefined

    let active = true

    void getCachedSmartAdReadingProgress().then((rows) => {
      if (active) setSmartAdReadingState({ visitKey: smartAdVisitKey, rows })
    }).catch(() => {
      if (active) setSmartAdReadingState({ visitKey: smartAdVisitKey, rows: new Map() })
    })

    return () => {
      active = false
    }
  }, [smartAdVisitKey, discoverAdControl?.mode, sharedSmartAdVersion?.slot_key])

  function commitSmartAdQueue(queue) {
    if (smartAdActiveVisitRef.current !== smartAdVisitKey) return
    const next = { ...queue, version: 3, scope: smartAdScope,
      slot_key: autoAdSlotKey,
      catalog_version: Number(sharedSmartAdVersion?.catalog_version || 0),
      locationKey: location.key, visitKey: smartAdVisitKey }
    smartAdQueueRef.current = next
    setSmartAdQueueState(next)
    // Store the 10-story batches and cursor for browser Back without a new
    // Supabase request. Per-reader data never goes to the shared catalog API.
    persistSmartAdQueue(token, next)
  }

  async function loadNextSmartAdBatch() {
    if (smartAdActiveVisitRef.current !== smartAdVisitKey) return
    if (smartAdRequestRef.current?.visitKey === smartAdVisitKey) {
      return smartAdRequestRef.current.promise
    }
    const generation = smartAdGenerationRef.current
    const promise = (async () => {
      for (let step = 0; step < 5; step += 1) {
        if (smartAdActiveVisitRef.current !== smartAdVisitKey || smartAdGenerationRef.current !== generation) return
        const current = smartAdQueueRef.current
        // Generate batches only when requested. Do not stop after 50 batches:
        // larger shared pools can contain thousands of eligible stories.
        if (!current) return
                const result = await createNextSmartAdBatch(
          current,
          token,
          autoAdSlotKey,
          sharedSmartAdVersion.catalog_version,
          smartAdVisitKey,
          smartAdReadingRows,
        )
        if (smartAdActiveVisitRef.current !== smartAdVisitKey || smartAdGenerationRef.current !== generation) return
        if (result.batch.length) {
          commitSmartAdQueue({
            ...current,
            batches: [...current.batches, result.batch],
            cursor: result.cursor,
            atEnd: result.atEnd,
            loopSourceLength: result.loopSourceLength ?? current.loopSourceLength,
            loopOffset: result.loopOffset ?? current.loopOffset,
            loopCatalog: current.atEnd
              ? (current.loopCatalog || current.batches.flat())
              : [...new Map([...(current.loopCatalog || current.batches.flat()), ...result.batch]
                .map((ad) => [String(ad.story_id), ad])).values()].slice(0, 3000),
          })
          return
        }
        if (result.cursor === current.cursor && result.atEnd === current.atEnd) return
        commitSmartAdQueue({ ...current, cursor: result.cursor, atEnd: result.atEnd })
      }
    })().catch((error) => {
      // Keep the existing six-hour fallback visible when the new catalog is
      // unavailable. Never break the whole Discover feed for an Ad failure.
      console.warn('SMART_AUTO_AD_CATALOG_ERROR', error?.message || 'Unavailable')
    }).finally(() => {
      if (smartAdRequestRef.current?.promise === promise) smartAdRequestRef.current = null
    })
    smartAdRequestRef.current = { visitKey: smartAdVisitKey, promise }
    return promise
  }

   useEffect(() => {
    if (discoverAdControl?.mode !== 'auto' || !sharedSmartAdVersion?.slot_key || !smartAdReadingReady) {
      smartAdGenerationRef.current += 1
      smartAdActiveVisitRef.current = ''
      smartAdQueueRef.current = null
      setSmartAdQueueState(null)
      return undefined
    }

    smartAdActiveVisitRef.current = smartAdVisitKey
    smartAdGenerationRef.current += 1
    smartAdRequestRef.current = null

    const stored = readSmartAdQueue(token)

    const validStored = stored?.slot_key === autoAdSlotKey &&
      Number(stored?.catalog_version) === Number(sharedSmartAdVersion.catalog_version)

    const sameVisit = validStored &&
      stored?.locationKey === location.key &&
      stored?.scope === smartAdScope

    const seenIds = new Set(readSmartAdSeen(token, autoAdSlotKey))

    const allowed = (ad) =>
      smartAdCachedStoryPriority(ad, smartAdReadingRows) !== 2

    let batches = validStored
      ? (stored?.batches?.filter(Array.isArray) || [])
          .map((batch) => batch.filter(allowed))
          .filter((batch) => batch.length)
      : []

    if (!sameVisit) {
      batches = batches
        .filter((batch) => !isSmartAdBatchFinished(batch, seenIds, autoAdSlotKey))
        .slice(-1)

      if (batches.length) {
        batches = [
          sortAutoAdsByImpressions(
            batches[0],
            readSmartAdSeen(token, autoAdSlotKey),
          ).sort(
            (a, b) =>
              smartAdCachedStoryPriority(a, smartAdReadingRows) -
              smartAdCachedStoryPriority(b, smartAdReadingRows),
          ),
        ]
      }
    }

    commitSmartAdQueue({
      cursor: validStored && typeof stored?.cursor === 'string'
        ? stored.cursor
        : '0',

      atEnd: validStored && Boolean(stored?.atEnd),

      batches,

      loopCatalog: validStored
        ? (
            Array.isArray(stored?.loopCatalog)
              ? stored.loopCatalog
              : stored.batches.flat()
          ).filter(allowed)
        : [],

      loopOffset: validStored && Number.isSafeInteger(stored?.loopOffset)
        ? stored.loopOffset
        : 0,

      loopSourceLength: validStored && Number.isSafeInteger(stored?.loopSourceLength)
        ? stored.loopSourceLength
        : 0,
    })

    if (
      !batches.length ||
      isSmartAdBatchFinished(batches[batches.length - 1], seenIds, autoAdSlotKey)
    ) {
      void loadNextSmartAdBatch()
    }

    return () => {
      if (smartAdActiveVisitRef.current === smartAdVisitKey) {
        smartAdActiveVisitRef.current = ''
      }
    }
  }, [
    token,
    location.key,
    storyLanguage,
    discoverAdControl?.mode,
    sharedSmartAdVersion?.slot_key,
    sharedSmartAdVersion?.catalog_version,
    smartAdReadingReady,
    smartAdReadingRows,
   ])

  const smartAutoAdBatches = useMemo(() => {
    if (smartAdQueueState?.visitKey !== smartAdVisitKey || discoverAdControl?.mode !== 'auto') return null
    return smartAdQueueState.batches
  }, [smartAdQueueState, smartAdVisitKey, discoverAdControl?.mode])

  const smartAutoAdFlat = useMemo(
    () => smartAutoAdBatches?.flat() || [],
    [smartAutoAdBatches]
  )

  const visibleAutoAds = useMemo(() => {
    if (discoverAdControl?.mode !== 'auto' || !smartAdReadingReady) return []

    if (smartAutoAdBatches?.length) {
      return smartAutoAdBatches[0].filter((ad) =>
        ad?.story_id &&
        !isShadowMallAdHidden(asAutoStoryAdOption(ad, autoAdSlotKey)) &&
        smartAdCachedStoryPriority(ad, smartAdReadingRows) !== 2
      )
    }

    return []
  }, [
    discoverAdControl,
    autoHiddenRevision,
    token,
    autoAdSlotKey,
    smartAutoAdBatches,
    smartAdReadingReady,
    smartAdReadingRows,
  ])

  function getSmartAutoAdForPosition(index) {
    if (!smartAdReadingReady) return null

    if (smartAutoAdBatches?.length) {
      const ad = smartAutoAdFlat[index]

      return ad &&
        !isShadowMallAdHidden(asAutoStoryAdOption(ad, autoAdSlotKey)) &&
        smartAdCachedStoryPriority(ad, smartAdReadingRows) !== 2
          ? ad
          : null
    }

    return visibleAutoAds.length
      ? visibleAutoAds[index % visibleAutoAds.length]
      : null
  }
  function revealMoreSmartAutoAds(readySlots, naturalSlots) {
    if (discoverAdControl?.mode !== 'auto' ||
        smartAdActiveVisitRef.current !== smartAdVisitKey) return
    const remaining = Math.max(0, readySlots - naturalSlots)
    const nextShown = Math.min(remaining, smartAdTailShown + 2)
    if (nextShown <= smartAdTailShown) return
    saveSmartAdTailShown(smartAdVisitKey, nextShown)
    setSmartAdTailState({ visitKey: smartAdVisitKey, shown: nextShown })
  }

  function handleAutoAdImpression(ad) {
    if (!ad?.story_id || !sharedSmartAdVersion?.slot_key) return
    if (!smartAutoAdBatches?.some((batch) => batch.some((item) => item.story_id === ad.story_id))) return
    const alreadySeen = readSmartAdSeen(token, autoAdSlotKey).includes(String(ad.story_id))
    const seen = markSmartAdSeen(token, autoAdSlotKey, ad.story_id)
    if (!alreadySeen) trackDiscoverSmartAdImpression(autoAdSlotKey, ad.story_id)
    const batches = smartAdQueueRef.current?.batches || []
    const last = batches[batches.length - 1]
    if (isSmartAdBatchFinished(last, seen, autoAdSlotKey)) {
      // Append the next ten in advance; NEVER replace already-rendered Ads.
      void loadNextSmartAdBatch()
    }
  }

  function handleAutoAdStoryOpened(ad) {
    // Opening a story is also a genuine impression, even before the 1s timer.
    handleAutoAdImpression(ad)
    recordSmartAdInterest(token, ad)
  }

  // Reuse follow information already in the Discover feed; no per-ad status request.
  const knownAutoAdAuthorStates = useMemo(() => {
    const following = new Set(autoFollowedAuthorIds)
    const owned = new Set()
    for (const post of [...realPosts, ...boostPosts]) {
      const authorId = String(post?.author_page?.id || post?.author_page_id || '')
      if (!authorId) continue
      if (post?.is_following === true || post?.author_page?.is_following === true) following.add(authorId)
      if (post?.is_owner === true || post?.author_page?.is_owner === true) owned.add(authorId)
    }
    return { following, owned }
  }, [realPosts, boostPosts, autoFollowedAuthorIds])

  // One stable position per Ad slot. New batches append after old slots;
  // browser Back restores the same batch and does not shuffle the live feed.
  function renderAutoStoryAdAt(index, keyPrefix) {
    const ad = getSmartAutoAdForPosition(index)
    if (!ad) return null
    return (
      <AutoStoryAdCard
        key={`${keyPrefix}-${smartAdVisitKey}-${index}-${ad.story_id}`}
        ad={ad}
        day={autoAdSlotKey}
        onMore={setAdOptionsItem}
        onImpression={handleAutoAdImpression}
        onStoryOpen={handleAutoAdStoryOpened}
        onFollowChanged={handleAutoAdAuthorFollowed}
        isFollowing={knownAutoAdAuthorStates.following.has(String(ad.author_id || ''))}
        isOwner={knownAutoAdAuthorStates.owned.has(String(ad.author_id || ''))}
      />
    )
  }

  const firstShadowMallPromotion =
    uniqueShadowMallPromotions[0] || null


  const [commentPost, setCommentPost] = useState(null)
  const [optionsPost, setOptionsPost] = useState(null)
  const [adOptionsItem, setAdOptionsItem] = useState(null)
  const commentCountBaseRef = useRef({
    postId: '',
    loadedCount: null,
    serverCount: 0,
  })

  useEffect(() => {
  if (discoverAdControl?.mode !== 'manual') {
    shadowMallAdLoadMoreRef.current = null
    shadowMallPromotionsRef.current = []
    setShadowMallPromotions([])
    setShadowMallAdPagination({ hasNext: false, nextPage: 1 })
    return undefined
  }

  let alive = true
  let loading = false
    let loadingMore = false
    let lastCheckAt = 0
    let activeRevision = null
    let publicPromotions = []
    let nextPage = 1
    let hasNext = false
    const cacheKey = getShadowMallPromotionsCacheKey()

    const isVisibleAd = (promotion) =>
      promotion?.is_active !== false && !isShadowMallAdHidden(promotion)

    function combinePromotions(existing, incoming) {
      const seen = new Set(existing.map((item) => String(item.id)))
      const combined = [...existing]
      for (const item of incoming) {
        const id = String(item?.id ?? '')
        if (!id || seen.has(id)) continue
        seen.add(id)
        combined.push(item)
      }
      return combined
    }

    function updatePagination() {
      if (alive) setShadowMallAdPagination({ hasNext, nextPage })
    }

    async function cachePublicPromotions(revision) {
      await saveHomeCache(
        cacheKey,
        { revision: revision || '', promotions: publicPromotions, nextPage, hasNext },
        { maxAgeMs: DISCOVER_SHADOW_MALL_CACHE_MAX_AGE_MS }
      )
    }

    async function enrichPromotions(promotions, trigger = 'unknown') {
      const visiblePromotions = promotions.filter(isVisibleAd)
      if (!token || !visiblePromotions.length) return visiblePromotions

      const enriched = []
      for (let index = 0; index < visiblePromotions.length; index += 100) {
        const batch = visiblePromotions.slice(index, index + 100)
        const [storyResult, socialResult] = await Promise.allSettled([
          loadShadowMallPrivateStatuses({
            token,
            promotions: batch,
            section: 'discover-promotion-story-sale-statuses',
            maxAgeMs: DISCOVER_SHADOW_MALL_SALE_STATUS_CACHE_MAX_AGE_MS,
            fetcher: fetchShadowMallStorySaleStatuses,
            trigger,
          }),
          loadShadowMallPrivateStatuses({
            token,
            promotions: batch,
            section: 'discover-promotion-social-statuses',
            maxAgeMs: DISCOVER_SHADOW_MALL_SOCIAL_STATUS_CACHE_MAX_AGE_MS,
            fetcher: fetchShadowMallPromotionSocialStatuses,
            trigger,
          }),
        ])
        const storyState = storyResult.status === 'fulfilled'
          ? storyResult.value : { statuses: null, loaded: false }
        const socialState = socialResult.status === 'fulfilled'
          ? socialResult.value : { statuses: null, loaded: false }
        for (const promotion of batch) {
          const id = String(promotion.id)
          const isStorySale = promotion.promotion_type === 'story_sale' && Boolean(promotion.story_id)
          const hasStoryStatus = storyState.statuses && Object.prototype.hasOwnProperty.call(storyState.statuses, id)
          const hasSocialStatus = socialState.statuses && Object.prototype.hasOwnProperty.call(socialState.statuses, id)
          enriched.push({
            ...promotion,
            ...(hasStoryStatus ? { story_sale_status: storyState.statuses[id] } : {}),
            ...(isStorySale && storyState.loaded ? { story_sale_status_loaded: true } : {}),
            ...(hasSocialStatus ? socialState.statuses[id] : {}),
            ...(socialState.loaded ? { reaction_state_loaded: true, echo_state_loaded: true } : {}),
          })
        }
      }
      return enriched
    }

    async function loadMoreShadowMallPromotions() {
      if (!alive || loadingMore || loading || !hasNext) return
      loadingMore = true
      const expectedRevision = activeRevision
      const currentPage = nextPage
      try {
        const result = await runDiscoverFeedRequest(
          `shadow-mall-page:${cacheKey}:${expectedRevision || 'fallback'}:${currentPage}`,
          () => fetchShadowMallPromotionsPage(currentPage, 'navigation')
        )
        if (!alive || activeRevision !== expectedRevision) return
        const previousIds = new Set(publicPromotions.map((item) => String(item.id)))
        const extra = result.promotions.filter((item) => !previousIds.has(String(item.id)))
        const extraEnriched = await enrichPromotions(extra, 'navigation')
        if (!alive || activeRevision !== expectedRevision) return

        publicPromotions = combinePromotions(publicPromotions, extra)
        nextPage = result.nextPage
        hasNext = result.hasNext && extra.length > 0
        const next = combinePromotions(shadowMallPromotionsRef.current, extraEnriched)
        shadowMallPromotionsRef.current = next
        setShadowMallPromotions(next)
        updatePagination()
        await cachePublicPromotions(expectedRevision)
      } catch {
        return
      } finally {
        loadingMore = false
      }
    }

    shadowMallAdLoadMoreRef.current = loadMoreShadowMallPromotions

    async function loadShadowMallPromotions(trigger = 'unknown') {
      if (loading || !alive) return
      loading = true
      try {
        const cached = await loadHomeCache(cacheKey, {
          maxAgeMs: DISCOVER_SHADOW_MALL_CACHE_MAX_AGE_MS,
          allowExpired: true,
        })
        const cachedPayload = cached?.data
        let promotions = Array.isArray(cachedPayload?.promotions)
          ? cachedPayload.promotions : null
        const cachedRevision = typeof cachedPayload?.revision === 'string'
          ? cachedPayload.revision : ''

        let revision = null
        try {
          revision = await runDiscoverFeedRequest(
            'shadow-mall-public-revision',
            () => fetchShadowMallPromotionsRevision(trigger)
          )
        } catch {
          revision = null
        }

        if (!alive || (revision && revision === activeRevision)) return

        const cacheIsValid = Array.isArray(promotions) && cached?.isFresh && (
          revision ? revision === cachedRevision
            : cached.ageMs <= DISCOVER_SHADOW_MALL_FALLBACK_MAX_AGE_MS
        )
        let shouldSaveCache = false
        let fetchedPage = null
        if (cacheIsValid) {
          nextPage = Math.max(1, Number(cachedPayload.nextPage) || 1)
          hasNext = Boolean(cachedPayload.hasNext)
        } else {
          try {
            fetchedPage = await runDiscoverFeedRequest(
              `shadow-mall-public:${cacheKey}:${revision || 'fallback'}:1`,
              () => fetchShadowMallPromotionsPage(1, trigger)
            )
            promotions = fetchedPage.promotions
            nextPage = fetchedPage.nextPage
            hasNext = fetchedPage.hasNext
            shouldSaveCache = true
          } catch (error) {
            if (!Array.isArray(promotions) || (revision && revision !== cachedRevision)) throw error
            nextPage = Math.max(1, Number(cachedPayload.nextPage) || 1)
            hasNext = Boolean(cachedPayload.hasNext)
          }
        }

        const seenHistory = new Set(readShadowMallAdRotationHistory(token))
        const hasUnseen = (entries) => entries.some((promotion) =>
          isVisibleAd(promotion) && !seenHistory.has(getShadowMallAdRotationId(promotion))
        )

        while (alive && hasNext && !hasUnseen(promotions)) {
          let page
          try {
            page = await runDiscoverFeedRequest(
              `shadow-mall-public:${cacheKey}:${revision || 'fallback'}:${nextPage}`,
              () => fetchShadowMallPromotionsPage(nextPage, trigger)
            )
          } catch {
            break
          }
          const previousCount = promotions.length
          promotions = combinePromotions(promotions, page.promotions)
          nextPage = page.nextPage
          hasNext = page.hasNext && promotions.length > previousCount
          shouldSaveCache = true
        }
        if (!alive) return

        const visible = rotateShadowMallAds(promotions.filter(isVisibleAd), [...seenHistory])
        const enriched = await enrichPromotions(visible, trigger)
        if (!alive) return

        publicPromotions = promotions
        activeRevision = revision
        shadowMallPromotionsRef.current = enriched
        setShadowMallPromotions(enriched)
        updatePagination()
        if (shouldSaveCache) await cachePublicPromotions(revision)
      } catch {
        if (alive && !shadowMallPromotionsRef.current.length) {
          setShadowMallPromotions([])
        }
      } finally {
        loading = false
      }
    }

    function checkForUpdates(trigger = 'unknown') {
      if (!alive || document.hidden) return
      const now = Date.now()
      if (now - lastCheckAt < 5000) return
      lastCheckAt = now
      void loadShadowMallPromotions(trigger)
    }

    const onVisibilityChange = () => checkForUpdates('visibility')
    const onFocus = () => checkForUpdates('focus')
    shadowMallPromotionsRef.current = []
    setShadowMallPromotions([])
    setShadowMallAdPagination({ hasNext: false, nextPage: 1 })
    checkForUpdates('mount')
    const timer = window.setInterval(() => checkForUpdates('timer'), DISCOVER_SHADOW_MALL_REVISION_INTERVAL_MS)
    document.addEventListener('visibilitychange', onVisibilityChange)
    window.addEventListener('focus', onFocus)

    return () => {
      alive = false
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisibilityChange)
      window.removeEventListener('focus', onFocus)
      if (shadowMallAdLoadMoreRef.current === loadMoreShadowMallPromotions) {
        shadowMallAdLoadMoreRef.current = null
      }
    }
  }, [token, discoverAdControl?.mode])

    useEffect(() => {
    if (returningFeedSnapshot) return undefined
    let alive = true

    async function loadReaderPosts() {
      if (!token) {
        if (alive) {
          setReaderPosts([])
          setReaderPostsLoading(false)
          setReaderPostsError('')
        }

        return
      }

      const cacheKey =
        getDiscoverFeedCacheKey(
          token,
          'discover-reader-feed',
          20
        )

      let hasCachedPayload = false

      try {
        const cached =
          await loadHomeCache(cacheKey, {
            maxAgeMs:
              DISCOVER_MAIN_FEED_CACHE_MAX_AGE_MS,
            allowExpired: true,
          })

        if (!alive) return

        if (
          Array.isArray(
            cached?.data?.posts
          )
        ) {
          hasCachedPayload = true
          const cachedVersion = Number(cached.data.discover_version)
          readerFeedVersionRef.current =
            cached.data.discover_version != null &&
            Number.isSafeInteger(cachedVersion) && cachedVersion > 0
              ? cachedVersion
              : null
          const cachedPosts =
            applyReaderPostLocalState(
              cached.data.posts,
              readerPostOverridesRef.current,
              hiddenReaderPostIdsRef.current,
              localReaderPostOrderRef.current
            )

          const cachedPayload = {
            posts: cachedPosts,
            discover_version: cached.data.discover_version ?? null,
          }
          readerFeedCacheReadyRef.current =
            true
          readerFeedCacheSignatureRef.current =
            createDiscoverCacheSignature(
              cachedPayload
            )

          setReaderPosts(
            cachedPosts
          )
          setReaderPostsLoading(false)
          setReaderPostsError('')

          if (cached.isFresh) {
            const currentVersion = await fetchDiscoverFeedVersion(discoverLocationKey)
            if (!alive) return
            if (
              currentVersion === null ||
              readerFeedVersionRef.current === currentVersion
            ) return
          }
        }

        if (!hasCachedPayload) {
          setReaderPostsLoading(true)
        }

        const data =
          await runDiscoverFeedRequest(
            `reader:${cacheKey}`,
            () => fetchReaderPosts(token, 'mount')
          )

        if (!alive) return

        const nextPosts =
          applyReaderPostLocalState(
            Array.isArray(data.posts)
              ? data.posts
              : [],
            readerPostOverridesRef.current,
            hiddenReaderPostIdsRef.current,
            localReaderPostOrderRef.current
          )

        setReaderPosts(nextPosts)
        setReaderPostsError('')

        const discoverVersion = await fetchDiscoverFeedVersion(discoverLocationKey)
        if (!alive) return
        readerFeedVersionRef.current = discoverVersion
        const nextPayload = {
          posts: nextPosts,
          discover_version: discoverVersion,
        }

        await saveHomeCache(
          cacheKey,
          nextPayload,
          {
            maxAgeMs:
              DISCOVER_MAIN_FEED_CACHE_MAX_AGE_MS,
          }
        )

        readerFeedCacheReadyRef.current =
          true
        readerFeedCacheSignatureRef.current =
          createDiscoverCacheSignature(
            nextPayload
          )
      } catch (error) {
        if (!alive) return

        if (!hasCachedPayload) {
          setReaderPosts([])
          setReaderPostsError(
            error.message ||
              discoverText('failedReaderPosts')
          )
        }
      } finally {
        if (alive) {
          setReaderPostsLoading(false)
        }
      }
    }

    loadReaderPosts()

    return () => {
      alive = false
    }
  }, [token, discoverLocationKey, returningFeedSnapshot])

    useEffect(() => {
    if (returningFeedSnapshot) return undefined
    let alive = true

    async function loadInitialPosts() {
      const sessionBoost = getDiscoverBoostSession(token)
      setBoostPosts(
        sessionBoost
          ? applyAuthorPostLocalState(sessionBoost.posts, authorPostOverridesRef.current, authorFollowOverridesRef.current)
          : []
      )
      setBoostBooks(sessionBoost?.books || [])
      if (!token) {
        if (alive) {
          setRealPosts([])
          setRealPostsCursor(null)
          setRealPostsHasMore(false)
          setRealPostsLoading(false)
          setRealPostsError('')
        }

        return
      }

      const cacheKey =
        getDiscoverFeedCacheKey(
          token,
          'discover-author-feed',
          DISCOVER_AUTHOR_FEED_INITIAL_LIMIT
        )

      let hasCachedPayload = false

      try {
        const cached =
          await loadHomeCache(cacheKey, {
            maxAgeMs:
              DISCOVER_MAIN_FEED_CACHE_MAX_AGE_MS,
            allowExpired: true,
          })

        if (!alive) return

        if (
          Array.isArray(
            cached?.data?.posts
          )
        ) {
          hasCachedPayload = true
          const cachedVersion = Number(cached.data.discover_version)
          authorFeedVersionRef.current =
            cached.data.discover_version != null &&
            Number.isSafeInteger(cachedVersion) && cachedVersion > 0
              ? cachedVersion
              : null
          const cachedPosts =
            applyAuthorPostLocalState(
              cached.data.posts,
              authorPostOverridesRef.current,
              authorFollowOverridesRef.current
            )
          const cachedPayload = {
            posts: cachedPosts,
            discover_version: cached.data.discover_version ?? null,
            next_cursor:
              cached.data.next_cursor || null,
            has_more: Boolean(
              cached.data.has_more &&
                cached.data.next_cursor
            ),
          }
          authorFeedCacheReadyRef.current =
            true
          authorFeedCacheSignatureRef.current =
            createDiscoverCacheSignature(
              cachedPayload
            )

          setRealPosts(cachedPosts)

          setRealPostsCursor(
            cached.data.next_cursor ||
              null
          )

          setRealPostsHasMore(
            Boolean(
              cached.data.has_more &&
                cached.data.next_cursor
            )
          )

          setRealPostsLoading(false)
          setRealPostsError('')

          if (cached.isFresh) {
            const currentVersion = await fetchDiscoverFeedVersion(discoverLocationKey)
            if (!alive) return
            if (
              (currentVersion === null ||
                authorFeedVersionRef.current === currentVersion) &&
              sessionBoost !== null
            ) return
          }
        }

        if (!hasCachedPayload) {
          setRealPostsLoading(true)
        }

        const data =
          await runDiscoverFeedRequest(
            `author:${cacheKey}`,
            () =>
              fetchFollowedPosts(token, '', 'mount')
          )

        if (!alive) return

        const nextPosts =
          applyAuthorPostLocalState(
            Array.isArray(data.posts)
              ? data.posts
              : [],
            authorPostOverridesRef.current,
            authorFollowOverridesRef.current
          )

        const nextCursor =
          data.next_cursor || null

        const nextHasMore = Boolean(
          data.has_more &&
            data.next_cursor
        )

        const incomingBoostPosts = applyAuthorPostLocalState(
          Array.isArray(data.boost_posts) ? data.boost_posts : [],
          authorPostOverridesRef.current,
          authorFollowOverridesRef.current
        ).filter((post) => post.sponsored && post.boost_receipt).slice(0, 3)
        const incomingBoostBooks = (Array.isArray(data.boost_books) ? data.boost_books : [])
          .filter((book) => book?.id && book.sponsored && book.boost_receipt && book.boost_delivery_ready === true)
          .slice(0, 3)
        setRealPosts(nextPosts)
        setBoostPosts(incomingBoostPosts)
        setBoostBooks(incomingBoostBooks)
        saveDiscoverBoostSession(token, incomingBoostPosts, incomingBoostBooks)

        setRealPostsCursor(
          nextCursor
        )

        setRealPostsHasMore(
          nextHasMore
        )

        setRealPostsError('')

        const discoverVersion = await fetchDiscoverFeedVersion(discoverLocationKey)
        if (!alive) return
        authorFeedVersionRef.current = discoverVersion
        const nextPayload = {
          posts: nextPosts,
          discover_version: discoverVersion,
          next_cursor: nextCursor,
          has_more: nextHasMore,
        }

        await saveHomeCache(
          cacheKey,
          nextPayload,
          {
            maxAgeMs:
              DISCOVER_MAIN_FEED_CACHE_MAX_AGE_MS,
          }
        )

        authorFeedCacheReadyRef.current =
          true
        authorFeedCacheSignatureRef.current =
          createDiscoverCacheSignature(
            nextPayload
          )
      } catch (error) {
        if (!alive) return

        if (!hasCachedPayload) {
          setRealPosts([])
          setRealPostsCursor(null)
          setRealPostsHasMore(false)
          setRealPostsError(
            error.message ||
              'Failed to load followed posts'
          )
        }
      } finally {
        if (alive) {
          setRealPostsLoading(false)
        }
      }
    }

    loadInitialPosts()

    return () => {
      alive = false
    }
  }, [token, discoverLocationKey, returningFeedSnapshot])

  useEffect(() => {
    if (
      !token ||
      !readerFeedCacheReadyRef.current
    ) {
      return undefined
    }

    const payload = {
      posts: readerPosts,
      discover_version: readerFeedVersionRef.current,
    }
    const signature =
      createDiscoverCacheSignature(payload)

    if (
      !signature ||
      signature ===
        readerFeedCacheSignatureRef.current
    ) {
      return undefined
    }

    const timer = window.setTimeout(
      () => {
        const cacheKey =
          getDiscoverFeedCacheKey(
            token,
            'discover-reader-feed',
            20
          )

        saveHomeCache(
          cacheKey,
          payload,
          {
            maxAgeMs:
              DISCOVER_MAIN_FEED_CACHE_MAX_AGE_MS,
          }
        ).then(() => {
          readerFeedCacheSignatureRef.current =
            signature
        })
      },
      DISCOVER_CACHE_WRITE_DELAY_MS
    )

    return () =>
      window.clearTimeout(timer)
  }, [token, readerPosts])

  useEffect(() => {
    if (
      !token ||
      !authorFeedCacheReadyRef.current
    ) {
      return undefined
    }

    const payload = {
      posts: realPosts,
      discover_version: authorFeedVersionRef.current,
      next_cursor: realPostsCursor,
      has_more: Boolean(
        realPostsHasMore &&
          realPostsCursor
      ),
    }
    const signature =
      createDiscoverCacheSignature(payload)

    if (
      !signature ||
      signature ===
        authorFeedCacheSignatureRef.current
    ) {
      return undefined
    }

    const timer = window.setTimeout(
      () => {
        const cacheKey =
          getDiscoverFeedCacheKey(
            token,
            'discover-author-feed',
            DISCOVER_AUTHOR_FEED_INITIAL_LIMIT
          )

        saveHomeCache(
          cacheKey,
          payload,
          {
            maxAgeMs:
              DISCOVER_MAIN_FEED_CACHE_MAX_AGE_MS,
          }
        ).then(() => {
          authorFeedCacheSignatureRef.current =
            signature
        })
      },
      DISCOVER_CACHE_WRITE_DELAY_MS
    )

    return () =>
      window.clearTimeout(timer)
  }, [
    token,
    realPosts,
    realPostsCursor,
    realPostsHasMore,
  ])

  async function loadMoreRealPosts() {
    if (
      !token ||
      !realPostsCursor ||
      realPostsLoadingMore
    ) {
      return
    }

    try {
      setRealPostsLoadingMore(true)
      setRealPostsError('')

      const cacheKey =
        getDiscoverFeedCacheKey(
          token,
          'discover-author-feed',
          DISCOVER_AUTHOR_FEED_INITIAL_LIMIT
        )

      const data =
        await runDiscoverFeedRequest(
          `author-more:${cacheKey}:${realPostsCursor}`,
          () =>
            fetchFollowedPosts(
              token,
              realPostsCursor,
              'navigation'
            )
        )

      const incomingPosts =
        applyAuthorPostLocalState(
          Array.isArray(data.posts)
            ? data.posts
            : [],
          authorPostOverridesRef.current,
          authorFollowOverridesRef.current
        )

      setRealPosts((current) =>
        mergeUniquePosts(current, incomingPosts)
      )
      setRealPostsCursor(data.next_cursor || null)
      setRealPostsHasMore(
        Boolean(data.has_more && data.next_cursor)
      )
    } catch (error) {
      setRealPostsError(
        error.message || 'Failed to load more posts'
      )
    } finally {
      setRealPostsLoadingMore(false)
    }
  }

  async function retryRealPosts() {
    if (!token) return

    const cacheKey =
      getDiscoverFeedCacheKey(
        token,
        'discover-author-feed',
        DISCOVER_AUTHOR_FEED_INITIAL_LIMIT
      )

    try {
      setRealPostsLoading(true)
      setRealPostsError('')

      const data =
        await runDiscoverFeedRequest(
          `author:${cacheKey}`,
          () => fetchFollowedPosts(token, '', 'retry')
        )

      const nextPosts =
        applyAuthorPostLocalState(
          Array.isArray(data.posts)
            ? data.posts
            : [],
          authorPostOverridesRef.current,
          authorFollowOverridesRef.current
        )

      const nextCursor =
        data.next_cursor || null
      const nextHasMore = Boolean(
        data.has_more &&
          data.next_cursor
      )
      const payload = {
        posts: nextPosts,
        discover_version: authorFeedVersionRef.current,
        next_cursor: nextCursor,
        has_more: nextHasMore,
      }

      const incomingBoostPosts = applyAuthorPostLocalState(
        Array.isArray(data.boost_posts) ? data.boost_posts : [],
        authorPostOverridesRef.current,
        authorFollowOverridesRef.current
      ).filter((post) => post.sponsored && post.boost_receipt).slice(0, 3)
      const incomingBoostBooks = (Array.isArray(data.boost_books) ? data.boost_books : [])
        .filter((book) => book?.id && book.sponsored && book.boost_receipt && book.boost_delivery_ready === true)
        .slice(0, 3)
      setRealPosts(nextPosts)
      setBoostPosts(incomingBoostPosts)
      setBoostBooks(incomingBoostBooks)
      saveDiscoverBoostSession(token, incomingBoostPosts, incomingBoostBooks)
      setRealPostsCursor(nextCursor)
      setRealPostsHasMore(nextHasMore)

      await saveHomeCache(
        cacheKey,
        payload,
        {
          maxAgeMs:
            DISCOVER_MAIN_FEED_CACHE_MAX_AGE_MS,
        }
      )

      authorFeedCacheReadyRef.current =
        true
      authorFeedCacheSignatureRef.current =
        createDiscoverCacheSignature(
          payload
        )
    } catch (error) {
      setRealPostsError(
        error.message ||
          'Failed to load followed posts'
      )
    } finally {
      setRealPostsLoading(false)
    }
  }

  async function retryReaderPosts() {
    if (!token) return

    const cacheKey =
      getDiscoverFeedCacheKey(
        token,
        'discover-reader-feed',
        20
      )

    try {
      setReaderPostsLoading(true)
      setReaderPostsError('')

      const data =
        await runDiscoverFeedRequest(
          `reader:${cacheKey}`,
          () => fetchReaderPosts(token, 'retry')
        )

      const nextPosts =
        applyReaderPostLocalState(
          Array.isArray(data.posts)
            ? data.posts
            : [],
          readerPostOverridesRef.current,
          hiddenReaderPostIdsRef.current,
          localReaderPostOrderRef.current
        )

      const payload = {
        posts: nextPosts,
        discover_version: readerFeedVersionRef.current,
      }

      setReaderPosts(nextPosts)

      await saveHomeCache(
        cacheKey,
        payload,
        {
          maxAgeMs:
            DISCOVER_MAIN_FEED_CACHE_MAX_AGE_MS,
        }
      )

      readerFeedCacheReadyRef.current =
        true
      readerFeedCacheSignatureRef.current =
        createDiscoverCacheSignature(
          payload
        )
    } catch (error) {
      setReaderPostsError(
        error.message ||
          discoverText('failedReaderPosts')
      )
    } finally {
      setReaderPostsLoading(false)
    }
  }

  async function retryDiscoverFeed() {
    setOwnPostHighlightKey('')
    await Promise.allSettled([
      retryRealPosts(),
      retryReaderPosts(),
    ])
  }



  const [ownPostHighlightKey, setOwnPostHighlightKey] = useState(() => returningFeedSnapshot?.ownPostHighlightKey || '')
  const [feedRotationIndex, setFeedRotationIndex] = useState(() => returningFeedSnapshot?.feedRotationIndex ?? 0)

  useEffect(() => {
    if (returningFeedSnapshot) {
      // React Router Back has the same location key as the original feed.
      // Do NOT advance rotation or clear the highlighted post on return.
      setFeedRotationIndex(returningFeedSnapshot.feedRotationIndex ?? 0)
      setOwnPostHighlightKey(returningFeedSnapshot.ownPostHighlightKey || '')
      return
    }
    if (!token) return

    const storageKey = `shadow_discover_rotation_v1:${getDiscoverFeedScope(token)}`
    let nextIndex = 0

    try {
      const stored = sessionStorage.getItem(storageKey)
      const previous = stored === null ? -1 : Number(stored)
      nextIndex = Number.isSafeInteger(previous) && previous >= 0
        ? (previous + 1) % 100000
        : 0
      sessionStorage.setItem(storageKey, String(nextIndex))
    } catch {
      nextIndex = Date.now() % 100000
    }

    setFeedRotationIndex(nextIndex)
    setOwnPostHighlightKey('')
  }, [discoverLocationKey, token, returningFeedSnapshot])

  useEffect(() => {
    if (!token || realPostsLoading || readerPostsLoading) return

    const now = Date.now()
    const recentOwnPosts = [
      ...realPosts.map((post) => ({ kind: 'author_post', post })),
      ...readerPosts.map((post) => ({ kind: 'reader_post', post })),
    ]
      .filter(({ post }) => {
        if (!post?.id || !post.is_owner) return false
        const postedAt = new Date(post.publish_at || post.created_at || 0).getTime()
        return Number.isFinite(postedAt) && postedAt > 0 && postedAt <= now + 60000 && now - postedAt <= 60 * 60 * 1000
      })
      .sort((left, right) =>
        new Date(right.post.publish_at || right.post.created_at || 0).getTime() -
        new Date(left.post.publish_at || left.post.created_at || 0).getTime()
      )

    if (!recentOwnPosts.length) return

    const latest = recentOwnPosts[0]
    const latestKey = `${latest.kind}:${latest.post.id}`
    const ownerId = String(latest.post.user_id || getDiscoverFeedScope(token))
    const storageKey = `shadow_discover_own_once_v1:${ownerId}`
    let seenKeys = []

    try {
      const stored = JSON.parse(localStorage.getItem(storageKey) || '[]')
      if (Array.isArray(stored)) seenKeys = stored.filter((key) => typeof key === 'string')
    } catch {}

    if (seenKeys.includes(latestKey)) return

    const nextSeenKeys = [...new Set([
      ...seenKeys,
      ...recentOwnPosts.map(({ kind, post }) => `${kind}:${post.id}`),
    ])].slice(-80)

    try {
      localStorage.setItem(storageKey, JSON.stringify(nextSeenKeys))
    } catch {}

    setOwnPostHighlightKey(latestKey)
  }, [token, realPosts, readerPosts, realPostsLoading, readerPostsLoading])

  const discoverTimeline = useMemo(() => {

    const timeline = rotateDiscoverTimeline(
      buildDiscoverTimeline(realPosts, readerPosts),
      feedRotationIndex
    )
    if (!ownPostHighlightKey) return timeline

    const highlightedIndex = timeline.findIndex(
      ({ kind, post }) => post.is_owner && `${kind}:${post.id}` === ownPostHighlightKey
    )

    if (highlightedIndex <= 0) return timeline

    const reordered = [
      timeline[highlightedIndex],
      ...timeline.filter((_, index) => index !== highlightedIndex),
    ]
    let authorIndex = -1

    return reordered.map((entry, index) => ({
      ...entry,
      timelineIndex: index,
      authorIndex: entry.kind === 'author_post' ? ++authorIndex : null,
    }))
  }, [realPosts, readerPosts, ownPostHighlightKey, feedRotationIndex])

  // Auto Ads ordinarily appear after every three posts. With a short (or
  // empty) feed, there are too few slots to expose a full 10-story batch.
  // Continue the SAME queue at the bottom as the reader scrolls; do not
  // duplicate the single fallback card or silently strand unseen cards.
  const naturalAutoAdSlots = discoverTimeline.length >= 3
    ? Math.floor(discoverTimeline.length / 3)
    : discoverTimeline.length === 0
      ? (!realPostsLoading && !readerPostsLoading && !realPostsError && !readerPostsError ? 1 : 0)
      : (!realPostsHasMore ? 1 : 0)
  const smartAdReadySlots = smartAutoAdFlat.length
  const smartAdTailMax = Math.max(0, smartAdReadySlots - naturalAutoAdSlots)
  const smartAdTailRenderCount = Math.min(smartAdTailShown, smartAdTailMax)

  useEffect(() => {
    if (realPostsLoading || readerPostsLoading) return
    rememberDiscoverVisitSnapshot(token, discoverLocationKey, {
      realPosts,
      readerPosts,
      boostPosts,
      boostBooks,
      realPostsCursor,
      realPostsHasMore,
      feedRotationIndex,
      ownPostHighlightKey,
      discoverAdControl,
    })
  }, [
    token,
    discoverLocationKey,
    realPosts,
    readerPosts,
    boostPosts,
    boostBooks,
    realPostsCursor,
    realPostsHasMore,
    realPostsLoading,
    readerPostsLoading,
    feedRotationIndex,
    ownPostHighlightKey,
    discoverAdControl,
  ])

  // Restore the feed even when there are ZERO posts. Auto Story Ads can
  // occupy the entire feed, so waiting for discoverTimeline.length > 0 would
  // leave the reader at the top after returning from an episode.
  useEffect(() => {
    if (realPostsLoading || readerPostsLoading) return undefined
    if (
      !discoverTimeline.length &&
      discoverAdControl?.mode === 'auto' &&
      !visibleAutoAds.length &&
      !smartAutoAdBatches?.length
    ) return undefined

    let targetY
    try {
      const savedPosition = sessionStorage.getItem('shadow_discover_auto_ad_return_y')
      if (savedPosition === null) return undefined
      targetY = Number(savedPosition)
    } catch {
      return undefined
    }
    if (!Number.isFinite(targetY) || targetY < 0) return undefined

    let timer
    let attempts = 0
    let cancelled = false

    function restore() {
      if (cancelled || window.location.pathname !== '/discover') return
      window.scrollTo(0, targetY)
      if (Math.abs(window.scrollY - targetY) <= 6) {
        try { sessionStorage.removeItem('shadow_discover_auto_ad_return_y') } catch {}
        return
      }
      // Do not discard a still-unrestored position when the queue or images
      // have not yet expanded the page. A subsequent feed/queue/tail render
      // retries using this same saved position.
      if (++attempts >= 30) return
      timer = window.setTimeout(restore, 100)
    }

    timer = window.setTimeout(restore, 50)
    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [
    realPostsLoading,
    readerPostsLoading,
    discoverTimeline.length,
    discoverAdControl?.mode,
    visibleAutoAds.length,
    smartAutoAdBatches?.length,
    smartAdTailRenderCount,
  ])

useEffect(() => {
  if (discoverAdControl?.mode !== 'manual') return
  const neededAds = Math.floor(discoverTimeline.length / 3)

  if (
    neededAds > uniqueShadowMallPromotions.length &&
    shadowMallAdPagination.hasNext
  ) {
    shadowMallAdLoadMoreRef.current?.()
  }
}, [
  discoverTimeline.length,
  uniqueShadowMallPromotions.length,
  shadowMallAdPagination.hasNext,
  shadowMallAdPagination.nextPage,
  discoverAdControl?.mode,
])

const visibleBoostPosts = useMemo(() => {
    const organicIds = new Set(realPosts.map((post) => String(post?.id || '')))
    return boostPosts.filter((post) => post?.id && post.sponsored && post.boost_receipt && !organicIds.has(String(post.id))).slice(0, 3)
  }, [boostPosts, realPosts])

  const visibleBoostBooks = useMemo(() => {
    const seen = new Set()
    return boostBooks.filter((book) => {
      if (!book?.id || !book.cover_url || !book.boost_receipt || book.boost_delivery_ready !== true) return false
      const key = `${book.content_type}:${book.id}`
      if (seen.has(key)) return false
      seen.add(key)
      return true
    }).slice(0, 3)
  }, [boostBooks])

  const firstAuthorPostIndex = discoverTimeline.findIndex(
    (entry) => entry.kind === 'author_post'
  )

  const authorsAfterIndex = firstAuthorPostIndex < 0
    ? -1
    : firstAuthorPostIndex === discoverTimeline.length - 1 && firstAuthorPostIndex > 0
      ? firstAuthorPostIndex - 1
      : firstAuthorPostIndex

  const trendingAfterIndex =
    authorsAfterIndex >= 0 && authorsAfterIndex + 1 < discoverTimeline.length
      ? authorsAfterIndex + 1
      : -1

  const firstReaderPostIndex =
  discoverTimeline.findIndex(
    (entry) =>
      entry.kind === 'reader_post'
  )

  function handleReaderPostCreated(post) {
    if (!post?.id) return

    const id = String(post.id)

    hiddenReaderPostIdsRef.current.delete(
      id
    )
    readerPostOverridesRef.current.set(
      id,
      post
    )
    localReaderPostOrderRef.current = [
      id,
      ...localReaderPostOrderRef.current.filter(
        (itemId) =>
          String(itemId) !== id
      ),
    ]

    setReaderPosts((current) => [
      post,
      ...current.filter(
        (item) =>
          String(item.id) !== id
      ),
    ])
  }

  function handleReaderPostUpdated(post) {
    if (!post?.id) return

    const id = String(post.id)

    hiddenReaderPostIdsRef.current.delete(
      id
    )
    readerPostOverridesRef.current.set(
      id,
      post
    )

    setReaderPosts((current) =>
      current.map((item) =>
        String(item.id) === id
          ? mergeReaderPostOverride(
              item,
              post
            )
          : item
      )
    )
  }

  function handleReaderFollowChanged(
    userId,
    isFollowing
  ) {
    const ownerId = String(
      userId || ''
    )
  
    if (!ownerId) return
window.dispatchEvent(new Event('shadow:story-follow-updated'))

    setReaderPosts((current) =>
      current.map((post) => {
        if (
          String(
            post?.user_id || ''
          ) !== ownerId
        ) {
          return post
        }

        const nextPost = {
          ...post,
          user: {
            ...(post.user || {}),
            is_following:
              Boolean(isFollowing),
          },
        }

        if (post?.id) {
          readerPostOverridesRef.current.set(
            String(post.id),
            nextPost
          )
        }

        return nextPost
      })
    )
  }

  function removeReaderPost(postId) {
    const id = String(
      postId || ''
    )

    if (!id) return

    hiddenReaderPostIdsRef.current.add(
      id
    )
    readerPostOverridesRef.current.delete(
      id
    )
    localReaderPostOrderRef.current =
      localReaderPostOrderRef.current.filter(
        (itemId) =>
          String(itemId) !== id
      )

    setReaderPosts((current) =>
      current.filter(
        (post) =>
          String(post.id) !== id
      )
    )
  }

  function openPostComments(post) {
    if (!post?.id) return

    commentCountBaseRef.current = {
      postId: post.id,
      loadedCount: null,
      serverCount: Number(post.comment_count || 0),
    }
    setCommentPost(post)
  }

  function closePostComments() {
    setCommentPost(null)
    commentCountBaseRef.current = {
      postId: '',
      loadedCount: null,
      serverCount: 0,
    }
  }

  function handlePostCommentsChanged(nextComments = []) {
    const activePostId = commentPost?.id
    const base = commentCountBaseRef.current

    if (!activePostId || base.postId !== activePostId) return

    const loadedCount = countAuthorPostComments(nextComments)

    if (base.loadedCount === null) {
      commentCountBaseRef.current = {
        ...base,
        loadedCount,
      }
      return
    }

    const nextCount = Math.max(
      0,
      base.serverCount + loadedCount - base.loadedCount
    )

    const existingOverride =
      authorPostOverridesRef.current.get(
        String(activePostId)
      ) || {}

    authorPostOverridesRef.current.set(
      String(activePostId),
      {
        ...existingOverride,
        comment_count: nextCount,
      }
    )

    setRealPosts((current) =>
      current.map((post) =>
        post.id === activePostId
          ? {
              ...post,
              comment_count: nextCount,
            }
          : post
      )
    )

    setBoostPosts((current) => current.map((post) =>
      post.id === activePostId ? { ...post, comment_count: nextCount } : post
    ))

    setCommentPost((current) =>
      current?.id === activePostId
        ? {
            ...current,
            comment_count: nextCount,
          }
        : current
    )
  }

  function handleRealPostReactionUpdated(
    postId,
    data
  ) {
    const id = String(
      postId || ''
    )

    if (!id) return

    setRealPosts((current) =>
      current.map((post) => {
        if (
          String(post.id) !== id
        ) {
          return post
        }

        const updatedPost =
          data.post || {}

        const nextPost = {
          ...post,
          ...updatedPost,
          author_page: {
            ...(post.author_page || {}),
            ...(updatedPost.author_page ||
              {}),
          },
          my_reaction:
            data.reaction_type || null,
          like_count: Number(
            data.like_count ??
              updatedPost.like_count ??
              post.like_count ??
              0
          ),
          reaction_summary:
            Array.isArray(
              data.reaction_summary
            )
              ? data.reaction_summary
              : post.reaction_summary,
        }

        const existingOverride =
          authorPostOverridesRef.current.get(
            id
          ) || {}

        authorPostOverridesRef.current.set(
          id,
          {
            ...existingOverride,
            ...nextPost,
          }
        )

        return nextPost
      })
    )
    setBoostPosts((current) => current.map((post) => {
      if (String(post.id) !== id) return post
      const updatedPost = data.post || {}
      return {
        ...post,
        ...updatedPost,
        author_page: { ...post.author_page, ...(updatedPost.author_page || {}) },
        my_reaction: data.reaction_type || null,
        like_count: Number(data.like_count ?? updatedPost.like_count ?? post.like_count ?? 0),
        reaction_summary: Array.isArray(data.reaction_summary) ? data.reaction_summary : post.reaction_summary,
      }
    }))
  }

  function handleShadowMallStorySaleStatusChanged(
    promotionId,
    status
  ) {
    const id = String(
      promotionId || ''
    )

    if (!id || !status) return

    const next =
      shadowMallPromotionsRef.current.map(
        (promotion) =>
          String(
            promotion?.id || ''
          ) === id
            ? {
                ...promotion,
                story_sale_status:
                  status,
                story_sale_status_loaded:
                  true,
              }
            : promotion
      )

    shadowMallPromotionsRef.current =
      next
    setShadowMallPromotions(next)

    if (token) {
      void patchShadowMallPrivateStatusCache({
        token,
        promotions: next,
        section:
          'discover-promotion-story-sale-statuses',
        maxAgeMs:
          DISCOVER_SHADOW_MALL_SALE_STATUS_CACHE_MAX_AGE_MS,
        promotionId: id,
        changes: status,
      })
    }
  }

  function hideShadowMallPromotion(item) {
    if (item?.is_auto_story_ad) {
  hideShadowMallAdLocally(item)
  setAutoHiddenRevision((current) => current + 1)
  setAdOptionsItem(null)
  return
}
    if (item) {
      hideShadowMallAdLocally(item)
    }

    const hiddenId = String(
      item?.id || ''
    )

    const next =
      shadowMallPromotionsRef.current.filter(
        (promotion) =>
          String(
            promotion?.id || ''
          ) !== hiddenId
      )

    shadowMallPromotionsRef.current =
      next
    setShadowMallPromotions(next)
    setAdOptionsItem(null)
  }

  function hidePostFromDiscover(postId) {
    setRealPosts((current) =>
      current.filter((post) => post.id !== postId)
    )
    setBoostPosts((current) => current.filter((post) => post.id !== postId))
    setOptionsPost(null)
  }

  function hideAuthorFromDiscover(authorId) {
    setRealPosts((current) =>
      current.filter(
        (post) => post.author_page?.id !== authorId
      )
    )
    setBoostPosts((current) => current.filter((post) => post.author_page?.id !== authorId))
    setOptionsPost(null)
  }

  function handleAutoAdAuthorFollowed(authorId) {
    const id = String(authorId || '')
    if (!id) return
    setAutoFollowedAuthorIds((current) => new Set([...current, id]))
    updateAuthorFollowState(id, true)
  }

  function updateAuthorFollowState(
    authorId,
    isFollowing
  ) {
    const id = String(
      authorId || ''
    )

   if (!id) return
window.dispatchEvent(new Event('shadow:story-follow-updated'))

authorFollowOverridesRef.current.set(
      id,
      Boolean(isFollowing)
    )

    setRealPosts((current) =>
      current.map((post) =>
        String(
          post.author_page?.id || ''
        ) === id
          ? {
              ...post,
              is_following:
                Boolean(isFollowing),
              author_page: {
                ...post.author_page,
                is_following:
                  Boolean(isFollowing),
              },
            }
          : post
      )
    )
    setBoostPosts((current) => current.map((post) =>
      String(post.author_page?.id || '') === id
        ? { ...post, is_following: Boolean(isFollowing), author_page: { ...post.author_page, is_following: Boolean(isFollowing) } }
        : post
    ))
  }

  useEffect(() => {
    function handleShadowMallEchoUpdated(
      event
    ) {
      const detail =
        event?.detail || {}

      if (
        String(
          detail.sourceType || ''
        ) !==
        'shadow_mall_promotion'
      ) {
        return
      }

      const id = String(
        detail.sourceId || ''
      )

      if (!id) return

      const echoCount = Math.max(
        0,
        Number(
          detail.echoCount || 0
        )
      )

      const next =
        shadowMallPromotionsRef.current.map(
          (promotion) =>
            String(
              promotion?.id || ''
            ) === id
              ? {
                  ...promotion,
                  echo_count:
                    echoCount,
                  echo_state_loaded:
                    true,
                }
              : promotion
        )

      shadowMallPromotionsRef.current =
        next
      setShadowMallPromotions(next)

      if (token) {
        void patchShadowMallPrivateStatusCache({
          token,
          promotions: next,
          section:
            'discover-promotion-social-statuses',
          maxAgeMs:
            DISCOVER_SHADOW_MALL_SOCIAL_STATUS_CACHE_MAX_AGE_MS,
          promotionId: id,
          changes: {
            echo_count:
              echoCount,
            echo_state_loaded:
              true,
          },
        })
      }
    }

    window.addEventListener(
      'shadow:echo-v2-updated',
      handleShadowMallEchoUpdated
    )

    return () => {
      window.removeEventListener(
        'shadow:echo-v2-updated',
        handleShadowMallEchoUpdated
      )
    }
  }, [token])

  useEffect(() => {
    let restoreFrame = 0
    let settleFrame = 0
    let settleTimer = 0

    function handleScroll() {
      const currentScrollY = window.scrollY
      if (window.location.pathname !== '/discover' || discoverRestoringScrollRef.current) return

      discoverScrollYRef.current = currentScrollY
      const previousScrollY = lastScrollYRef.current
      const difference = currentScrollY - previousScrollY

      if (currentScrollY < 20) {
        setBarsHidden(false)
        document.body.classList.remove('discover-bars-hidden')
      } else if (difference > 8) {
        setBarsHidden(true)
        document.body.classList.add('discover-bars-hidden')
      } else if (difference < -8) {
        setBarsHidden(false)
        document.body.classList.remove('discover-bars-hidden')
      }

      lastScrollYRef.current = currentScrollY
    }

    function restoreDiscoverScroll() {
      if (window.location.pathname !== '/discover') return
      const savedY = discoverScrollYRef.current
      if (savedY <= 0) return

      discoverRestoringScrollRef.current = true
      window.cancelAnimationFrame(restoreFrame)
      window.cancelAnimationFrame(settleFrame)
      window.clearTimeout(settleTimer)
      restoreFrame = window.requestAnimationFrame(() => {
        window.scrollTo(0, savedY)
        settleFrame = window.requestAnimationFrame(() => {
          window.scrollTo(0, savedY)
          settleTimer = window.setTimeout(() => {
            discoverRestoringScrollRef.current = false
            discoverScrollYRef.current = window.scrollY
            lastScrollYRef.current = window.scrollY
          }, 100)
        })
      })
    }

    discoverScrollYRef.current = window.scrollY
    lastScrollYRef.current = window.scrollY
    window.addEventListener('scroll', handleScroll, { passive: true })
    window.addEventListener('popstate', restoreDiscoverScroll)

    return () => {
      window.removeEventListener('scroll', handleScroll)
      window.removeEventListener('popstate', restoreDiscoverScroll)
      window.cancelAnimationFrame(restoreFrame)
      window.cancelAnimationFrame(settleFrame)
      window.clearTimeout(settleTimer)
      discoverRestoringScrollRef.current = false
      document.body.classList.remove('discover-bars-hidden')
    }
  }, [])


  function renderBoostPost(post) {
    return (
      <DiscoverBoostPostCard
        key={`discover-boost-${post.boost_campaign_id || post.id}`}
        post={post}
        token={token}
        hiddenWords={hiddenWords}
        onReactionUpdated={handleRealPostReactionUpdated}
        onFollowChanged={updateAuthorFollowState}
        onComment={openPostComments}
        onMore={setOptionsPost}
      />
    )
  }

  function renderBoostBook(book) {
    return <DiscoverBoostBookCard key={`discover-boost-book-${book.boost_campaign_id || book.id}`} book={book} token={token} />
  }

  return (
    <div className="app-page discover-page min-h-screen bg-[#f5f3fa] pb-[100px] dark:bg-[var(--shadow-bg-page)]">
  <DiscoverInsightsTracker />
  <style>{`
        body.discover-bars-hidden footer {
          transform: translateY(110%);
        }

        .no-scrollbar::-webkit-scrollbar {
          display: none;
        }

        .no-scrollbar {
          -ms-overflow-style: none;
          scrollbar-width: none;
        }
      `}</style>

      <Header hidden={barsHidden} />

      <main
  ref={distributionRootRef}
  className="pt-[58px]"
>
        <div className="mx-auto w-full max-w-[620px]">
          <div className="sm:px-3 sm:pt-1.5">
            <ReaderPostComposer
              onCreated={handleReaderPostCreated}
            />

            <div className="mt-1">
              <DiscoverStorySection />
            </div>
          </div>

          <section className="space-y-1 py-1 sm:space-y-1.5 sm:px-3 sm:py-1.5">
            <DiscoverSpecialPromotionSection />
            {realPostsLoading ||
            readerPostsLoading ? (
              <>
                <RealPostSkeleton />
                <RealPostSkeleton />
              </>
            ) : null}

            {!realPostsLoading &&
            !readerPostsLoading &&
            !discoverTimeline.length &&
            (realPostsError ||
              readerPostsError) ? (
              <RealFeedErrorState
                onRetry={retryDiscoverFeed}
              />
            ) : null}

            {!realPostsLoading &&
            !readerPostsLoading &&
            !realPostsError &&
            !readerPostsError &&
            !discoverTimeline.length ? (
             <>
  <RealFeedEmptyState />

  <DiscoverAuthorStorePromotionSection />

  <DeferredDiscoverSection>
  <div
  data-distribution-exclude="true"
  style={{ display: 'contents' }}
>
  <DiscoverYouMightLikeSection
    reservedStoryIds={reservedStoryIds}
  />
</div>
</DeferredDiscoverSection>

  {discoverAdControl?.mode === 'manual'
    ? uniqueShadowMallPromotions.slice(0, 1).map(
    (promotion) => (
      <AdsCard
        key={`empty-feed-ad-${promotion.id}`}
        item={promotion}
        onMore={setAdOptionsItem}
        onHide={hideShadowMallPromotion}
        onImpression={handleShadowMallAdImpression}
        onStorySaleStatusChanged={
          handleShadowMallStorySaleStatusChanged
        }
      />
    ))
    : null}

{discoverAdControl?.mode === 'auto' ? renderAutoStoryAdAt(0, 'auto-fallback') : null}

</>
            ) : null}

            {discoverTimeline.map((entry) => (
              <Fragment
                key={`${entry.kind}-${entry.post.id}`}
              >
                {entry.kind === 'reader_post' ? (
                  <ReaderPostCard
  post={entry.post}
  onUpdated={handleReaderPostUpdated}
  onFollowChanged={handleReaderFollowChanged}
  onDeleted={removeReaderPost}
  onHidden={removeReaderPost}
/>
                ) : (
                  <RealFollowedPostCard
  post={entry.post}
  token={token}
  hiddenWords={hiddenWords}
  onReactionUpdated={
    handleRealPostReactionUpdated
  }
  onFollowChanged={
    updateAuthorFollowState
  }
  onComment={openPostComments}
  onMore={setOptionsPost}
/>
                         )}

                {entry.timelineIndex === 0 ? (
                  <div className="pt-2">
                    <DiscoverAuthorStorePromotionSection />
                  </div>
                ) : null}

                {visibleBoostPosts
  .filter((_, index) =>
    [0, 3, 6][index] === entry.timelineIndex
  )
  .map(renderBoostPost)}

{visibleBoostBooks
  .filter((_, index) =>
    [1, 4, 7][index] === entry.timelineIndex
  )
  .map(renderBoostBook)}

{(entry.timelineIndex + 1) % 3 === 0 ? (
  discoverAdControl?.mode === 'manual' &&
  uniqueShadowMallPromotions.length > 0 ? (
    <AdsCard
      key={`manual-ad-${Math.floor(entry.timelineIndex / 3)}`}
      item={
        uniqueShadowMallPromotions[
          Math.floor(entry.timelineIndex / 3) %
          uniqueShadowMallPromotions.length
        ]
      }
      onMore={setAdOptionsItem}
      onHide={hideShadowMallPromotion}
      onImpression={handleShadowMallAdImpression}
      onStorySaleStatusChanged={
        handleShadowMallStorySaleStatusChanged
      }
    />
  ) : discoverAdControl?.mode === 'auto' ? (
    renderAutoStoryAdAt(Math.floor(entry.timelineIndex / 3), 'auto-ad')
  ) : null
) : null}


                {entry.timelineIndex === authorsAfterIndex ? (
                  <DeferredDiscoverSection>
                    <DiscoverAuthorsYouMayLikeSection />
                  </DeferredDiscoverSection>
                ) : null}

                {entry.kind === 'reader_post' &&
                entry.timelineIndex ===
                  firstReaderPostIndex ? (
                  <DeferredDiscoverSection>
  <DiscoverReadersYouMayLikeSection />
</DeferredDiscoverSection>
                ) : null}

                {entry.kind === 'reader_post' &&
entry.timelineIndex === firstReaderPostIndex ? (
  <DeferredDiscoverSection>
    <DiscoverReelsSection />
  </DeferredDiscoverSection>
) : null}

                {entry.timelineIndex === trendingAfterIndex ? (
                  <DeferredDiscoverSection>
                    <DiscoverTrendingStoriesSection />
                  </DeferredDiscoverSection>
                ) : null}

                

                {entry.kind === 'author_post' &&
                entry.authorIndex === 2 ? (
                  <DeferredDiscoverSection>
  <DiscoverNewUpdatedStoriesSection />
</DeferredDiscoverSection>
                ) : null}

                {entry.timelineIndex === 3 ? (
  <DeferredDiscoverSection>
    <div
  data-distribution-exclude="true"
  style={{ display: 'contents' }}
>
  <DiscoverYouMightLikeSection
    reservedStoryIds={reservedStoryIds}
  />
</div>
  </DeferredDiscoverSection>
) : null}

                {entry.kind === 'author_post' &&
                entry.authorIndex === 4 ? (
                  <DeferredDiscoverSection>
  <DiscoverCompletedStoriesSection />
</DeferredDiscoverSection>
                ) : null}
              </Fragment>
            ))}

            {visibleBoostPosts.filter((_, index) => [0, 3, 6][index] >= discoverTimeline.length).map(renderBoostPost)}
            {visibleBoostBooks.filter((_, index) => [1, 4, 7][index] >= discoverTimeline.length).map(renderBoostBook)}

            {discoverTimeline.length > 0 &&
            discoverTimeline.length < 3 ? (
  <>
   <DeferredDiscoverSection>
  <div
  data-distribution-exclude="true"
  style={{ display: 'contents' }}
>
  <DiscoverYouMightLikeSection
    reservedStoryIds={reservedStoryIds}
  />
</div>
</DeferredDiscoverSection>

    {!realPostsHasMore &&
      discoverAdControl?.mode === 'manual' &&
      firstShadowMallPromotion ? (
      <AdsCard
        item={firstShadowMallPromotion}
        onMore={setAdOptionsItem}
        onHide={hideShadowMallPromotion}
        onImpression={handleShadowMallAdImpression}
        onStorySaleStatusChanged={handleShadowMallStorySaleStatusChanged}
      />
    ) : null}

    {!realPostsHasMore && discoverAdControl?.mode === 'auto'
      ? renderAutoStoryAdAt(0, 'auto-fallback-short') : null}

  </>
) : null}

            

            {/* For short feeds, lazily reveal the remaining Auto Ads.
                The normal post slots keep their position; the tail never
                repeats slot 0 and can continue through many batches. */}
            {discoverAdControl?.mode === 'auto' && smartAutoAdBatches?.length
              ? Array.from({ length: smartAdTailRenderCount }, (_, offset) => (
                  <Fragment key={`auto-tail-${smartAdVisitKey}-${naturalAutoAdSlots + offset}`}>
                    {renderAutoStoryAdAt(naturalAutoAdSlots + offset, 'auto-tail')}
                  </Fragment>
                ))
              : null}
            <ShadowMallAdsLoadTrigger
              enabled={
                discoverAdControl?.mode === 'auto' &&
                !realPostsLoading && !readerPostsLoading &&
                !realPostsHasMore && // Let the regular post feed supply Ad slots first.
                smartAutoAdBatches?.length > 0 &&
                smartAdTailShown < smartAdTailMax
              }
              count={`${smartAdVisitKey}:${smartAdTailShown}:${smartAdReadySlots}:${naturalAutoAdSlots}`}
              onLoadMore={() => revealMoreSmartAutoAds(smartAdReadySlots, naturalAutoAdSlots)}
            />

            <ShadowMallAdsLoadTrigger
              enabled={
  discoverAdControl?.mode === 'manual' &&
  shadowMallAdPagination.hasNext &&
  !realPostsLoading &&
  !readerPostsLoading &&
  Math.floor(discoverTimeline.length / 3) >
    uniqueShadowMallPromotions.length
}
              count={shadowMallPromotions.length}
              onLoadMore={() => shadowMallAdLoadMoreRef.current?.()}
            />

            {readerPostsError &&
            discoverTimeline.length ? (
              <div className="rounded-[18px] bg-red-50 px-4 py-3 dark:bg-red-500/10 text-center text-[12px] font-normal text-red-600 ring-1 ring-red-100">
                {readerPostsError}
              </div>
            ) : null}

            {realPostsError && realPosts.length ? (
              <div className="rounded-[18px] bg-red-50 px-4 py-3 dark:bg-red-500/10 text-center text-[12px] font-bold text-red-600 ring-1 ring-red-100">
                {realPostsError}
              </div>
            ) : null}

            {realPostsHasMore ? (
              <button
                type="button"
                onClick={loadMoreRealPosts}
                disabled={realPostsLoadingMore}
                className="w-full rounded-[16px] bg-white dark:bg-[var(--shadow-bg-surface)] py-3.5 text-[13px] font-black text-[#111827] dark:text-[var(--shadow-text-primary)] shadow-sm ring-1 ring-gray-100 dark:ring-[var(--shadow-border)] active:scale-[0.99] disabled:opacity-60"
              >
                {realPostsLoadingMore ? (
                  <>
                    <i className="fa-solid fa-circle-notch mr-2 animate-spin" />
                    {discoverText('loading')}
                  </>
                ) : (
                  discoverText('loadMorePosts')
                )}
              </button>
            ) : null}
          </section>
        </div>
      </main>

      <ShadowMallAdOptionsSheet
        open={Boolean(adOptionsItem)}
        item={adOptionsItem}
        onClose={() => setAdOptionsItem(null)}
        onHide={hideShadowMallPromotion}
      />

      <AuthorPostOptionsSheet
        open={Boolean(optionsPost)}
        post={optionsPost}
        onClose={() => setOptionsPost(null)}
        onHidePost={hidePostFromDiscover}
        onHideAuthorPosts={hideAuthorFromDiscover}
        onFollowChanged={updateAuthorFollowState}
      />

      <CommentsModal
        open={Boolean(commentPost)}
        targetType="author_post"
        targetId={commentPost?.id}
        title={discoverText('authorPostComments')}
        story={
          commentPost
            ? {
                ...commentPost,
                author_page: {
                  ...(commentPost.author_page || {}),
                  user_id:
                    commentPost.author_page?.user_id ||
                    commentPost.user_id ||
                    null,
                },
              }
            : null
        }
        onClose={closePostComments}
        onCommentChanged={handlePostCommentsChanged}
      />
    </div>
  )
}
