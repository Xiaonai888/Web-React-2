import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react'
import { getAuthToken } from '../../config/api'
import { icons } from './rewards'

// A retry ID is scoped to the signed-in session and Cambodia day. This is a
// local retry hint only; the server remains the authority for every reward.
const PENDING_KEY = 'shadow_daily_spin_pending_request_v2'
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

function cambodiaDayKey(date = new Date()) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Phnom_Penh', year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(date)
  const part = (type) => parts.find((item) => item.type === type)?.value || ''
  return `${part('year')}-${part('month')}-${part('day')}`
}

function sessionFingerprint() {
  const token = getAuthToken()
  if (!token) return ''
  // Not a credential or security signature. Avoid persisting the auth token.
  let hash = 2166136261
  for (let index = 0; index < token.length; index += 1) {
    hash = Math.imul(hash ^ token.charCodeAt(index), 16777619)
  }
  return `${(hash >>> 0).toString(36)}-${token.length}`
}

function getPendingId() {
  try {
    const data = JSON.parse(sessionStorage.getItem(PENDING_KEY) || 'null')
    if (data?.day === cambodiaDayKey() && data?.scope === sessionFingerprint()
      && UUID.test(String(data?.id || ''))) return data.id
  } catch { /* browser session storage can be blocked or corrupt */ }
  return null
}

export function hasPendingDailySpinRequest() {
  return Boolean(getPendingId())
}

function savePendingId(id) {
  try {
    sessionStorage.setItem(PENDING_KEY, JSON.stringify({
      day: cambodiaDayKey(), scope: sessionFingerprint(), id,
    }))
  } catch { /* keep the ID in memory during this mount */ }
}

function clearPendingId() {
  try { sessionStorage.removeItem(PENDING_KEY) } catch { /* optional client state */ }
}

function makeRequestId() {
  if (!globalThis.crypto?.randomUUID) throw new Error('SECURE_RANDOM_UNAVAILABLE')
  return globalThis.crypto.randomUUID()
}

const DailySpinWheel = forwardRef(function DailySpinWheel({
  rewards, status, requestSpin, onReward, onNotice, onBusyChange, t, showHubButton = true,
}, ref) {
  const [rotation, setRotation] = useState(0)
  const [duration, setDuration] = useState(4)
  const [busy, setBusy] = useState(false)
  const locked = useRef(false)
  const pending = useRef(getPendingId())
  const gesture = useRef(null)
  const timer = useRef(null)
  const finishAnimation = useRef(null)
  const mounted = useRef(true)

  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
      if (timer.current) clearTimeout(timer.current)
      finishAnimation.current?.()
      // Do not clear pending on unmount: the server may have committed a reward.
    }
  }, [])

  async function spin(speed = 0) {
    if (locked.current) return
    if (!pending.current && Number(status?.available || 0) < 1) {
      onNotice(status?.used >= 6 ? 'dailySpin.tomorrow' : 'dailySpin.noSpins')
      return
    }

    locked.current = true
    setBusy(true)
    onBusyChange?.(true)
    try {
      if (!pending.current) {
        pending.current = makeRequestId()
        savePendingId(pending.current)
      }

      // The server claims and credits the reward atomically. Animation is cosmetic.
      const result = await requestSpin(pending.current)
      if (!result?.reward) throw new Error('INVALID_REWARD')
      const index = rewards.findIndex((item) => item.id === result.reward.id)
      if (index === -1) throw new Error('INVALID_REWARD')

      const reduceMotion = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches
      const seconds = reduceMotion ? 0 : Math.max(3, 5 - Math.min(2, Number(speed) || 0))
      const step = 360 / rewards.length
      const destination = (360 - index * step) % 360
      setDuration(seconds)
      setRotation((old) => old + 1440 + ((destination - old % 360 + 360) % 360))

      await new Promise((resolve) => {
        finishAnimation.current = resolve
        timer.current = setTimeout(resolve, seconds * 1000)
      })
      finishAnimation.current = null
      timer.current = null

      if (mounted.current) {
        // Keep the idempotency ID until the result is passed to the reward popup.
        onReward(result)
        pending.current = null
        clearPendingId()
      }
    } catch (error) {
      const code = String(error?.message || 'UNEXPECTED').slice(0, 80)
      if (code === 'NO_SPINS_AVAILABLE' || code === 'INVALID_REQUEST_ID'
        || code === 'UNAUTHORIZED' || code === 'DAILY_SPIN_DISABLED') {
        pending.current = null
        clearPendingId()
      }
      console.warn('DAILY_SPIN_CLAIM_ERROR', { code })
      if (mounted.current) onNotice(code === 'NO_SPINS_AVAILABLE'
        ? 'dailySpin.noSpins' : 'dailySpin.claimError')
    } finally {
      locked.current = false
      if (mounted.current) {
        setBusy(false)
        onBusyChange?.(false)
      }
    }
  }

  useImperativeHandle(ref, () => ({ spin: () => spin() }))

  const step = 360 / rewards.length
  const gradient = `conic-gradient(from ${-step / 2}deg,${rewards.map((_, index) =>
    `${index % 2 ? '#fff4cf' : '#ffd43b'} ${index * step}deg ${(index + 1) * step}deg`).join(',')})`

  return (
    <div className="ds-wheel-wrap">
      <div className="ds-pointer" aria-hidden="true" />
      <div className="ds-wheel" aria-hidden="true" style={{
        transform: `rotate(${rotation}deg)`, transitionDuration: `${duration}s`, background: gradient,
      }}
        onPointerDown={(event) => {
          if (locked.current || (!hasPendingDailySpinRequest() && Number(status?.available || 0) < 1)) return
          gesture.current = { x: event.clientX, y: event.clientY, time: performance.now() }
          event.currentTarget.setPointerCapture?.(event.pointerId)
        }}
        onPointerCancel={() => { gesture.current = null }}
        onPointerUp={(event) => {
          const initial = gesture.current
          gesture.current = null
          if (!initial) return
          const distance = Math.hypot(event.clientX - initial.x, event.clientY - initial.y)
          if (distance > 20) void spin(distance / Math.max(1, performance.now() - initial.time))
        }}
      >
        {rewards.map((item, index) => (
          <div key={item.id} className="ds-segment" style={{ transform: `rotate(${index * step}deg)` }}>
            <img src={icons[item.type]} alt="" />
            <span>{t(item.type === 'coin' ? 'dailySpin.coins' : item.amount === 1 ? 'dailySpin.voucher' : 'dailySpin.vouchers', { count: item.amount })}</span>
          </div>
        ))}
      </div>
      {showHubButton ? (
        <button className="ds-hub" type="button" disabled={busy}
          aria-label={t(busy ? 'dailySpin.spinning' : 'dailySpin.spin')}
          onClick={() => void spin()}>
          {t(busy ? 'dailySpin.spinning' : 'dailySpin.spin')}
        </button>
      ) : <span className="ds-hub ds-hub-decor" aria-hidden="true" />}
    </div>
  )
})

export default DailySpinWheel
