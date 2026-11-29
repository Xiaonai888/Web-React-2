import Footer from '../components/Footer'
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'

import {
  ArrowLeft, Check, MessageCircle, Play, Plus, RotateCcw, RotateCw,
  RefreshCw, Search, Volume2, VolumeX,
} from 'lucide-react'

import { PageEmptyState, PageErrorState, PageLoadingState } from '../components/common/PagePrimitives'
import ReaderProfileFooter from '../components/reader-profile/ReaderProfileFooter'
import FastReelSettingsSheet from '../components/fast/FastReelSettingsSheet'
import FastReelSeekBar from '../components/fast/FastReelSeekBar'
import EchoShareSheetV2Connected from '../components/social/EchoShareSheetV2Connected'
import FastReelLikeButton from '../components/fast/FastReelLikeButton'
import FastReelSaveButton from '../components/fast/FastReelSaveButton'
import FastReelCommentsSheet from '../components/fast/FastReelCommentsSheet'
import { recordFastReelViewV2 } from '../services/fastReelViewsApi'
import { getActiveReaderToken } from '../utils/readerActiveAccount'
import useStudioPlaybackTracking from '../components/author/studio/channel/useStudioPlaybackTracking'
import { useDisplayTranslation } from '../utils/displayLanguage'
import { registerTranslationNamespace } from '../i18n/registerTranslations'

import useFastNotInterested from '../hooks/useFastNotInterested'
import FastNotInterestedToast from '../components/fast/FastNotInterestedToast'


registerTranslationNamespace('fastReels', {
  en: {
    following: 'Following', forYou: 'For You', search: 'Search', loading: 'Loading videos...', empty: 'No videos yet',
    emptyBody: 'Published YouTube Reels will appear here.', error: 'Unable to load videos', retry: 'Try again',
    soundOn: 'Enable sound', soundOff: 'Mute', autoplaySound: 'Auto sound', mutedAutoplay: 'Muted autoplay',
    speed: 'Playback speed', settings: 'Video settings', close: 'Close settings',
    creatorProfile: 'Author profile', follow: 'Follow author', liked: 'Like', save: 'Save', saved: 'Saved',
    share: 'Echo', comments: 'Comments', copied: 'Link copied', shareFailed: 'Unable to share link',
    login: 'Sign in to use Following.', followEmpty: 'No Reels from followed authors yet.',
    followHelp: 'Follow authors to see their Reels here.', followingError: 'Could not load followed authors.',
    play: 'Play video', pause: 'Pause video', source: 'YouTube', loadMore: 'Load more', seek: 'Seek video', more: 'More', less: 'Less',
  },
  km: {
    following: 'Following', forYou: 'For You', search: 'ស្វែងរក', loading: 'កំពុងផ្ទុកវីដេអូ...', empty: 'មិនទាន់មានវីដេអូ',
    emptyBody: 'Reel YouTube ដែលបានផ្សាយនឹងបង្ហាញនៅទីនេះ។', error: 'មិនអាចទាញវីដេអូបាន', retry: 'សាកម្ដងទៀត',
    soundOn: 'បើកសំឡេង', soundOff: 'បិទសំឡេង', autoplaySound: 'បើកសំឡេងស្វ័យប្រវត្តិ', mutedAutoplay: 'ចាប់ផ្ដើមដោយគ្មានសំឡេង',
    speed: 'ល្បឿនចាក់', settings: 'ការកំណត់វីដេអូ', close: 'បិទការកំណត់',
    creatorProfile: 'ទំព័រអ្នកនិពន្ធ', follow: 'Follow អ្នកនិពន្ធ', liked: 'ចូលចិត្ត', save: 'រក្សាទុក', saved: 'បានរក្សាទុក',
    share: 'Echo', comments: 'មតិយោបល់', copied: 'បានចម្លង Link', shareFailed: 'មិនអាចចែករំលែកបាន',
    login: 'សូម Login ដើម្បីមើល Following។', followEmpty: 'មិនទាន់មាន Reel ពីអ្នកនិពន្ធដែលបាន Follow។',
    followHelp: 'Follow អ្នកនិពន្ធ ដើម្បីឃើញ Reel របស់ពួកគេ។', followingError: 'មិនអាចទាញបញ្ជី Following បាន។',
    play: 'ចាក់វីដេអូ', pause: 'ផ្អាកវីដេអូ', source: 'YouTube', loadMore: 'បង្ហាញបន្ថែម', seek: 'អូសទៅពេលវេលាវីដេអូ', more: 'More', less: 'Less',
  },
  zh: { following: '关注', forYou: '为你推荐', search: '搜索', loading: '正在加载视频...', empty: '暂无视频', emptyBody: '已发布的 Reel 显示在这里。', error: '无法加载视频', retry: '重试', soundOn: '打开声音', soundOff: '静音', autoplaySound: '自动播放声音', mutedAutoplay: '静音自动播放', speed: '播放速度', settings: '视频设置', close: '关闭设置', creatorProfile: '作者主页', follow: '关注作者', liked: '喜欢', save: '收藏', saved: '已收藏', share: '分享', comments: '评论', copied: '已复制链接', shareFailed: '无法分享链接', login: '请登录以查看关注内容。', followEmpty: '暂无关注作者的 Reel。', followHelp: '关注作者以观看他们的 Reel。', followingError: '无法加载关注列表。', play: '播放', pause: '暂停', source: 'YouTube', loadMore: '加载更多', seek: '调整视频进度', more: '展开', less: '收起' },
  ja: { following: 'フォロー中', forYou: 'おすすめ', search: '検索', loading: '動画を読み込み中...', empty: '動画がありません', emptyBody: '公開された Reel がここに表示されます。', error: '動画を読み込めません', retry: '再試行', soundOn: '音声をオン', soundOff: 'ミュート', autoplaySound: '自動再生音声', mutedAutoplay: 'ミュートで自動再生', speed: '再生速度', settings: '動画の設定', close: '閉じる', creatorProfile: '作者のページ', follow: '作者をフォロー', liked: 'いいね', save: '保存', saved: '保存済み', share: '共有', comments: 'コメント', copied: 'リンクをコピーしました', shareFailed: '共有できません', login: 'フォローを見るにはログインしてください。', followEmpty: 'フォロー中の作者の Reel はまだありません。', followHelp: '作者をフォローすると Reel が表示されます。', followingError: 'フォロー一覧を読み込めません。', play: '再生', pause: '一時停止', source: 'YouTube', loadMore: 'もっと見る', seek: '再生位置を変更', more: 'もっと見る', less: '閉じる' },
  ko: { following: '팔로잉', forYou: '추천', search: '검색', loading: '동영상 불러오는 중...', empty: '동영상 없음', emptyBody: '게시된 Reel이 여기에 표시됩니다.', error: '동영상 로드 실패', retry: '다시 시도', soundOn: '소리 켜기', soundOff: '음소거', autoplaySound: '자동 재생 소리', mutedAutoplay: '음소거 자동 재생', speed: '재생 속도', settings: '동영상 설정', close: '닫기', creatorProfile: '작가 프로필', follow: '작가 팔로우', liked: '좋아요', save: '저장', saved: '저장됨', share: '공유', comments: '댓글', copied: '링크 복사됨', shareFailed: '공유 실패', login: '팔로잉을 보려면 로그인하세요.', followEmpty: '팔로우한 작가의 Reel이 없습니다.', followHelp: '작가를 팔로우하면 Reel을 볼 수 있습니다.', followingError: '팔로잉 목록을 불러올 수 없습니다.', play: '재생', pause: '일시정지', source: 'YouTube', loadMore: '더 보기', seek: '영상 위치 이동', more: '더 보기', less: '접기' },
})

const API_BASE_URL = import.meta.env.VITE_API_URL ||
  (['localhost', '127.0.0.1'].includes(window.location.hostname)
    ? 'http://localhost:5000' : 'https://shadow-backend-kucw.onrender.com')
const PAGE_SIZE = 8
const LONG_PRESS_MS = 520

function formatActionCount(value) {
  const count = Number(value)
  return new Intl.NumberFormat('en', {
    notation: 'compact', maximumFractionDigits: 1,
  }).format(Number.isFinite(count) ? Math.max(0, count) : 0)
}



const AUTO_SCROLL_KEY = 'shadow_fast_auto_scroll_v1'
let reelNavigationCache = null

function getToken() {
  try {
    return getActiveReaderToken() || ''
  } catch { return '' }
}
function getStoredIds(key) {
  try {
    const data = JSON.parse(localStorage.getItem(key) || '[]')
    return Array.isArray(data) ? data.filter(x => typeof x === 'string').slice(0, 3000) : []
  } catch { return [] }
}
function youtubeId(value) {
  try {
    const url = new URL(String(value || '').trim())
    if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password) return ''
    const host = url.hostname.toLowerCase()
    const parts = url.pathname.split('/').filter(Boolean)
    let id = ''
    if (['youtu.be', 'www.youtu.be'].includes(host) && parts.length === 1) id = parts[0]
    else if (['youtube.com', 'www.youtube.com', 'm.youtube.com', 'youtube-nocookie.com', 'www.youtube-nocookie.com'].includes(host)) {
      if (parts.length === 1 && parts[0] === 'watch') id = url.searchParams.get('v') || ''
      else if (parts.length === 2 && ['shorts', 'embed', 'live'].includes(parts[0])) id = parts[1]
    }
    return /^[A-Za-z0-9_-]{11}$/.test(id) ? id : ''
  } catch { return '' }
}


// Server view quotas reset at midnight in Cambodia; this keeps an open Reel in sync.
function fastViewCambodiaDay() {
  return new Date(Date.now() + 7 * 60 * 60 * 1000).toISOString().slice(0, 10)
}

// Count unique media positions advanced by the actual player, never seek distance.
function accumulateFastReelWatch(tracker, position, speed, now) {
  if (typeof position !== 'number' || !Number.isFinite(position) ||
      position < 0 || !(tracker.duration > 0)) return

  const previous = tracker.lastMediaTime
  const elapsed = tracker.lastMediaAt ? Math.max(0, (now - tracker.lastMediaAt) / 1000) : 0
  tracker.lastMediaTime = position
  tracker.lastMediaAt = now

  const advance = position - previous
  const allowed = Math.max(1, Math.min(3, elapsed * Math.min(2, Math.max(0.25, speed)) + 0.75))
  if (!tracker.playing || document.visibilityState !== 'visible' ||
      !Number.isFinite(previous) || advance <= 0 || advance > allowed) return

  let from = Math.max(0, previous)
  let to = Math.min(tracker.duration, position)
  if (to <= from) return

  const merged = []
  for (const [start, end] of tracker.coverage) {
    if (end < from || start > to) merged.push([start, end])
    else {
      from = Math.min(from, start)
      to = Math.max(to, end)
    }
  }
  merged.push([from, to])
  merged.sort((a, b) => a[0] - b[0])
  tracker.coverage = merged
  tracker.watched = Math.min(tracker.duration,
    merged.reduce((total, [start, end]) => total + end - start, 0))
}


