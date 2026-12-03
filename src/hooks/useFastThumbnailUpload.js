import { useCallback, useEffect, useRef, useState } from 'react'
import { optimizeImageForUpload } from '../utils/imageUploadOptimizer'
import { uploadMediaWithFallback } from '../utils/uploadMediaWithFallback'
import { API_BASE_URL } from '../config/api'

const MAX_THUMBNAIL_BYTES = 300 * 1024

function getAuthToken() {
  return (
    localStorage.getItem('shadow_reader_token') ||
    sessionStorage.getItem('shadow_reader_token') ||
    ''
  )
}

function assertNotCanceled(signal) {
  if (signal?.aborted) throw new DOMException('Thumbnail upload canceled.', 'AbortError')
}

async function prepareThumbnail(file, signal) {
  assertNotCanceled(signal)
  const optimized = await optimizeImageForUpload(file, {
    preset: 'thumbnail',
    signal,
  })
  assertNotCanceled(signal)
  if (!optimized?.file?.size) throw new Error('Choose a valid thumbnail image.')

  const url = URL.createObjectURL(optimized.file)
  const image = new Image()
  try {
    await new Promise((resolve, reject) => {
      const cleanup = () => {
        signal?.removeEventListener('abort', onAbort)
        image.onload = null
        image.onerror = null
      }
      const onAbort = () => {
        cleanup()
        image.src = ''
        reject(new DOMException('Thumbnail upload canceled.', 'AbortError'))
      }
      image.onload = () => { cleanup(); resolve() }
      image.onerror = () => { cleanup(); reject(new Error('Cannot read thumbnail image.')) }
      signal?.addEventListener('abort', onAbort, { once: true })
      if (signal?.aborted) return onAbort()
      image.src = url
    })
    assertNotCanceled(signal)
    if (!image.naturalWidth || !image.naturalHeight) throw new Error('Invalid thumbnail dimensions.')
    const canvas = document.createElement('canvas')
    const context = canvas.getContext('2d')
    if (!context) throw new Error('Image processing is unavailable on this device.')
    for (const [width, height] of [[1280, 720], [960, 540]]) {
      canvas.width = width
      canvas.height = height
      const scale = Math.max(width / image.naturalWidth, height / image.naturalHeight)
      const cropWidth = width / scale
      const cropHeight = height / scale
      context.drawImage(image, (image.naturalWidth - cropWidth) / 2,
        (image.naturalHeight - cropHeight) / 2, cropWidth, cropHeight, 0, 0, width, height)
      for (const quality of [0.82, 0.76, 0.70, 0.64, 0.58]) {
        assertNotCanceled(signal)
        const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/webp', quality))
        assertNotCanceled(signal)
        if (!blob || blob.type !== 'image/webp') throw new Error('WebP encoding is unavailable on this device.')
        if (blob.size >= 16 && blob.size <= MAX_THUMBNAIL_BYTES) {
          return new File([blob], 'thumbnail.webp', { type: 'image/webp' })
        }
      }
    }
    throw new Error('Thumbnail exceeds 300 KB after compression. Choose another image.')
  } finally {
    URL.revokeObjectURL(url)
  }
}

export default function useFastThumbnailUpload() {
  const [uploadingThumbnail, setUploadingThumbnail] = useState(false)
  const activeUploadRef = useRef(null)
  const mountedRef = useRef(false)

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
      activeUploadRef.current?.abort()
    }
  }, [])

  const uploadThumbnail = useCallback(async (file) => {
    if (!file) return ''
    if (activeUploadRef.current) throw new Error('A thumbnail is already uploading.')

    const token = getAuthToken()
    if (!token) throw new Error('Please log in before uploading a thumbnail.')

    const controller = new AbortController()
    activeUploadRef.current = controller
    if (mountedRef.current) setUploadingThumbnail(true)
    let timedOut = false
    const timeout = setTimeout(() => {
      timedOut = true
      controller.abort()
    }, 120000)

    try {
      const thumbnail = await prepareThumbnail(file, controller.signal)
      if (getAuthToken() !== token) throw new Error('Your account changed. Please try again.')
      const data = await uploadMediaWithFallback({
        file: thumbnail,
        category: 'fast_thumbnail',
        token,
        apiBaseUrl: API_BASE_URL,
        signal: controller.signal,
      })
      const thumbnailUrl = String(data.image_url || data.imageUrl || '').trim()
      try {
        const parsed = new URL(thumbnailUrl)
        if (parsed.protocol !== 'https:') throw new Error()
      } catch {
        throw new Error('Thumbnail uploaded but no valid image URL was returned.')
      }
      if (getAuthToken() !== token) throw new Error('Your account changed. Please try again.')
      return thumbnailUrl
    } catch (error) {
      if (timedOut) throw new Error('Thumbnail upload timed out. Please try again.')
      throw error
    } finally {
      clearTimeout(timeout)
      if (activeUploadRef.current === controller) activeUploadRef.current = null
      if (mountedRef.current) setUploadingThumbnail(false)
    }
  }, [])

  return { uploadThumbnail, uploadingThumbnail }
}
