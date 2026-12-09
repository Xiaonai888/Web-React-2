// Browser-only concurrency limiter. Slots stay occupied until active work settles.
const aborted = () => new DOMException('Image request canceled.', 'AbortError')
export function createCharacterImageQueue(limit = 4) {
  if (!Number.isInteger(limit) || limit < 1) throw new Error('Invalid image queue limit.')
  let active = 0
  const waiting = []
  function pump() {
    while (active < limit && waiting.length) {
      const job = waiting.shift()
      job.signal?.removeEventListener('abort', job.cancel)
      if (job.signal?.aborted) { job.reject(aborted()); continue }
      active++
      Promise.resolve().then(() => {
        if (job.signal?.aborted) throw aborted()
        return job.task()
      }).then(value => {
        if (job.signal?.aborted) job.reject(aborted())
        else job.resolve(value)
      }, job.reject).finally(() => { active--; pump() })
    }
  }
  return function enqueue(task, signal) {
    if (typeof task !== 'function') return Promise.reject(new TypeError('Image task required.'))
    if (signal?.aborted) return Promise.reject(aborted())
    return new Promise((resolve, reject) => {
      const job = { task, signal, resolve, reject, cancel: null }
      job.cancel = () => {
        const index = waiting.indexOf(job)
        if (index < 0) return
        waiting.splice(index, 1)
        signal?.removeEventListener('abort', job.cancel)
        reject(aborted())
        pump()
      }
      waiting.push(job)
      signal?.addEventListener('abort', job.cancel, { once: true })
      pump()
    })
  }
}
export const queueCharacterImage = createCharacterImageQueue(4)