function VideoSlide({ video, active, soundEnabled, onSoundToggle, playbackSpeed,
  onOpenSettings, onAuthorOpen, onFollow, isFollowing, onNavigate,
  onSaveAuthRequired, onSaveError, onSaveSuccess,
  onLikeAuthRequired, onLikeError, onEcho, onComment, commentCount, echoCount,
  clearDisplay, onRestoreDisplay, onEnded, resumeState, t }) {

  const id = useMemo(() => youtubeId(video.video_url), [video.video_url])
  const frameRef = useRef(null)
  const gestureRef = useRef(null)
  const longPressTimerRef = useRef(null)
  const longPressedRef = useRef(false)
  const endedRef = useRef(false)
  const lastSwipeAtRef = useRef(0)
  const viewTrackerRef = useRef(null)
  const viewDebugEnabled = (() => {
    try { return new URLSearchParams(window.location.search).get('viewDebug') === '1' }
    catch { return false }
  })()
  const [viewDiagnostic, setViewDiagnostic] = useState({
    phase: 'WAITING_IFRAME', code: '', detail: '', http: 0, at: '',
  })
  const traceView = useCallback((phase, code = '', detail = '', http = 0) => {
    if (!viewDebugEnabled) return
    const item = {
      phase: String(phase).slice(0, 60),
      code: String(code).slice(0, 64),
      detail: String(detail).slice(0, 160),
      http: Number(http) || 0,
      at: new Date().toISOString(),
      videoId: String(video.id),
    }
    setViewDiagnostic(previous => previous.phase === item.phase &&
      previous.code === item.code && previous.detail === item.detail &&
      previous.http === item.http ? previous : item)
    try {
      const key = 'shadow_fast_view_diagnostics_v1'
      const existing = JSON.parse(sessionStorage.getItem(key) || '[]')
      const events = Array.isArray(existing) ? existing.slice(-29) : []
      events.push(item)
      sessionStorage.setItem(key, JSON.stringify(events))
    } catch {}
    if (phase === 'ERROR' || phase === 'PLAYER_TIMEOUT' || phase === 'IFRAME_TIMEOUT') {
      console.warn('[SHADOW_REEL_VIEW_DIAGNOSTIC]', item)
    }
  }, [viewDebugEnabled, video.id])
  const verifyCountReadback = useCallback(reported => {
    if (!viewDebugEnabled) return
    const expected = Number(reported)
    if (!Number.isSafeInteger(expected) || expected < 0) {
      traceView('ERROR', 'RPC_TOTAL_INVALID', `write_total=${String(reported)}`)
      return
    }
    void (async () => {
      try {
        const response = await fetch(
          `${API_BASE_URL}/api/fast/videos/${encodeURIComponent(video.id)}?view_check=${Date.now()}`,
          { cache: 'no-store' }
        )
        const payload = await response.json().catch(() => null)
        const actual = Number(payload?.video?.view_count)
        if (!response.ok || payload?.ok !== true ||
            payload?.video?.view_count == null || !Number.isSafeInteger(actual) || actual < 0) {
          traceView('ERROR', 'DB_READ_API_FAILED',
            `GET status=${response.status}; response_code=${String(payload?.code || 'unknown')}`, response.status)
          return
        }
        const confirmed = actual >= expected
        traceView(confirmed ? 'DB_READ_CONFIRMED' : 'ERROR',
          confirmed ? 'VIEW_WRITE_READ_MATCH' : 'VIEW_READ_COUNT_BEHIND',
          `write_total=${expected}; read_total=${actual}`, response.status)
      } catch (error) {
        traceView('ERROR', 'DB_READ_NETWORK_FAILED', String(error?.message || 'Readback request failed'))
      }
    })()
  }, [viewDebugEnabled, video.id, traceView])
  const resumeStartRef = useRef(active ? Math.max(0, Number(resumeState?.position) || 0) : 0)
  const resumeSeekRef = useRef(resumeStartRef.current)
  const resumeInitiallyPausedRef = useRef(active && resumeState?.wasPlaying === false)
  const resumePausedRef = useRef(resumeInitiallyPausedRef.current)
  const resumeTrackerRef = useRef(active ? resumeState?.tracker || null : null)
  const videoPositionRef = useRef(resumeStartRef.current)
  const videoDurationRef = useRef(0)
  const tapTimerRef = useRef(null)
  const lastTapRef = useRef(null)
  const likeButtonContainerRef = useRef(null)

  // Separate state for each Reel/playback visit. Never transfer a view to another video.
  useEffect(() => {
    const savedTracker = resumeTrackerRef.current
    const canResume = savedTracker?.videoId === video.id && savedTracker.day === fastViewCambodiaDay()
    const tracker = active && id ? (canResume ? savedTracker : {
      videoId: video.id,
      day: fastViewCambodiaDay(),
      createdAt: Date.now(),
      iframeLoadedAt: 0,
      playRequestedAt: 0,
      playConfirmedAt: 0,
      sawYoutubeEvent: false,
      timeoutReported: false,
      missingTokenReported: false,
      playing: false,
      ended: false,
      fastSent: false,
      fastInFlight: false,
      fastRetryAt: 0,
      fastFailures: 0,
      needsQualified: false,
      qualifiedSent: false,
      qualifiedInFlight: false,
      qualifiedRetryAt: 0,
      qualifiedFailures: 0,
      watched: 0,
      duration: 0,
      coverage: [],
      lastMediaTime: null,
      lastMediaAt: 0,
    }) : null
    if (tracker) {
      Object.assign(tracker, {
        suspended: false,
        playing: false,
        ended: false,
        lastMediaTime: null,
        lastMediaAt: 0,
        createdAt: Date.now(),
        iframeLoadedAt: 0,
        playRequestedAt: 0,
        playConfirmedAt: 0,
        sawYoutubeEvent: false,
        timeoutReported: false,
      })
    }
    resumeTrackerRef.current = tracker
    viewTrackerRef.current = tracker
    if (active) traceView(id ? 'IFRAME_WAIT' : 'ERROR', id ? 'WAITING_LOAD' : 'INVALID_YOUTUBE_URL',
      id ? 'Reel selected; waiting for YouTube iframe' : 'Video URL has no valid YouTube ID')
    return () => {
      if (tracker) {
        tracker.suspended = true
        tracker.playing = false
        tracker.lastMediaTime = null
        tracker.lastMediaAt = 0
      }
      if (viewTrackerRef.current === tracker) viewTrackerRef.current = null
    }
  }, [active, id, video.id, traceView])

  useEffect(() => {
    endedRef.current = false
    if (!active) {
      resumeTrackerRef.current = null
      resumeStartRef.current = 0
      resumeSeekRef.current = 0
      resumeInitiallyPausedRef.current = false
      resumePausedRef.current = false
    }
    videoPositionRef.current = active ? resumeStartRef.current : 0
    videoDurationRef.current = 0
    window.clearTimeout(tapTimerRef.current)
    tapTimerRef.current = null
    lastTapRef.current = null
  }, [id, active, video.id])
  const [playing, setPlaying] = useState(false)
  const [captionExpanded, setCaptionExpanded] = useState(false)
  const [captionHasMore, setCaptionHasMore] = useState(false)
  const captionMeasureRef = useRef(null)
  const captionExpandedRef = useRef(false)
  
  const {
    onPlay: studioPlay,
    onPause: studioPause,
    onEnded: studioEnd,
  } = useStudioPlaybackTracking(video.id)

  useEffect(() => {
    if (!active || !id) {
      studioEnd()
      return undefined
    }

    const handleStudioPlayerMessage = event => {
      if (event.source !== frameRef.current?.contentWindow) return
      if (!['https://www.youtube-nocookie.com', 'https://www.youtube.com'].includes(event.origin)) return

      let data = event.data
      try {
        if (typeof data === 'string') data = JSON.parse(data)
      } catch {
        return
      }

      const state = data?.event === 'onStateChange'
        ? data.info
        : data?.event === 'infoDelivery'
          ? data.info?.playerState
          : null

      if (state === 1) {
        if (captionExpandedRef.current) studioPause()
        else studioPlay()
      } else if (state === 0) {
        studioEnd()
      } else if ([2, 3, 5].includes(state)) {
        studioPause()
      }
    }

    window.addEventListener('message', handleStudioPlayerMessage)

    return () => {
      window.removeEventListener('message', handleStudioPlayerMessage)
      studioEnd()
    }
  }, [active, id, studioPlay, studioPause, studioEnd])

  const resumeAfterCaptionRef = useRef(false)
  const iframeUrl = id
    ? `https://www.youtube-nocookie.com/embed/${id}?autoplay=${resumeInitiallyPausedRef.current ? 0 : 1}&mute=1&playsinline=1&controls=0&enablejsapi=1&rel=0&start=${Math.floor(resumeStartRef.current)}&origin=${encodeURIComponent(window.location.origin)}`
    : ''

  const sendCommand = useCallback((name, args = []) => {
    frameRef.current?.contentWindow?.postMessage(
      JSON.stringify({ event: 'command', func: name, args }),
      'https://www.youtube-nocookie.com'
    )
  }, [])

  // Each video visit starts with a collapsed caption; do not carry reading state.
  useEffect(() => {
    captionExpandedRef.current = false
    resumeAfterCaptionRef.current = false
    setCaptionExpanded(false)
    setCaptionHasMore(false)
  }, [active, video.id])

  // Leaving the caption controls (clear display) closes reading mode cleanly.
  useEffect(() => {
    if (!clearDisplay || !captionExpandedRef.current) return
    captionExpandedRef.current = false
    setCaptionExpanded(false)
    const resume = resumeAfterCaptionRef.current && active
    resumeAfterCaptionRef.current = false
    if (resume) sendCommand('playVideo')
  }, [clearDisplay, active, sendCommand])

  // Measure the full caption separately from the collapsed 3-line display.
  // This detects text overflow without estimating by characters or language.
  useEffect(() => {
    if (!active || clearDisplay) return undefined
    const node = captionMeasureRef.current
    if (!node) return undefined

    const measure = () => {
      const lineHeight = Number.parseFloat(window.getComputedStyle(node).lineHeight) || 20
      setCaptionHasMore(node.getBoundingClientRect().height > lineHeight * 3 + 2)
    }
    const frame = window.requestAnimationFrame(measure)
    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null
    observer?.observe(node)
    window.addEventListener('resize', measure)
    return () => {
      window.cancelAnimationFrame(frame)
      observer?.disconnect()
      window.removeEventListener('resize', measure)
    }
  }, [active, clearDisplay, video.title, video.description])

  useEffect(() => {
    if (!active || !id) {
      setPlaying(false)
      return undefined
    }

    // Reset only today's quota/session state, never the accumulated total views in SQL.
    const checkDay = tracker => {
      const day = fastViewCambodiaDay()
      if (tracker.day === day) return
      Object.assign(tracker, {
        day,
        fastSent: false,
        fastInFlight: false,
        fastRetryAt: 0,
        fastFailures: 0,
        needsQualified: false,
        qualifiedSent: false,
        qualifiedInFlight: false,
        qualifiedRetryAt: 0,
        qualifiedFailures: 0,
        watched: 0,
        coverage: [],
        timeoutReported: false,
        missingTokenReported: false,
        lastMediaTime: null,
        lastMediaAt: 0,
      })
    }

    const submitQualifiedView = tracker => {
      if (!tracker || tracker.suspended || !tracker.needsQualified || tracker.qualifiedSent ||
          tracker.qualifiedInFlight || !(tracker.duration > 0) ||
          Date.now() < tracker.qualifiedRetryAt ||
          (!tracker.ended && document.visibilityState !== 'visible')) return

      const required = tracker.duration < 30
        ? Math.max(3, tracker.duration * 0.60)
        : Math.max(20, tracker.duration * 0.20)
      if (tracker.watched < required) return

      tracker.qualifiedInFlight = true
      traceView('API_REQUEST', 'QUALIFIED_SENT', `watched=${Math.round(tracker.watched)}s duration=${Math.round(tracker.duration)}s`)
      const day = tracker.day
      void recordFastReelViewV2(video.id, {
        mode: 'qualified',
        watchedSeconds: Math.min(tracker.watched, tracker.duration),
        durationSeconds: tracker.duration,
      }).then(result => {
        if (tracker.day !== day) return
        tracker.qualifiedFailures = 0
        const reason = result?.reason || ''
        if (result?.counted === true || reason === 'qualified_counted') {
          tracker.qualifiedSent = true
          tracker.needsQualified = false
          traceView('COUNTED', 'QUALIFIED_COUNTED', `server_total=${result?.view_count ?? 'unknown'}`, 200)
          verifyCountReadback(result?.view_count)
        } else if (reason === 'watch_time_pending') {
          traceView('SQL_RESPONSE', 'WATCH_TIME_PENDING', 'SQL requires more qualified watch time', 200)
          tracker.qualifiedRetryAt = Date.now() + 15000
        } else if (reason === 'qualification_session_required' || reason === 'fast_view_available') {
          traceView('SQL_RESPONSE', reason.toUpperCase(), 'SQL requests another Fast View', 200)
          tracker.needsQualified = false
          tracker.fastSent = false
          tracker.fastRetryAt = Date.now() + 1000
        } else if (reason === 'qualified_cooldown' || reason === 'reel_unavailable' ||
                   reason === 'invalid_watch_data') {
          traceView(reason === 'reel_unavailable' || reason === 'invalid_watch_data' ? 'ERROR' : 'SQL_RESPONSE',
            reason.toUpperCase(), 'SQL did not count qualified view', 200)
          tracker.qualifiedSent = true
          tracker.needsQualified = false
        } else {
          traceView('ERROR', reason || 'QUALIFIED_UNKNOWN_REASON', 'SQL did not count qualified view', 200)
          tracker.qualifiedRetryAt = Date.now() + 15000
        }
      }).catch(error => {
        if (tracker.day !== day) return
        tracker.qualifiedFailures = Math.min(4, tracker.qualifiedFailures + 1)
        tracker.qualifiedRetryAt = Date.now() + Math.min(60000, 15000 * tracker.qualifiedFailures)
        traceView('ERROR', error?.code || 'QUALIFIED_REQUEST_FAILED',
          error?.message || 'Qualified API request failed', error?.status)
        console.warn('[FAST_QUALIFIED_VIEW_ERROR]', error)
      }).finally(() => {
        if (tracker.day === day) tracker.qualifiedInFlight = false
      })
    }

    const submitFastView = tracker => {
      if (!tracker || tracker.suspended || !tracker.playing || tracker.fastSent || tracker.fastInFlight ||
          Date.now() < tracker.fastRetryAt) return
      // Book views also require a reader account. Do not spam the API for guests.
      let token = ''
      try { token = getToken() } catch { /* storage blocked */ }
      if (!token) {
        if (!tracker.missingTokenReported) {
          tracker.missingTokenReported = true
          traceView('ERROR', 'READER_TOKEN_MISSING', 'Reader login is required; no API request sent')
        }
        tracker.fastRetryAt = Date.now() + 15000
        return
      }
      tracker.missingTokenReported = false

      tracker.fastInFlight = true
      traceView('API_REQUEST', 'FAST_SENT', 'POST /api/fast/videos/:id/view/v2')
      const day = tracker.day
      void recordFastReelViewV2(video.id, { mode: 'fast' }).then(result => {
        if (tracker.day !== day) return
        tracker.fastFailures = 0
        const reason = result?.reason || ''
        if (result?.counted === true || reason === 'fast_counted') {
          tracker.fastSent = true
          tracker.needsQualified = false
          traceView('COUNTED', 'FAST_COUNTED', `server_total=${result?.view_count ?? 'unknown'}`, 200)
          verifyCountReadback(result?.view_count)
        } else if (result?.requires_qualified_view === true || reason === 'qualified_view_required') {
          traceView('SQL_RESPONSE', 'QUALIFIED_VIEW_REQUIRED', `fast_used=${result?.fast_used ?? 'unknown'}`, 200)
          tracker.fastSent = true
          tracker.needsQualified = true
          // Handle a Reel that ended before the Fast response arrived.
          submitQualifiedView(tracker)
        } else if (reason === 'fast_cooldown') {
          traceView('SQL_RESPONSE', 'FAST_COOLDOWN', 'SQL enforces one minute between Fast Views', 200)
          tracker.fastRetryAt = Date.now() + 61000
        } else if (reason === 'qualified_cooldown' || reason === 'reel_unavailable') {
          traceView(reason === 'reel_unavailable' ? 'ERROR' : 'SQL_RESPONSE',
            reason.toUpperCase(), 'SQL did not count Fast View', 200)
          tracker.fastSent = true
          tracker.needsQualified = false
        } else {
          traceView('ERROR', reason || 'FAST_UNKNOWN_REASON',
            `SQL returned counted=false; remaining=${result?.fast_remaining ?? 'unknown'}`, 200)
          tracker.fastFailures = Math.min(4, tracker.fastFailures + 1)
          tracker.fastRetryAt = Date.now() + Math.min(60000, 15000 * tracker.fastFailures)
          console.warn('[FAST_VIEW_NOT_COUNTED]', {
            videoId: video.id,
            reason: reason || 'missing_reason',
            fastRemaining: result?.fast_remaining ?? null,
          })
        }
      }).catch(error => {
        if (tracker.day !== day) return
        tracker.fastFailures = Math.min(4, tracker.fastFailures + 1)
        tracker.fastRetryAt = Date.now() + ([401, 403].includes(Number(error?.status))
          ? 60000
          : Math.min(60000, 15000 * tracker.fastFailures))
        traceView('ERROR', error?.code || 'FAST_REQUEST_FAILED',
          error?.message || 'Fast API request failed', error?.status)
        console.warn('[FAST_VIEW_V2_ERROR]', error)
      }).finally(() => {
        if (tracker.day === day) tracker.fastInFlight = false
      })
    }

    const onMessage = event => {
      if (event.source !== frameRef.current?.contentWindow) return
      if (!['https://www.youtube-nocookie.com', 'https://www.youtube.com'].includes(event.origin)) {
        traceView('ERROR', 'YOUTUBE_ORIGIN_MISMATCH', String(event.origin).slice(0, 100))
        return
      }
      let data = event.data
      try { if (typeof data === 'string') data = JSON.parse(data) } catch { return }
      if (!data || typeof data !== 'object') return

      const tracker = viewTrackerRef.current
      if (!tracker || tracker.suspended || tracker.videoId !== video.id) return
      checkDay(tracker)
      if (['onReady', 'onStateChange', 'infoDelivery', 'onError'].includes(data.event)) {
        if (!tracker.sawYoutubeEvent) traceView('YOUTUBE_MESSAGE', 'PLAYER_MESSAGE_RECEIVED', String(data.event))
        tracker.sawYoutubeEvent = true
      }
      if (data.event === 'onError') {
        traceView('ERROR', 'YOUTUBE_PLAYER_ERROR', `YouTube code=${String(data.info ?? 'unknown').slice(0, 50)}`)
        return
      }

      if (data.event === 'onReady') {
        traceView('PLAYER_READY', 'YOUTUBE_READY', 'YouTube iframe API is ready')
        sendCommand(soundEnabled ? 'unMute' : 'mute')
        if (resumeSeekRef.current > 0) {
          sendCommand('seekTo', [resumeSeekRef.current, true])
          resumeSeekRef.current = 0
          tracker.lastMediaTime = null
          tracker.lastMediaAt = 0
        }
        sendCommand(captionExpandedRef.current || resumePausedRef.current ? 'pauseVideo' : 'playVideo')
        sendCommand('getDuration')
        if (playbackSpeed !== 1) sendCommand('setPlaybackRate', [playbackSpeed])
      }

      if (data.event === 'infoDelivery') {
        const duration = data.info?.duration
        if (typeof duration === 'number' && Number.isFinite(duration) &&
            duration > 0 && duration <= 43200) {
          tracker.duration = duration
          videoDurationRef.current = duration
        }
        const position = data.info?.currentTime
        if (typeof position === 'number' && Number.isFinite(position) && position >= 0) {
          videoPositionRef.current = position
        }
        accumulateFastReelWatch(tracker, position, playbackSpeed, Date.now())
      }

      const state = data.event === 'onStateChange'
        ? data.info
        : data.event === 'infoDelivery' ? data.info?.playerState : null
      if (state === 1 && (captionExpandedRef.current || resumePausedRef.current)) {
        tracker.playing = false
        setPlaying(false)
        sendCommand('pauseVideo')
        return
      }
      if (state === 1) {
        if (!tracker.playConfirmedAt) {
          tracker.playConfirmedAt = Date.now()
          traceView('PLAYER_PLAYING', 'YOUTUBE_STATE_1', 'Playback confirmed; submitting Fast View')
        }
        if (!tracker.playing) {
          tracker.lastMediaTime = null
          tracker.lastMediaAt = 0
        }
        tracker.playing = true
        tracker.ended = false
        setPlaying(true)
        endedRef.current = false
        submitFastView(tracker)
      }
      if ([0, 2, 5].includes(state)) {
        tracker.playing = false
        setPlaying(false)
      }
      if (state === 0 && !endedRef.current) {
        tracker.ended = true
        endedRef.current = true
        submitQualifiedView(tracker)
        onEnded?.()
      }
    }

    const timer = window.setInterval(() => {
      const tracker = viewTrackerRef.current
      if (!tracker || tracker.suspended || tracker.videoId !== video.id) return
      checkDay(tracker)
      const now = Date.now()
      if (viewDebugEnabled && !tracker.timeoutReported) {
        if (!tracker.iframeLoadedAt && now - tracker.createdAt >= 12000) {
          tracker.timeoutReported = true
          traceView('IFRAME_TIMEOUT', 'YOUTUBE_IFRAME_NOT_LOADED', 'YouTube frame did not fire onLoad after 12 seconds')
        } else if (tracker.playRequestedAt && !tracker.playConfirmedAt &&
          now - tracker.playRequestedAt >= 10000) {
          tracker.timeoutReported = true
          traceView('PLAYER_TIMEOUT', tracker.sawYoutubeEvent ? 'YOUTUBE_PLAYING_NOT_CONFIRMED' : 'YOUTUBE_PLAYER_EVENTS_MISSING',
            tracker.sawYoutubeEvent ? 'YouTube responded but never reported playerState=1' : 'No onReady/onStateChange/infoDelivery received')
        }
      }
      if (tracker.playing && document.visibilityState === 'visible') {
        submitFastView(tracker)
      }
      if (tracker.playing || tracker.ended) submitQualifiedView(tracker)
    }, 1000)

    window.addEventListener('message', onMessage)
    return () => {
      window.clearInterval(timer)
      window.removeEventListener('message', onMessage)
    }
  }, [active, id, video.id, soundEnabled, playbackSpeed, sendCommand, onEnded, traceView, verifyCountReadback, viewDebugEnabled])

  useEffect(() => {
    if (!active) return undefined
    sendCommand(soundEnabled ? 'unMute' : 'mute')
    return undefined
  }, [active, soundEnabled, sendCommand])

  useEffect(() => {
    if (!active) return undefined
    sendCommand('setPlaybackRate', [playbackSpeed])
    return undefined
  }, [active, playbackSpeed, sendCommand])

  useEffect(() => () => {
    window.clearTimeout(longPressTimerRef.current)
    window.clearTimeout(tapTimerRef.current)
  }, [])

  const handlePlayerLoad = () => {
    const tracker = viewTrackerRef.current
    if (tracker && tracker.videoId === video.id) {
      tracker.iframeLoadedAt = Date.now()
      tracker.playRequestedAt = Date.now()
      tracker.playConfirmedAt = 0
      tracker.timeoutReported = false
    }
    traceView('IFRAME_LOADED', 'YOUTUBE_IFRAME_LOADED', 'Registering player events and requesting autoplay')
    frameRef.current?.contentWindow?.postMessage(
      JSON.stringify({ event: 'listening', id }), 'https://www.youtube-nocookie.com'
    )
    sendCommand(soundEnabled ? 'unMute' : 'mute')
    sendCommand(captionExpandedRef.current || resumePausedRef.current ? 'pauseVideo' : 'playVideo')
    if (playbackSpeed !== 1) sendCommand('setPlaybackRate', [playbackSpeed])
  }
  const togglePlayback = () => {
    if (!active || !id || captionExpandedRef.current) return
    const tracker = viewTrackerRef.current
    if (!playing && tracker) {
      tracker.playRequestedAt = Date.now()
      tracker.playConfirmedAt = 0
      tracker.timeoutReported = false
      traceView('PLAY_COMMAND', 'PLAY_REQUESTED', 'Waiting for YouTube to confirm actual playback')
    } else if (playing) {
      traceView('PLAY_COMMAND', 'PAUSE_REQUESTED', 'Waiting for YouTube pause response')
    }
    resumePausedRef.current = false
    sendCommand(playing ? 'pauseVideo' : 'playVideo')
  }

  const openCreator = username => {
    if (!username) return
    if (!active) { onAuthorOpen(username); return }
    const tracker = viewTrackerRef.current
    const wasPlaying = playing || (captionExpandedRef.current && resumeAfterCaptionRef.current) ||
      (!tracker?.playConfirmedAt && !resumePausedRef.current)
    if (tracker) {
      tracker.suspended = true
      tracker.playing = false
      tracker.lastMediaTime = null
      tracker.lastMediaAt = 0
    }
    sendCommand('pauseVideo')
    studioPause()
    onAuthorOpen(username, {
      videoId: String(video.id),
      position: videoPositionRef.current,
      wasPlaying,
      tracker,
    })
  }

  const seekBySeconds = seconds => {
    if (!active || !id || captionExpandedRef.current || !Number.isFinite(seconds)) return
    const duration = videoDurationRef.current
    if (!(duration > 0)) {
      sendCommand('getDuration')
      sendCommand('getCurrentTime')
      return
    }
    const next = Math.max(0, Math.min(duration, videoPositionRef.current + seconds))
    videoPositionRef.current = next
    // A seek never contributes its skipped interval to qualified watch time.
    const tracker = viewTrackerRef.current
    if (tracker) {
      tracker.lastMediaTime = null
      tracker.lastMediaAt = 0
    }
    sendCommand('seekTo', [next, true])
  }

  const likeFromDoubleTap = () => {
    // Reuse the existing button/hook, including its auth, pending and like checks.
    const button = likeButtonContainerRef.current?.querySelector('button[aria-pressed]')
    if (!button || button.getAttribute('aria-pressed') === 'true' ||
        button.getAttribute('aria-busy') === 'true') return
    button.click()
  }

  const handleVideoClick = event => {
    if (!active || !id) return
    if (longPressedRef.current || Date.now() - lastSwipeAtRef.current < 400) return
    if (clearDisplay) { onRestoreDisplay?.(); return }
    if (captionExpandedRef.current) return

    // Keyboard activation is an immediate Play/Pause, unlike touch double-tap.
    if (event.detail === 0) {
      window.clearTimeout(tapTimerRef.current)
      lastTapRef.current = null
      togglePlayback()
      return
    }

    const now = Date.now()
    const previous = lastTapRef.current
    if (previous && now - previous.time <= 300 &&
        Math.hypot(event.clientX - previous.x, event.clientY - previous.y) < 90) {
      window.clearTimeout(tapTimerRef.current)
      tapTimerRef.current = null
      lastTapRef.current = null
      likeFromDoubleTap()
      return
    }

    window.clearTimeout(tapTimerRef.current)
    lastTapRef.current = { time: now, x: event.clientX, y: event.clientY }
    tapTimerRef.current = window.setTimeout(() => {
      tapTimerRef.current = null
      lastTapRef.current = null
      togglePlayback()
    }, 305)
  }

  const expandCaption = () => {
    if (!active || captionExpandedRef.current) return
    window.clearTimeout(longPressTimerRef.current)
    resumeAfterCaptionRef.current = playing
    captionExpandedRef.current = true
    setCaptionExpanded(true)
    sendCommand('pauseVideo')
    setPlaying(false)
  }

  const collapseCaption = () => {
    if (!captionExpandedRef.current) return
    captionExpandedRef.current = false
    setCaptionExpanded(false)
    const shouldResume = resumeAfterCaptionRef.current && active
    resumeAfterCaptionRef.current = false
    if (shouldResume) sendCommand('playVideo')
  }

  const clearLongPress = () => window.clearTimeout(longPressTimerRef.current)
  const handleDown = event => {
    if (event.button !== undefined && event.button !== 0) return
    clearLongPress()
    longPressedRef.current = false
    gestureRef.current = { x: event.clientX, y: event.clientY, pointerId: event.pointerId }
    if (!clearDisplay) {
      longPressTimerRef.current = window.setTimeout(() => {
        longPressedRef.current = true
        gestureRef.current = null
        onOpenSettings()
      }, LONG_PRESS_MS)
    }
    try { event.currentTarget.setPointerCapture(event.pointerId) } catch { /* safe fallback */ }
  }
  const handleMove = event => {
    const start = gestureRef.current
    if (start && Math.hypot(event.clientX - start.x, event.clientY - start.y) > 12) clearLongPress()
  }
  const handleUp = event => {
    clearLongPress()
    const start = gestureRef.current
    gestureRef.current = null
    if (longPressedRef.current || !start || start.pointerId !== event.pointerId) return
    const dx = event.clientX - start.x
    const dy = event.clientY - start.y
    if (Math.abs(dy) >= 48 && Math.abs(dy) > Math.abs(dx) * 1.2) {
      window.clearTimeout(tapTimerRef.current)
      tapTimerRef.current = null
      lastTapRef.current = null
      lastSwipeAtRef.current = Date.now()
      onNavigate(dy < 0 ? 1 : -1)
    }
  }
  const handleSoundDown = event => {
    if (event.button !== undefined && event.button !== 0) return
    event.stopPropagation()
    clearLongPress()
    longPressedRef.current = false
    longPressTimerRef.current = window.setTimeout(() => {
      longPressedRef.current = true
      onOpenSettings()
    }, LONG_PRESS_MS)
  }
  const handleSoundClick = () => {
    clearLongPress()
    if (longPressedRef.current) { longPressedRef.current = false; return }
    onSoundToggle(!soundEnabled)
  }

  const creator = video.creator
  return (
    <article data-fast-slide className="relative h-full w-full shrink-0 snap-start overflow-hidden bg-black text-white" aria-label={video.title}
      onPointerDownCapture={event => {
        if (event.target?.type === 'range' && viewTrackerRef.current) {
          viewTrackerRef.current.lastMediaTime = null
          viewTrackerRef.current.lastMediaAt = 0
        }
      }}
      onKeyDownCapture={event => {
        if (event.target?.type === 'range' && viewTrackerRef.current) {
          viewTrackerRef.current.lastMediaTime = null
          viewTrackerRef.current.lastMediaAt = 0
        }
      }}>
      {active && viewDebugEnabled ? (
        <div role="status" aria-live="polite"
          className="pointer-events-auto absolute left-3 right-3 top-3 z-[70] rounded-xl border border-yellow-300/70 bg-black/90 px-3 py-2 text-[11px] leading-5 text-white shadow-lg">
          <div className="flex items-center justify-between gap-2">
            <span className="font-bold text-yellow-300">REEL VIEW DIAGNOSTIC</span>
            <button type="button" className="rounded bg-white/20 px-2 py-0.5 font-semibold" onClick={event => {
              event.stopPropagation()
              const report = `Video: ${video.id}\nPhase: ${viewDiagnostic.phase}\nCode: ${viewDiagnostic.code}\nDetail: ${viewDiagnostic.detail}\nHTTP: ${viewDiagnostic.http || '-'}\nTime: ${viewDiagnostic.at}`
              navigator.clipboard?.writeText(report).catch(() => {})
            }}>Copy</button>
          </div>
          <p className="font-mono break-all">{viewDiagnostic.phase} · {viewDiagnostic.code || '-'}</p>
          <p className="break-words text-white/80">{viewDiagnostic.detail || 'Waiting for next event'}{viewDiagnostic.http ? ` · HTTP ${viewDiagnostic.http}` : ''}</p>
          <p className="font-mono text-[10px] text-white/60">{String(video.id).slice(0, 8)} · {viewDiagnostic.at ? viewDiagnostic.at.slice(11, 19) : 'waiting'}</p>
        </div>
      ) : null}
      {active && id ? (
        <iframe ref={frameRef} title={video.title || 'YouTube'} src={iframeUrl} onLoad={handlePlayerLoad}
          className="pointer-events-none absolute inset-0 h-full w-full" allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
          referrerPolicy="strict-origin-when-cross-origin" allowFullScreen />
      ) : (
        <div className="absolute inset-0 flex items-center justify-center bg-black">
          {(video.thumbnail_url || id) ? (
            <img src={video.thumbnail_url || `https://img.youtube.com/vi/${id}/hqdefault.jpg`}
              alt="" loading="lazy" className="absolute inset-0 h-full w-full object-contain opacity-80" />
          ) : null}
        </div>
      )}

      {active && id ? (
        <>
          <button type="button" aria-label={t(playing ? 'fastReels.pause' : 'fastReels.play')}
            className="absolute inset-0 z-10 h-full w-full touch-none"
            onPointerDown={handleDown} onPointerMove={handleMove} onPointerUp={handleUp}
            onPointerCancel={() => { clearLongPress(); gestureRef.current = null }}
            onContextMenu={event => { event.preventDefault(); clearLongPress(); onOpenSettings() }}
            onClick={handleVideoClick}
          />
          {!playing && !captionExpanded && !clearDisplay ? (
            <div className="pointer-events-none absolute inset-0 z-[11] flex items-center justify-center gap-5">
              <button type="button" aria-label="Back 10 seconds" title="Back 10 seconds"
                className="pointer-events-auto relative flex h-12 w-12 items-center justify-center rounded-full bg-black/45 text-white"
                onClick={event => { event.stopPropagation(); seekBySeconds(-10) }}>
                <RotateCcw size={31} strokeWidth={1.8} aria-hidden="true" />
                <span className="absolute top-[20px] text-[9px] font-semibold leading-none" aria-hidden="true">10</span>
              </button>
              <button type="button" aria-label={t('fastReels.play')}
                className="pointer-events-auto flex h-14 w-14 items-center justify-center rounded-full bg-black/50 text-white"
                onClick={event => { event.stopPropagation(); togglePlayback() }}>
                <Play size={27} fill="currentColor" aria-hidden="true" />
              </button>
              <button type="button" aria-label="Forward 10 seconds" title="Forward 10 seconds"
                className="pointer-events-auto relative flex h-12 w-12 items-center justify-center rounded-full bg-black/45 text-white"
                onClick={event => { event.stopPropagation(); seekBySeconds(10) }}>
                <RotateCw size={31} strokeWidth={1.8} aria-hidden="true" />
                <span className="absolute top-[20px] text-[9px] font-semibold leading-none" aria-hidden="true">10</span>
              </button>
            </div>
          ) : null}
        </>
      ) : null}

      <div className={clearDisplay ? 'hidden' : ''}>
      <div className={`pointer-events-none absolute inset-x-0 bottom-0 z-[12] bg-gradient-to-t ${
        captionExpanded
          ? 'h-[70%] from-black/95 via-black/60 to-transparent'
          : 'h-56 from-black/85 to-transparent'
      }`} />
      <div className="pointer-events-none absolute bottom-[72px] left-3 right-16 z-20 flex min-h-0 flex-col"
        style={captionExpanded ? { maxHeight: '50%' } : undefined}>
        {creator?.page_username ? (
          <button type="button" onClick={() => openCreator(creator.page_username)}
            className="pointer-events-auto mb-2 flex max-w-full shrink-0 items-center gap-2 text-left">
            {creator.avatar_url ? (
              <img src={creator.avatar_url} alt="" loading="lazy" className="h-8 w-8 rounded-full object-cover ring-1 ring-white/80" />
            ) : <span className="flex h-8 w-8 items-center justify-center rounded-full bg-white/20 text-sm">{String(creator.page_name || 'A')[0]}</span>}
            <span className="max-w-[230px] truncate text-[13px] font-bold drop-shadow-md">{creator.page_name || creator.page_username}</span>
          </button>
        ) : null}
        <div className="pointer-events-none invisible absolute inset-x-0 top-0" aria-hidden="true">
          <p ref={captionMeasureRef} className="break-words whitespace-pre-line text-[13px] leading-5">
            <span className="font-semibold">{video.title}</span>
            {video.description ? <span>{'\n'}{video.description}</span> : null}
          </p>
        </div>
        <div data-fast-caption-scroll={captionExpanded ? 'true' : undefined}
          className={captionExpanded
            ? 'pointer-events-auto min-h-0 flex-1 overflow-y-auto overscroll-contain touch-pan-y pr-1'
            : 'pointer-events-auto cursor-pointer'}
          tabIndex={captionExpanded ? 0 : undefined}
          onClick={event => {
            event.stopPropagation()
            if (!captionExpanded && captionHasMore) expandCaption()
          }}
          onPointerDown={event => event.stopPropagation()}
          onPointerMove={event => event.stopPropagation()}
          onPointerUp={event => event.stopPropagation()}
          onTouchMove={event => event.stopPropagation()}
          onWheel={event => {
            if (captionExpanded) event.stopPropagation()
          }}
          onKeyDown={event => {
            if (captionExpanded && ['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown'].includes(event.key)) event.stopPropagation()
            if (!captionExpanded && captionHasMore && (event.key === 'Enter' || event.key === ' ')) {
              event.preventDefault()
              event.stopPropagation()
              expandCaption()
            }
          }}>
          <p className={`break-words whitespace-pre-line text-[13px] leading-5 text-white/95 drop-shadow-md ${
            captionExpanded ? '' : 'line-clamp-3'
          }`}>
            <span className="font-semibold">{video.title}</span>
            {video.description ? <span className="font-normal text-white/90">{'\n'}{video.description}</span> : null}
          </p>
        </div>
        {(captionHasMore || captionExpanded) ? (
          <button type="button" aria-expanded={captionExpanded}
            onClick={event => {
              event.stopPropagation()
              if (captionExpanded) collapseCaption()
              else expandCaption()
            }}
            className="pointer-events-auto mt-1 w-fit shrink-0 py-1 text-left text-[13px] font-semibold text-white drop-shadow-md">
            {t(captionExpanded ? 'fastReels.less' : 'fastReels.more')}
          </button>
        ) : null}
      </div>

      {active ? (
        <div className="absolute bottom-[72px] right-2 z-30 flex w-12 flex-col items-center gap-3 text-white">
          {creator?.page_username ? (
            <div className="relative mb-1">
              <button type="button" onClick={() => openCreator(creator.page_username)} aria-label={t('fastReels.creatorProfile')}
                className="flex h-10 w-10 items-center justify-center overflow-hidden rounded-full border-2 border-white bg-gray-700">
                {creator.avatar_url ? <img src={creator.avatar_url} alt="" className="h-full w-full object-cover" /> : <span className="text-xs font-bold">{String(creator.page_name || 'A')[0]}</span>}
              </button>
              {!isFollowing ? <button type="button" aria-label={t('fastReels.follow')} onClick={() => onFollow(video)}
                className="absolute -bottom-1.5 left-1/2 flex h-5 w-5 -translate-x-1/2 items-center justify-center rounded-full bg-pink-600 text-white">
                <Plus size={15}/>
              </button> : <span className="absolute -bottom-1 left-1/2 flex h-4 w-4 -translate-x-1/2 items-center justify-center rounded-full bg-green-600"><Check size={11}/></span>}
            </div>
          ) : null}
          
<div ref={likeButtonContainerRef}>
  <FastReelLikeButton
    videoId={video.id}
    active={active}
    initialCount={video.like_count ?? null}
    onAuthRequired={onLikeAuthRequired}
    onError={onLikeError}
  />
</div>

          <button type="button" aria-label={t('fastReels.comments')} onClick={() => onComment(video)}
            className="flex min-h-12 w-12 flex-col items-center justify-center gap-0.5 drop-shadow-lg">
            <span className="flex h-8 items-center justify-center"><MessageCircle size={25}/></span>
            <span className="min-h-[15px] text-[11px] font-semibold leading-none tabular-nums">
              {formatActionCount(commentCount)}
            </span>
          </button>
          <FastReelSaveButton
            video={video}
            active={active}
            onAuthRequired={onSaveAuthRequired}
            onError={onSaveError}
            onSuccess={onSaveSuccess}
          />
          <button type="button" aria-label="Echo Reel" onClick={() => onEcho(video)}
            className="flex min-h-12 w-12 flex-col items-center justify-center gap-0.5 text-white drop-shadow-lg">
            <span className="flex h-8 items-center justify-center">
              <img src="/assets/Icons/echo.svg" alt="" aria-hidden="true"
                className="h-[25px] w-[25px] object-contain brightness-0 invert" />
            </span>
            <span className="min-h-[15px] text-[11px] font-semibold leading-none tabular-nums">
              {formatActionCount(echoCount)}
            </span>
          </button>
          {(!soundEnabled || !playing) ? (
            <button type="button" aria-label={t(soundEnabled ? 'fastReels.soundOff' : 'fastReels.soundOn')}
              onPointerDown={handleSoundDown} onPointerUp={clearLongPress} onPointerCancel={clearLongPress}
              onPointerLeave={clearLongPress}
              onContextMenu={event => {
                event.preventDefault()
                clearLongPress()
                longPressedRef.current = true
                onOpenSettings()
              }}
              onClick={handleSoundClick}
              className="flex h-9 w-9 items-center justify-center rounded-full bg-black/40 drop-shadow-lg">
              {soundEnabled ? <Volume2 size={21}/> : <VolumeX size={21}/>}
            </button>
          ) : null}
        </div>
           ) : null}
            </div>

      <FastReelSeekBar
        active={active}
        videoId={id}
        frameRef={frameRef}
        visible={!clearDisplay && !playing}
        t={t}
      />
    </article>
  )
}

