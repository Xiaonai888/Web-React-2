import { useEffect, useRef, useState } from 'react'
import { useCharacterSessionKey } from './CharacterAccountGate'
import { fetchCharacterImageBlob, validCharacterMedia } from '../../utils/characterPrivateImage'
import { queueCharacterImage } from '../../utils/characterImageQueue.mjs'

// In-memory blob only. No persistent cache and no direct image URL fallback.
export default function PrivateCharacterImage({ media, alt = '', className = '', loading = 'eager', decoding = 'async' }) {
  const sessionKey = useCharacterSessionKey()
  const imageRef = useRef(null)
  const [result, setResult] = useState(null)
  const url = media?.url, grant = media?.grant, expires_in = media?.expires_in
  useEffect(() => {
    const descriptor = { url, grant, expires_in }
    if (!sessionKey || !validCharacterMedia(descriptor)) return undefined
    const controller = new AbortController()
    let objectUrl = '', observer, started = false
    const load = async () => {
      if (started || controller.signal.aborted) return
      started = true
      observer?.disconnect()
      try {
        const blob = await queueCharacterImage(() => fetchCharacterImageBlob(descriptor, { signal: controller.signal }), controller.signal)
        if (controller.signal.aborted) return
        objectUrl = URL.createObjectURL(blob)
        setResult({ url, grant, sessionKey, src: objectUrl })
      } catch {
        if (!controller.signal.aborted) setResult({ url, grant, sessionKey, src: '', failed: true })
      }
    }
    if (loading === 'lazy' && typeof IntersectionObserver === 'function' && imageRef.current) {
      observer = new IntersectionObserver(entries => {
        if (entries.some(entry => entry.isIntersecting)) void load()
      }, { rootMargin: '160px' })
      observer.observe(imageRef.current)
    } else void load()
    return () => {
      observer?.disconnect()
      controller.abort()
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [url, grant, expires_in, sessionKey, loading])
  const current = !!sessionKey && result?.sessionKey === sessionKey && result?.url === url && result?.grant === grant ? result : null
  return <img ref={imageRef} className={className} src={current?.src || undefined} alt={alt} decoding={decoding} draggable={false} aria-busy={Boolean(sessionKey && media && !current)} />
}
