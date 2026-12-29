import { useEffect, useRef, useState } from 'react'
import { icons, rewardLabel } from './rewards'

const PENDING_KEY = 'shadow_daily_spin_pending_request_v1'
function todayCambodia() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Phnom_Penh', year: 'numeric', month: '2-digit', day: '2-digit',
  }).format(new Date())
}
function newRequestId() {
  if (typeof crypto?.randomUUID !== 'function') throw new Error('SECURE_RANDOM_UNAVAILABLE')
  return crypto.randomUUID()
}
function getPendingId() {
  try {
    const raw = JSON.parse(sessionStorage.getItem(PENDING_KEY) || 'null')
    if (raw?.day === todayCambodia() && /^[0-9a-f-]{36}$/i.test(String(raw.id))) return raw.id
  } catch { /* corrupted local state is not an entitlement */ }
  return null
}
function savePendingId(id) {
  try { sessionStorage.setItem(PENDING_KEY, JSON.stringify({ id, day: todayCambodia() })) }
  catch { /* in-memory pendingRef still protects retries on this page */ }
}
function clearPendingId() {
  try { sessionStorage.removeItem(PENDING_KEY) } catch { /* storage can be disabled */ }
}

export default function DailySpinWheel({ rewards, status, requestSpin, onReward, onNotice, t }) {
  const [rotation, setRotation] = useState(0)
  const [duration, setDuration] = useState(4)
  const [busy, setBusy] = useState(false)
  const lock = useRef(false)
  const pending = useRef(getPendingId())
  const gesture = useRef(null)
  const timer = useRef(null)
  const mounted = useRef(true)
  useEffect(() => {
    mounted.current = true
    return () => { mounted.current = false; if (timer.current) clearTimeout(timer.current) }
  }, [])

  async function spin(speed = 0) {
    if (lock.current) return
    if (!pending.current && (Number(status?.available) || 0) <= 0) {
      onNotice(status?.used >= 6 ? 'dailySpin.tomorrow' : 'dailySpin.noSpins')
      return
    }
    lock.current = true
    setBusy(true)
    try {
      if (!pending.current) { pending.current = newRequestId(); savePendingId(pending.current) }
      const result = await requestSpin(pending.current)
      if (!result?.reward) throw new Error('INVALID_REWARD')
      const index = rewards.findIndex((item) => item.id === result.reward.id)
      if (index < 0) throw new Error('INVALID_REWARD')
      const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
      const seconds = reducedMotion ? 0 : Math.max(3, 5 - Math.min(2, speed))
      setDuration(seconds)
      const step = 360 / rewards.length
      const target = (360 - index * step) % 360
      setRotation((old) => old + 1440 + ((target - (old % 360) + 360) % 360))
      await new Promise((resolve) => {
        timer.current = setTimeout(resolve, seconds * 1000)
      })
      if (mounted.current) {
        clearPendingId()
        pending.current = null
        onReward(result)
      }
    } catch (error) {
      if (error?.message === 'NO_SPINS_AVAILABLE' || error?.message === 'INVALID_REQUEST_ID') {
        pending.current = null
        clearPendingId()
      }
      console.warn('DAILY_SPIN_CLAIM_ERROR', { code: String(error?.message || 'UNEXPECTED').slice(0, 80) })
      if (mounted.current) onNotice('dailySpin.claimError')
    } finally {
      lock.current = false
      if (mounted.current) setBusy(false)
    }
  }

  const step = 360 / rewards.length
  const wheelBackground = `conic-gradient(from ${-step / 2}deg,${rewards.map((_, index) =>
    `${index % 2 ? '#fff4cf' : '#ffd43b'} ${index * step}deg ${(index + 1) * step}deg`).join(',')})`
  return (
    <div className="ds-wheel-wrap">
      <div className="ds-pointer" aria-hidden="true" />
      <div className="ds-wheel" aria-hidden="true" style={{
        transform: `rotate(${rotation}deg)`, transitionDuration: `${duration}s`, background: wheelBackground,
      }}
        onPointerDown={(event) => {
          if (lock.current) return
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
            <span>{rewardLabel(item)}</span>
          </div>
        ))}
      </div>
      <button type="button" className="ds-hub" disabled={busy}
        aria-label={t('dailySpin.spin')} onClick={() => void spin()}>
        {busy ? t('dailySpin.spinning') : t('dailySpin.spin')}
      </button>
    </div>
  )
}
