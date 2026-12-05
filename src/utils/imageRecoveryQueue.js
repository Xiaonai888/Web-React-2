import { IMAGE_RECOVERY_LIMITS as limits } from './imageRecoveryPolicy.js'

// One scheduler per browser tab/module. No polling, fetches or persistent storage.
export function createImageRecoveryQueue({
  now = Date.now,
  setTimer = (fn, ms) => setTimeout(fn, ms),
  clearTimer = (id) => clearTimeout(id),
} = {}) {
  const pending = new Set()
  const active = new Set()
  let starts = []
  let pumping = false

  function remove(job) {
    pending.delete(job)
    active.delete(job)
    if (job.timer != null) clearTimer(job.timer)
    job.timer = null
    job.finished = true
  }

  function finish(job) {
    if (job.finished) return
    remove(job)
    pump()
  }

  function skip(job) {
    remove(job)
    try { job.onSkip?.() } catch {}
  }

  function pump() {
    if (pumping) return
    pumping = true
    try {
      starts = starts.filter((time) => now() - time < limits.windowMs)
      for (const job of pending) {
        if (!job.ready) continue
        if (starts.length >= limits.maxStartsPerMinute) { skip(job); continue }
        if (active.size >= limits.maxConcurrent) break
        let allowed = false
        try { allowed = job.canStart() } catch {}
        if (!allowed) { skip(job); continue }
        pending.delete(job)
        active.add(job)
        starts.push(now())
        job.timer = setTimer(() => finish(job), limits.leaseMs)
        try { job.start(() => finish(job)) } catch { finish(job) }
      }
    } finally { pumping = false }
  }

  function enqueue({ delay, canStart, start, onSkip }) {
    if (!Number.isFinite(delay) || delay < 0 || typeof canStart !== 'function' || typeof start !== 'function') return null
    if (pending.size >= limits.maxPending) return null
    const job = { canStart, start, onSkip, ready: false, finished: false, timer: null }
    pending.add(job)
    job.timer = setTimer(() => {
      job.timer = null
      if (job.finished) return
      job.ready = true
      pump()
    }, delay)
    return () => finish(job)
  }

  return { enqueue }
}

export const imageRecoveryQueue = createImageRecoveryQueue()
