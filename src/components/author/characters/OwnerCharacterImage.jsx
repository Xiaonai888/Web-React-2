import { useEffect, useRef, useState } from 'react'
import { useCharacterSessionKey } from '../../events/CharacterAccountGate'
import { fetchCharacterImageBlob, validCharacterMedia } from '../../../utils/characterPrivateImage'
import { refreshOwnerCharacterMedia } from '../../../utils/authorCharacterMedia'
import { getAuthToken } from '../../../config/api'

// Only trusted owner refs are used to request a grant; the API verifies ownership.
// Keep the original reference for saving. Never use it directly as an image src or href.
export default function OwnerCharacterImage({ imageRef, media, kind, alt = '', className = '', loading = 'eager' }) {
  const sessionKey = useCharacterSessionKey()
  const element = useRef(null)
  const [result, setResult] = useState(null)
  const url = media?.url, grant = media?.grant, expires_in = media?.expires_in
  useEffect(() => {
    if (!sessionKey || !imageRef || !['profile', 'gallery'].includes(kind)) return undefined
    const controller = new AbortController(), token = getAuthToken()
    const options = { signal: controller.signal, token }
    let objectUrl = '', observer, started = false
    async function load() {
      if (started || controller.signal.aborted) return
      started = true; observer?.disconnect()
      try {
        const initial = { url, grant, expires_in }
        let blob
        if (validCharacterMedia(initial, kind)) {
          try { blob = await fetchCharacterImageBlob(initial, options) }
          catch (error) { if (error?.status !== 401 || controller.signal.aborted) throw error }
        }
        // Exactly one grant refresh for a missing/expired descriptor, only when visible.
        if (!blob) {
          const refreshed = await refreshOwnerCharacterMedia(imageRef, kind, options)
          blob = await fetchCharacterImageBlob(refreshed, options)
        }
        if (controller.signal.aborted) return
        objectUrl = URL.createObjectURL(blob)
        setResult({ sessionKey, imageRef, url, grant, src: objectUrl })
      } catch {
        if (!controller.signal.aborted) setResult({ sessionKey, imageRef, url, grant, src: '' })
      }
    }
    if (loading === 'lazy' && typeof IntersectionObserver === 'function' && element.current) {
      observer = new IntersectionObserver(entries => { if (entries.some(e => e.isIntersecting)) void load() }, { rootMargin: '160px' })
      observer.observe(element.current)
    } else void load()
    return () => { observer?.disconnect(); controller.abort(); if (objectUrl) URL.revokeObjectURL(objectUrl) }
  }, [sessionKey, imageRef, kind, url, grant, expires_in, loading])
  const current = sessionKey && result?.sessionKey === sessionKey && result?.imageRef === imageRef && result?.url === url && result?.grant === grant ? result : null
  return <img ref={element} src={current?.src || undefined} alt={alt} className={className} decoding="async" draggable={false} aria-busy={Boolean(sessionKey && imageRef && !current)} />
}
