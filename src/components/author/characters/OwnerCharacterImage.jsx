import { useEffect, useRef, useState } from 'react'
import { useCharacterSessionKey } from '../../events/CharacterAccountGate'
import { fetchCharacterImageBlob, validCharacterMedia } from '../../../utils/characterPrivateImage'
import { refreshOwnerCharacterMedia } from '../../../utils/authorCharacterMedia'
import { getAuthToken } from '../../../config/api'
import { loadRegistrationCache } from '../../../services/characterRegistrationCache.mjs'

// Only trusted owner refs are used to refresh a signed URL; the API verifies ownership.
// Keep the original reference for saving. Never use it directly as an image src or href.
export default function OwnerCharacterImage({ imageRef, media, kind, alt = '', className = '', loading = 'eager' }) {
  const sessionKey = useCharacterSessionKey()
  const element = useRef(null)
  const [result, setResult] = useState(null)
  const url = media?.url, expires_in = media?.expires_in
  useEffect(() => {
    if (!sessionKey || !imageRef || !['profile', 'gallery'].includes(kind)) return undefined
    const controller = new AbortController(), token = getAuthToken()
    let objectUrl = '', observer, started = false
    async function load() {
      if (started || controller.signal.aborted) return
      started = true; observer?.disconnect()
      try {
        const blob=await loadRegistrationCache(token,'image',JSON.stringify([kind,imageRef]),async signal=>{
          const options={signal,token}, initial={url,expires_in}
          let image
          if(validCharacterMedia(initial,kind)){
            try{image=await fetchCharacterImageBlob(initial,options)}
            catch(error){if(![401,403].includes(error?.status)||signal.aborted)throw error}
          }
          if(!image){const refreshed=await refreshOwnerCharacterMedia(imageRef,kind,options);image=await fetchCharacterImageBlob(refreshed,options)}
          return image
        },{signal:controller.signal})
        if (controller.signal.aborted) return
        objectUrl = URL.createObjectURL(blob)
        setResult({ sessionKey, imageRef, url, src: objectUrl })
      } catch {
        if (!controller.signal.aborted) setResult({ sessionKey, imageRef, url, src: '' })
      }
    }
    if (loading === 'lazy' && typeof IntersectionObserver === 'function' && element.current) {
      observer = new IntersectionObserver(entries => { if (entries.some(e => e.isIntersecting)) void load() }, { rootMargin: '160px' })
      observer.observe(element.current)
    } else void load()
    return () => { observer?.disconnect(); controller.abort(); if (objectUrl) URL.revokeObjectURL(objectUrl) }
  }, [sessionKey, imageRef, kind, url, expires_in, loading])
  const current = sessionKey && result?.sessionKey === sessionKey && result?.imageRef === imageRef && result?.url === url ? result : null
  return <img ref={element} src={current?.src || undefined} alt={alt} className={className} decoding="async" draggable={false} aria-busy={Boolean(sessionKey && imageRef && !current)} />
}
