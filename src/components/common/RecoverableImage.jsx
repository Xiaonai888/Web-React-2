import React from 'react'
import { useImageRecovery } from '../../hooks/useImageRecovery.js'
import { isIOSBrowser, isPublicRecoveryUrl } from '../../utils/imageRecoveryPolicy.js'

function IOSPublicImage({ src, fallbackSrc, hideOnFailure, priority, onLoad, onError, ...props }) {
  const recovery = useImageRecovery()
  const canFallback = typeof fallbackSrc === 'string' && /^\/(?!\/)/.test(fallbackSrc) && fallbackSrc !== src
  if (recovery.failed) {
    // Local fallback only; never try it repeatedly or route it through Render.
    return <img {...props} key="fallback" src={canFallback ? fallbackSrc : undefined}
      style={hideOnFailure || !canFallback ? { ...props.style, visibility: 'hidden' } : props.style}
      onError={(event) => { event.currentTarget.style.visibility = 'hidden' }} />
  }
  return <img {...props} key={recovery.attempt} ref={recovery.imageRef} src={src}
    loading={priority || recovery.attempt > 0 ? 'eager' : props.loading}
    decoding={recovery.attempt > 0 ? 'auto' : props.decoding}
    onLoad={(event) => { recovery.onLoad(event); onLoad?.(event) }}
    onError={recovery.onError} />
}

// Explicit opt-in at audited public cover/banner call sites. Existing onError
// remains untouched outside eligible iOS browser cases. Do not use for paid
// content, signed URLs, srcSet, uploads, chat attachments, or private media.
export default function RecoverableImage({ publicCover = false, priority = false, fallbackSrc, hideOnFailure = false, ...props }) {
  const eligible = publicCover && !props.srcSet && !props.crossOrigin &&
    typeof window !== 'undefined' && typeof navigator !== 'undefined' &&
    isIOSBrowser(navigator, window.matchMedia?.bind(window)) &&
    isPublicRecoveryUrl(props.src, import.meta.env?.VITE_R2_PUBLIC_URL)
  if (!eligible) return <img {...props} />
  return <IOSPublicImage key={props.src} {...props} priority={priority} fallbackSrc={fallbackSrc} hideOnFailure={hideOnFailure} />
}
