import { useCallback, useEffect, useRef, useState } from 'react'
import { getRetryDelay, isVisibleRecoveryTarget } from '../utils/imageRecoveryPolicy.js'
import { imageRecoveryQueue } from '../utils/imageRecoveryQueue.js'

// Local event only; the existing sampled diagnostic collector owns all networking.
function reportRecovery(field) {
  try { window.dispatchEvent(new CustomEvent('shadow:image-recovery-metric', { detail: field })) } catch {}
}

// Mount one hook per source (the component keys its child by src).
// A retry remounts the image with its original URL; it never changes a cache key.
export function useImageRecovery() {
  const imageRef = useRef(null)
  const pending = useRef(null)
  const release = useRef(null)
  const alive = useRef(true)
  const count = useRef(0)
  const terminal = useRef(false)
  const [attempt, setAttempt] = useState(0)
  const [failed, setFailed] = useState(false)

  const stop = useCallback(() => {
    const cancel = pending.current
    const done = release.current
    pending.current = null
    release.current = null
    if (cancel) cancel()
    if (done) done()
  }, [])

  useEffect(() => {
    alive.current = true
    return () => { alive.current = false; stop() }
  }, [stop])

  const exhaust = useCallback(() => {
    if (!alive.current || terminal.current) return
    terminal.current = true
    stop()
    if (count.current > 0) reportRecovery('recovery_failed')
    setFailed(true)
  }, [stop])

  const onLoad = useCallback((event) => {
    if (event.currentTarget !== imageRef.current || terminal.current) return
    terminal.current = true
    stop()
    if (count.current > 0) reportRecovery('recovery_succeeded')
  }, [stop])

  const onError = useCallback((event) => {
    if (event.currentTarget !== imageRef.current || !alive.current || terminal.current || pending.current) return
    if (release.current) { release.current(); release.current = null }
    const delay = getRetryDelay(count.current + 1)
    if (delay === null || navigator.onLine === false || !isVisibleRecoveryTarget(imageRef.current, window)) {
      exhaust()
      return
    }
    const cancel = imageRecoveryQueue.enqueue({
      delay,
      canStart: () => alive.current && !terminal.current && navigator.onLine !== false && isVisibleRecoveryTarget(imageRef.current, window),
      start: (done) => {
        pending.current = null
        if (!alive.current || terminal.current) { done(); return }
        release.current = done
        count.current += 1
        reportRecovery('recovery_started')
        setAttempt(count.current)
      },
      onSkip: () => { pending.current = null; exhaust() },
    })
    if (!cancel) { exhaust(); return }
    pending.current = cancel
  }, [exhaust])

  return { imageRef, attempt, failed, onLoad, onError }
}