export default function FastReelsPage({ embedded = false }) {
  const navigate = useNavigate()
  const { t } = useDisplayTranslation()
  const location = useLocation()
  const useMainFooter = location.state?.fromMainFooter === true
  const requestedReelId =
  new URLSearchParams(location.search).get('reel') || ''
  const openLinkedComments = new URLSearchParams(location.search).get('comments') === '1'
  const ownerReturnPath =
  location.state?.fromAuthorReel === true &&
  typeof location.state?.returnTo === 'string' &&
  /^\/author\/(?:reel\/studio(?:\/[^?#]*)?|page(?:\/[^?#]*)?)(?:[?#].*)?$/.test(location.state.returnTo)
    ? location.state.returnTo
    : ''
  const [initialCache] = useState(() => {
    const saved = reelNavigationCache
    return saved?.key === location.key && saved.token === getToken() &&
      saved.embedded === embedded && saved.requestedReelId === requestedReelId ? saved : null
  })
  const initialCacheRef = useRef(initialCache)
  useEffect(() => {
    if (initialCache && reelNavigationCache === initialCache) reelNavigationCache = null
  }, [initialCache])
  const viewportRef = useRef(null)
  const loadingRef = useRef(false)
  const nextOffset = useRef(initialCache?.offset || 0)
  const hasMoreRef = useRef(initialCache?.hasMore ?? true)
  const activeIndexRef = useRef(initialCache?.index || 0)
  const navigationLockUntilRef = useRef(0)
  const [videos, setVideos] = useState(initialCache?.videos || [])
  const [feedTab, setFeedTab] = useState(initialCache?.feedTab || 'forYou')
  const [activeIndex, setActiveIndex] = useState(initialCache?.index || 0)
  const [soundEnabled, setSoundEnabled] = useState(initialCache?.soundEnabled ?? false)
  const [playbackSpeed, setPlaybackSpeed] = useState(initialCache?.playbackSpeed || 1)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [dismissedLinkReelId, setDismissedLinkReelId] = useState(initialCache?.dismissedLinkReelId || '')

useEffect(() => {
  if (initialCache?.key !== location.key) setDismissedLinkReelId('')
}, [requestedReelId, location.key, initialCache])

  const [echoVideo, setEchoVideo] = useState(null)
  const [echoCounts, setEchoCounts] = useState(initialCache?.echoCounts || {})
  const [commentVideo, setCommentVideo] = useState(null)
  const openedLinkedCommentsRef = useRef(initialCache?.openedLinkedComments || '')
  const [commentCounts, setCommentCounts] = useState(initialCache?.commentCounts || {})
  const [clearDisplay, setClearDisplay] = useState(false)

const [autoScroll, setAutoScroll] = useState(() => {
  try {
    return localStorage.getItem(AUTO_SCROLL_KEY) === '1'
  } catch {
    return false
  }
})


useEffect(() => {
  try {
    localStorage.setItem(
      AUTO_SCROLL_KEY,
      autoScroll ? '1' : '0'
    )
  } catch {
    // Storage unavailable
  }
}, [autoScroll])

useEffect(() => {
  const frame = window.requestAnimationFrame(() => {
    const root = viewportRef.current
    if (!root) return

    root.scrollTo({
      top: activeIndexRef.current * root.clientHeight,
      behavior: 'instant',
    })
  })

  return () => window.cancelAnimationFrame(frame)
}, [clearDisplay])
  const [loading, setLoading] = useState(!initialCache?.videos?.length)
  const [error, setError] = useState('')
  const [hasMore, setHasMore] = useState(initialCache?.hasMore ?? true)
  const [followedIds, setFollowedIds] = useState(() => new Set(initialCache?.followedIds || []))
  const [followingReady, setFollowingReady] = useState(initialCache?.followingReady ?? false)
  const [followingError, setFollowingError] = useState(initialCache?.followingError || '')
  
  const [notice, setNotice] = useState('')
  const toastTimerRef = useRef(null)
  const followedLoaderRef = useRef(false)

  const showNotice = useCallback(message => {
    setNotice(message)
    window.clearTimeout(toastTimerRef.current)
    toastTimerRef.current = window.setTimeout(() => setNotice(''), 2600)
  }, [])
  useEffect(() => () => window.clearTimeout(toastTimerRef.current), [])

  
const {
  hiddenIds,
  hide,
  undo,
  undoItem,
  feedbackReady,
  feedbackError,
  retryFeedback,
} = useFastNotInterested(
  error => showNotice(
    error?.message || 'Unable to save Reel feedback'
  )
)


  const loadMore = useCallback(async () => {
    if (loadingRef.current || !hasMoreRef.current) return
    loadingRef.current = true
    setLoading(true)
    setError('')
    try {
      const response = await fetch(`${API_BASE_URL}/api/fast/videos?limit=${PAGE_SIZE}&offset=${nextOffset.current}`, { cache: 'no-store' })
      const payload = await response.json().catch(() => ({}))
      if (!response.ok || payload.ok !== true || !Array.isArray(payload.videos)) throw new Error(payload.message || 'Unable to load videos')
      const rows = payload.videos.filter(row => youtubeId(row.video_url))
      const previousOffset = nextOffset.current
      const newOffset = Number(payload.pagination?.next_offset)
      nextOffset.current = Number.isSafeInteger(newOffset) && newOffset >= nextOffset.current
        ? newOffset : nextOffset.current + payload.videos.length
      hasMoreRef.current = Boolean(payload.pagination?.has_more) && nextOffset.current > previousOffset
      setHasMore(hasMoreRef.current)
      setVideos(current => {
        const seen = new Set(current.map(row => row.id))
        return [...current, ...rows.filter(row => !seen.has(row.id))]
      })
    } catch (err) { setError(err.message || 'Unable to load videos') }
    finally { loadingRef.current = false; setLoading(false) }
  }, [])

  useEffect(() => {
    if (requestedReelId || videos.length) return undefined
    let lastCheck = Date.now()
    const recheck = () => {
      const now = Date.now()
      if (document.visibilityState !== 'visible' || now - lastCheck < 60000 || loadingRef.current) return
      lastCheck = now
      nextOffset.current = 0
      hasMoreRef.current = true
      activeIndexRef.current = 0
      setHasMore(true)
      setActiveIndex(0)
      setVideos([])
      void loadMore()
    }
    window.addEventListener('focus', recheck)
    document.addEventListener('visibilitychange', recheck)
    return () => {
      window.removeEventListener('focus', recheck)
      document.removeEventListener('visibilitychange', recheck)
    }
  }, [requestedReelId, videos.length, loadMore])

  const loadFollowing = useCallback(async () => {
    const token = getToken()
    if (!token) { setFollowingError(t('fastReels.login')); setFollowingReady(true); return }
    if (followedLoaderRef.current) return
    followedLoaderRef.current = true
    setFollowingError('')
    try {
      const all = new Set()
      let page = 1
      let hasNext = true
      // Paginate only the existing follow list, not a request per creator.
      while (hasNext && page <= 10) {
        const response = await fetch(`${API_BASE_URL}/api/authors/following?limit=50&page=${page}`, {
          headers: { Authorization: `Bearer ${token}` }, cache: 'no-store',
        })
        const data = await response.json().catch(() => ({}))
        if (!response.ok || data.ok === false || !Array.isArray(data.author_pages)) throw new Error(data.message || t('fastReels.followingError'))
        data.author_pages.forEach(author => { if (author.user_id) all.add(String(author.user_id)) })
        hasNext = Boolean(data.has_next)
        page += 1
      }
      setFollowedIds(all)
    } catch (err) { setFollowingError(err.message || t('fastReels.followingError')) }
    finally { setFollowingReady(true); followedLoaderRef.current = false }
  }, [t])


// A saved Reel opens via /fast?reel=<video UUID>. Fetch this specific video
// rather than opening the generic For You feed. The existing Share sheet,
// Save button, and feed pagination are unchanged.
useEffect(() => {
  if (!requestedReelId || (initialCache?.key === location.key && initialCache.requestedReelId === requestedReelId)) return undefined
  if (!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(requestedReelId)) {
    showNotice('Invalid Reel link')
    return undefined
  }

  const controller = new AbortController()
  let disposed = false

  async function loadRequestedReel() {
    try {
      const response = await fetch(
        `${API_BASE_URL}/api/fast/videos/${encodeURIComponent(requestedReelId)}`,
        { signal: controller.signal, cache: 'no-store' }
      )
      const payload = await response.json().catch(() => ({}))
      if (!response.ok || payload.ok !== true || !payload.video?.id || !youtubeId(payload.video.video_url)) {
        throw new Error(payload.message || 'Reel is unavailable')
      }
      if (disposed) return

      // Pin only the requested Reel to the top, with no duplicate slide.
      setVideos(current => [
        payload.video,
        ...current.filter(row => String(row.id) !== String(payload.video.id)),
      ])
      setFeedTab('forYou')
      activeIndexRef.current = 0
      setActiveIndex(0)
      navigationLockUntilRef.current = Date.now() + 250

      window.requestAnimationFrame(() => {
        if (!disposed) viewportRef.current?.scrollTo({ top: 0, behavior: 'instant' })
      })
    } catch (error) {
      if (!disposed && error?.name !== 'AbortError') {
        showNotice(error?.message || 'Unable to open Reel')
      }
    }
  }

  void loadRequestedReel()
  return () => {
    disposed = true
    controller.abort()
  }
}, [requestedReelId, showNotice, location.key, initialCache])

  useEffect(() => { if (!initialCache?.videos?.length) loadMore() }, [loadMore, initialCache])
  useEffect(() => { if (feedTab === 'following' && !followingReady) loadFollowing() }, [feedTab, followingReady, loadFollowing])

  


const visibleVideos = useMemo(() => {
  // Wait until Not interested feedback is fully loaded.
  if (!feedbackReady || feedbackError) return []

  const available = videos.filter(video => {
    const id = String(video.id)

    const openedByDirectLink =
      requestedReelId === id &&
      dismissedLinkReelId !== id

    return openedByDirectLink || !hiddenIds.has(id)
  })

  return feedTab === 'following'
    ? available.filter(
        video => followedIds.has(String(video.user_id))
      )
    : available
}, [
  feedTab,
  followedIds,
  videos,
  hiddenIds,
  requestedReelId,
  dismissedLinkReelId,
  feedbackReady,
  feedbackError,
])



  // Reuse existing Echo V2 source summary, only for the visible Reel.
  // Failed counts retain a stable '0' display; clicking Echo still shows API errors.
  useEffect(() => {
  if (!openLinkedComments || !requestedReelId) return
  if (openedLinkedCommentsRef.current === requestedReelId) return
  const video = visibleVideos.find(item => String(item.id) === requestedReelId)
  if (!video) return
  openedLinkedCommentsRef.current = requestedReelId
  setCommentVideo(video)
}, [openLinkedComments, requestedReelId, visibleVideos])
  const activeEchoReelId = visibleVideos[
    Math.min(activeIndex, Math.max(0, visibleVideos.length - 1))
  ]?.id || ''
  useEffect(() => {
    if (!activeEchoReelId) return undefined
    const controller = new AbortController()
    fetch(`${API_BASE_URL}/api/echo-v2/source/fast_video/${encodeURIComponent(activeEchoReelId)}?limit=1`, {
      signal: controller.signal,
      cache: 'no-store',
    })
      .then(response => response.json().then(data => ({ ok: response.ok, data })))
      .then(({ ok, data }) => {
        if (!controller.signal.aborted && ok && data.ok === true) {
          setEchoCounts(current => ({
            ...current,
            [String(activeEchoReelId)]: Math.max(0, Number(data.echo_count || 0)),
          }))
        }
      })
      .catch(() => { /* Echo count is optional before the backend migration. */ })
    return () => controller.abort()
  }, [activeEchoReelId])

  const onFastCommentCount = useCallback((reelId, count) => {
    setCommentCounts(current => ({
      ...current,
      [String(reelId)]: Math.max(0, Number(count || 0)),
    }))
  }, [])

  // Only read the active Reel's comment count, not every slide in the feed.
  // The comment sheet reports its authoritative updated count after mutations.
  const activeCommentReelId = visibleVideos[Math.min(activeIndex, Math.max(0, visibleVideos.length - 1))]?.id || ''
  useEffect(() => {
    if (!activeCommentReelId) return undefined
    const controller = new AbortController()
    fetch(`${API_BASE_URL}/api/fast/videos/${encodeURIComponent(activeCommentReelId)}/comments?limit=1`, {
      signal: controller.signal,
      cache: 'no-store',
    }).then(r => r.json()).then(data => {
      if (!controller.signal.aborted && data.ok === true) {
        onFastCommentCount(activeCommentReelId, data.comment_count)
      }
    }).catch(() => { /* Counts are optional when offline; the sheet displays retry errors. */ })
    return () => controller.abort()
  }, [activeCommentReelId, onFastCommentCount])

  const navigateSlide = useCallback(direction => {
    const root = viewportRef.current
    if (!root || !visibleVideos.length || Date.now() < navigationLockUntilRef.current) return
    const next = Math.max(0, Math.min(visibleVideos.length - 1, activeIndexRef.current + direction))
    if (next === activeIndexRef.current) return
    navigationLockUntilRef.current = Date.now() + 420
    activeIndexRef.current = next
    setActiveIndex(next)
    root.scrollTo({ top: next * root.clientHeight, behavior: 'smooth' })
  }, [visibleVideos.length])

  const handleVideoEnded = useCallback(() => {
    if (!autoScroll || settingsOpen) return
    if (activeIndexRef.current < visibleVideos.length - 1) navigateSlide(1)
  }, [autoScroll, settingsOpen, visibleVideos.length, navigateSlide])

  
const hideCurrentReel = useCallback(() => {
  const index = Math.min(
    activeIndexRef.current,
    Math.max(0, visibleVideos.length - 1)
  )
  
const reel = visibleVideos[index]
if (!reel?.id || !hide(reel.id, index)) return

if (String(reel.id) === requestedReelId) {
  setDismissedLinkReelId(String(reel.id))
}


  const nextIndex = Math.min(
    index,
    Math.max(0, visibleVideos.length - 2)
  )

  activeIndexRef.current = nextIndex
  setActiveIndex(nextIndex)
  setSettingsOpen(false)

  window.requestAnimationFrame(() => {
    viewportRef.current?.scrollTo({
      top: nextIndex * (viewportRef.current?.clientHeight || 0),
      behavior: 'instant',
    })
  })
}, [visibleVideos, hide, requestedReelId])

const undoLastHiddenReel = useCallback(() => {
  const item = undo()
  if (!item) return

  const index = Math.max(0, item.index)
  activeIndexRef.current = index
  setActiveIndex(index)
  navigationLockUntilRef.current = Date.now() + 350

  window.requestAnimationFrame(() =>
    window.requestAnimationFrame(() => {
      viewportRef.current?.scrollTo({
        top: index * (viewportRef.current?.clientHeight || 0),
        behavior: 'instant',
      })
    })
  )
}, [undo])


  const changeTab = tab => {
    if (feedTab === tab) return
    setFeedTab(tab)
    activeIndexRef.current = 0
    setActiveIndex(0)
    navigationLockUntilRef.current = Date.now() + 200
    viewportRef.current?.scrollTo({ top: 0, behavior: 'instant' })
  }

  useLayoutEffect(() => {
    const root = viewportRef.current
    if (!root || !visibleVideos.length) return
    if (initialCacheRef.current?.videos?.length) {
      const saved = initialCacheRef.current
      const found = visibleVideos.findIndex(item => String(item.id) === saved.resumeState?.videoId)
      const index = found >= 0 ? found : Math.max(0, Math.min(saved.index, visibleVideos.length - 1))
      activeIndexRef.current = index
      setActiveIndex(index)
      root.scrollTo({ top: index * root.clientHeight, behavior: 'instant' })
      initialCacheRef.current = null
    }
  }, [visibleVideos, feedTab])

  useEffect(() => {
    const root = viewportRef.current
    if (!root || !visibleVideos.length) return undefined
    const slides = Array.from(root.querySelectorAll('[data-fast-slide]'))
    const observer = new IntersectionObserver(entries => {
      if (Date.now() < navigationLockUntilRef.current) return
      for (const entry of entries) {
        if (entry.isIntersecting && entry.intersectionRatio >= 0.6) {
          const index = slides.indexOf(entry.target)
          if (index >= 0) { activeIndexRef.current = index; setActiveIndex(index) }
        }
      }
    }, { root, threshold: [0.6, 0.8] })
    slides.forEach(slide => observer.observe(slide))
    return () => observer.disconnect()
  }, [visibleVideos, feedTab])

  useEffect(() => {
    const root = viewportRef.current
    if (!root || !visibleVideos.length || settingsOpen) return undefined
    let lastWheelAt = 0
    const onWheel = event => {
      if (event.target?.closest?.('[data-fast-caption-scroll="true"]')) return
      if (Math.abs(event.deltaY) < 18) return
      event.preventDefault()
      const now = Date.now()
      if (now - lastWheelAt < 360) return
      lastWheelAt = now
      navigateSlide(event.deltaY > 0 ? 1 : -1)
    }
    root.addEventListener('wheel', onWheel, { passive: false })
    return () => root.removeEventListener('wheel', onWheel)
  }, [visibleVideos.length, settingsOpen, navigateSlide])

  useEffect(() => {
    if (settingsOpen) return undefined
    const onKey = event => {
      if (event.target?.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(event.target?.tagName)) return
      if (event.key === 'ArrowDown' || event.key === 'PageDown') { event.preventDefault(); navigateSlide(1) }
      else if (event.key === 'ArrowUp' || event.key === 'PageUp') { event.preventDefault(); navigateSlide(-1) }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [settingsOpen, navigateSlide])

  useEffect(() => {
    if (feedTab === 'forYou' && !loading && hasMore && visibleVideos.length > 0 && activeIndex >= Math.max(0, visibleVideos.length - 3)) loadMore()
  }, [activeIndex, feedTab, hasMore, visibleVideos.length, loading, loadMore])

  const openAuthorProfile = useCallback((username, resumeState) => {
    if (!username) return
    const found = visibleVideos.findIndex(item => String(item.id) === resumeState?.videoId)
    const index = found >= 0 ? found : Math.max(0, Math.min(activeIndexRef.current, visibleVideos.length - 1))
    const bookmark = resumeState || { videoId: String(visibleVideos[index]?.id || '') }
    reelNavigationCache = {
      key: location.key,
      embedded,
      token: getToken(),
      requestedReelId,
      videos,
      offset: nextOffset.current,
      hasMore: hasMoreRef.current,
      index,
      feedTab,
      soundEnabled,
      playbackSpeed,
      followedIds: [...followedIds],
      followingReady,
      followingError,
      echoCounts,
      commentCounts,
      dismissedLinkReelId,
      openedLinkedComments: openedLinkedCommentsRef.current,
      resumeState: bookmark,
    }
    navigate(`/author/page/${encodeURIComponent(username)}`)
  }, [navigate, location.key, embedded, requestedReelId, videos, visibleVideos, feedTab,
    soundEnabled, playbackSpeed, followedIds, followingReady, followingError, echoCounts, commentCounts, dismissedLinkReelId])
  const followAuthor = async video => {
    const username = video.creator?.page_username
    if (!username) return
    const token = getToken()
    if (!token) { navigate('/login'); return }
    if (followedIds.has(String(video.user_id))) return
    try {
      const response = await fetch(`${API_BASE_URL}/api/authors/page/${encodeURIComponent(username)}/follow`, {
        method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: '{}',
      })
      const data = await response.json().catch(() => ({}))
      if (!response.ok || data.ok === false) throw new Error(data.message || t('fastReels.followingError'))
      setFollowedIds(current => new Set([...current, String(video.user_id)]))
    } catch (err) { showNotice(err.message || t('fastReels.followingError')) }
  }


const openEcho = video => {
  if (!video?.id) return
  setEchoVideo(video)
}

  const openComments = video => {
    if (video?.id) setCommentVideo(video)
  }

  // Route the active Reel to Shadow's report form using the real fast_videos ID.
  const reportCurrentReel = useCallback(() => {
    const index = Math.max(0, Math.min(activeIndexRef.current, visibleVideos.length - 1))
    const video = visibleVideos[index]
    if (!video?.id) return

    setSettingsOpen(false)
    navigate(`/report/fast_video/${encodeURIComponent(String(video.id))}`, {
      state: {
        targetTitle: video.title || 'Fast Reel',
        sourceUrl: video.video_url || `${window.location.origin}/fast`,
        returnTo: `${window.location.pathname}${window.location.search}${window.location.hash}`,
      },
    })
  }, [visibleVideos, navigate])

  const restoredIndex = initialCacheRef.current
    ? visibleVideos.findIndex(item => String(item.id) === initialCacheRef.current.resumeState?.videoId)
    : -1
  const activeVideoIndex = restoredIndex >= 0 ? restoredIndex : Math.min(activeIndex, Math.max(0, visibleVideos.length - 1))
  return (
    <div className={`${clearDisplay ? 'fixed inset-0 z-[9990]' : embedded ? 'relative w-full' : 'fixed inset-0'} flex flex-col overflow-hidden bg-black text-white`}
      style={embedded && !clearDisplay ? { height: 'calc(100dvh - 114px - env(safe-area-inset-bottom))' } : undefined}>
      {/* The header is a sibling of the YouTube iframe, never an overlay hiding YouTube attribution. */}
      {!clearDisplay ? <header className="relative z-40 flex h-14 shrink-0 items-center justify-center bg-black px-3 text-white">
      {!embedded && location.state?.fromDiscoverReels === true ? (
  <button
    type="button"
    aria-label="Back to Discover"
    onClick={() => navigate(-1)}
    className="absolute left-3 top-1/2 z-50 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full text-white hover:bg-white/10"
  >
    <ArrowLeft size={22} />
  </button>
) : !embedded && ownerReturnPath ? (
  <button
    type="button"
    aria-label="Back to Author Reels"
    onClick={() => navigate(ownerReturnPath, {
      replace: true,
      state: { activeTab: 'Reel' },
    })}
    className="absolute left-3 top-1/2 z-50 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full text-white hover:bg-white/10"
  >
    <ArrowLeft size={22} />
  </button>
) : null}

        <nav className="flex items-center gap-6" aria-label="Fast feeds">
          {[['following', t('fastReels.following')], ['forYou', t('fastReels.forYou')]].map(([key, label]) => (
            <button type="button" key={key} onClick={() => changeTab(key)} aria-current={feedTab === key ? 'page' : undefined}
              className={`relative py-3 text-sm ${feedTab === key ? 'font-bold text-white' : 'font-medium text-white/65'}`}>
              {label}
              {feedTab === key ? <span className="absolute bottom-1 left-1/4 right-1/4 h-0.5 rounded-full bg-white" /> : null}
            </button>
          ))}
        </nav>
        <button type="button" onClick={() => navigate('/discover/search')} aria-label={t('fastReels.search')}
          className="absolute right-3 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full active:bg-white/10">
          <Search size={22}/>
        </button>
      </header> : null}
      <main className="relative min-h-0 flex-1 bg-black">
        
{feedbackError ? (
  <div className="mx-auto max-w-md px-5 pt-20">
    <PageErrorState
      title={feedbackError}
      actionLabel={t('fastReels.retry')}
      onAction={retryFeedback}
    />
  </div>
) : !feedbackReady ? (
  <div className="mx-auto max-w-md px-5 pt-20 text-white">
    <PageLoadingState label={t('fastReels.loading')} />
  </div>
) : visibleVideos.length ? (

          <div ref={viewportRef} key={feedTab} className="mx-auto h-full w-full max-w-[520px] snap-y snap-mandatory overflow-y-auto overscroll-y-contain"
            style={{ scrollbarWidth: 'none' }}>
            {visibleVideos.map((video, index) => (
              <div key={video.id} className="h-full snap-start">
                <VideoSlide video={video} active={index === activeVideoIndex} soundEnabled={soundEnabled}
                  resumeState={initialCacheRef.current && String(video.id) === initialCacheRef.current.resumeState?.videoId ? initialCacheRef.current.resumeState : null}
                  onSoundToggle={setSoundEnabled} playbackSpeed={playbackSpeed}
                  onOpenSettings={() => setSettingsOpen(true)}
                  onAuthorOpen={openAuthorProfile} onFollow={followAuthor}
                  isFollowing={followedIds.has(String(video.user_id))} onNavigate={navigateSlide}
                  onSaveAuthRequired={() => navigate('/login')}
                  onSaveError={error => showNotice(error?.message || 'Unable to save Reel')}
                  onSaveSuccess={showNotice}
                  onLikeAuthRequired={() => navigate('/login')}
                  onLikeError={error => showNotice(error?.message || 'Unable to update Reel Like')}

                  onEcho={openEcho} onComment={openComments}
                  commentCount={commentCounts[String(video.id)] ?? video.comment_count ?? 0}
                  echoCount={echoCounts[String(video.id)] ?? video.echo_count ?? 0}
                  clearDisplay={clearDisplay}
                  onRestoreDisplay={() => setClearDisplay(false)}
                  onEnded={handleVideoEnded}
                  t={t} />
              </div>
            ))}
            {feedTab === 'following' && hasMore ? (
              <button type="button" onClick={loadMore} disabled={loading}
                className="pointer-events-auto sticky bottom-3 left-3 z-40 rounded-full bg-white/85 px-3 py-1.5 text-[11px] font-semibold text-black disabled:opacity-60">
                {t('fastReels.loadMore')}
              </button>
            ) : null}
          </div>
        ) : loading || (feedTab === 'following' && !followingReady) ? (
          <div className="mx-auto max-w-md px-5 pt-20 text-white"><PageLoadingState label={t('fastReels.loading')}/></div>
        ) : feedTab === 'following' ? (
          <div className="mx-auto max-w-md px-5 pt-20 text-center text-sm">
            <p className="font-semibold">{followingError || t('fastReels.followEmpty')}</p>
            <p className="mt-2 text-white/60">{t('fastReels.followHelp')}</p>
            {hasMore ? <button type="button" className="mt-6 rounded-full border border-white/50 px-5 py-2" onClick={loadMore}>{t('fastReels.loadMore')}</button> : null}
          </div>
        ) : error ? (
          <div className="mx-auto max-w-md px-5 pt-20"><PageErrorState title={t('fastReels.error')} actionLabel={t('fastReels.retry')} onAction={loadMore} /></div>
        ) : (
          <div className="mx-auto max-w-md px-5 pt-20"><PageEmptyState title={t('fastReels.empty')} body={t('fastReels.emptyBody')}/></div>
        )}
        {error && visibleVideos.length ? <button type="button" onClick={loadMore}
          className="absolute bottom-3 left-1/2 z-40 flex -translate-x-1/2 items-center gap-1 rounded-full bg-white px-4 py-2 text-xs text-black"><RefreshCw size={13}/>{t('fastReels.retry')}</button> : null}
        {notice ? <div role="status" className="pointer-events-none absolute bottom-20 left-1/2 z-50 max-w-[90%] -translate-x-1/2 rounded-xl bg-black/85 px-4 py-2 text-center text-xs text-white">{notice}</div> : null}
      </main>
      {!embedded && !clearDisplay ? (
  <div className={`shrink-0 ${useMainFooter ? 'h-[calc(52px+env(safe-area-inset-bottom))]' : 'h-[calc(64px+env(safe-area-inset-bottom))]'}`}>
    {useMainFooter ? <Footer /> : <ReaderProfileFooter />}
  </div>
) : null}
      <FastReelSettingsSheet open={settingsOpen} onClose={() => setSettingsOpen(false)} t={t}
        soundEnabled={soundEnabled} setSoundEnabled={setSoundEnabled}
        speed={playbackSpeed} setSpeed={setPlaybackSpeed}
        onNotInterested={hideCurrentReel}
        onReport={reportCurrentReel}
        clearDisplay={clearDisplay}
        onClearDisplay={() => {
          setClearDisplay(true)
          showNotice('Tap once to restore controls')
        }}
        autoScroll={autoScroll}
        onAutoScrollChange={setAutoScroll} />

      {commentVideo ? (
        <FastReelCommentsSheet
          key={commentVideo.id}
          video={commentVideo}
          onClose={() => setCommentVideo(null)}
          onAuthRequired={() => { setCommentVideo(null); navigate('/login') }}
          onCountChange={onFastCommentCount}
        />
      ) : null}

      
<EchoShareSheetV2Connected
  open={Boolean(echoVideo)}
  sourceType="fast_video"
  sourceId={echoVideo?.id || ''}
  sourceName={echoVideo?.creator?.page_name || echoVideo?.creator?.page_username || 'Shadow Fast'}
  sourceAvatarUrl={echoVideo?.creator?.avatar_url || ''}
  sourceContent={[echoVideo?.title, echoVideo?.description].filter(Boolean).join(' — ')}
  sourceImageUrl={echoVideo?.thumbnail_url || ''}
  sourceLabel="Fast Reel"
  shareUrl={`${window.location.origin}/fast?reel=${encodeURIComponent(echoVideo?.id || '')}`}
  onClose={() => setEchoVideo(null)}
  onEchoed={(_, nextTotal) => {
    if (!echoVideo?.id) return
    setEchoCounts(current => ({
      ...current,
      [String(echoVideo.id)]: Math.max(0, Number(nextTotal || 0)),
    }))
  }}
/>

      
<FastNotInterestedToast
  item={undoItem}
  onUndo={undoLastHiddenReel}
/>

      
    </div>
  )
}
