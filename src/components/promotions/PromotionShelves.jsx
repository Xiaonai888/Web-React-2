import { useCallback, useEffect, useRef, useState } from 'react'
import { getPromotionShelfCache, loadPromotionShelf } from '../../services/promotionShelfData'
import { getStoryLanguageId } from '../../utils/storyLanguage'
import { getSmartAdReaderKey } from '../../services/smartAdClient'
import { isSmartPromotionFresh } from '../../services/smartPromotionClient'
import StoryPromotionShelf from './StoryPromotionShelf'
import SmartPdfStoreShelf from './SmartPdfStoreShelf'

const RETRY_MS = 30000

export default function PromotionShelves() {
  const [language, setLanguage] = useState(getStoryLanguageId)
  const [storyRotation, setStoryRotation] = useState(() => getPromotionShelfCache('story'))
  const [storeRotation, setStoreRotation] = useState(() => getPromotionShelfCache('store'))
  const [now, setNow] = useState(Date.now)
  const languageRef = useRef(language)
  const storyRef = useRef(storyRotation)
  const storeRef = useRef(storeRotation)
  const attemptsRef = useRef({ story: 0, store: 0 })
  const mountedRef = useRef(false)
  const [readerScope, setReaderScope] = useState(getSmartAdReaderKey)
  const readerScopeRef = useRef(readerScope)

  const load = useCallback(async (kind, force = false) => {
  if (kind === 'store') return
  const selectedLanguage = getStoryLanguageId()
  const requestScope = getSmartAdReaderKey()
    if (kind === 'store' && selectedLanguage !== 'km') {
      if (mountedRef.current && languageRef.current === selectedLanguage) {
        storeRef.current = null
        setStoreRotation(null)
      }
      return
    }
    let result = null
    try {
      result = await loadPromotionShelf(kind, { force, language: selectedLanguage })
    } catch {
      // A failed or obsolete request must not expose stale offers.
    }
    if (
      !mountedRef.current ||
      getStoryLanguageId() !== selectedLanguage ||
      languageRef.current !== selectedLanguage ||
      getSmartAdReaderKey() !== requestScope ||
      readerScopeRef.current !== requestScope
    ) return
    if (kind === 'story') {
      storyRef.current = result
      setStoryRotation(result)
    } else {
      storeRef.current = result
      setStoreRotation(result)
    }
  }, [])

  useEffect(() => {
    mountedRef.current = true

    const onLanguageChange = () => {
      const selectedLanguage = getStoryLanguageId()
      if (selectedLanguage === languageRef.current) return
      languageRef.current = selectedLanguage
      setLanguage(selectedLanguage)
      const nextStory = getPromotionShelfCache('story', selectedLanguage)
      const nextStore = getPromotionShelfCache('store', selectedLanguage)
      storyRef.current = nextStory
      storeRef.current = nextStore
      setStoryRotation(nextStory)
      setStoreRotation(nextStore)
      attemptsRef.current = { story: 0, store: 0 }
      void load('story')
      if (selectedLanguage === 'km') void load('store')
    }

    const check = () => {
      onLanguageChange()
      const current = Date.now()
      setNow(current)

      const nextScope = getSmartAdReaderKey()
      if (nextScope !== readerScopeRef.current) {
        readerScopeRef.current = nextScope
        setReaderScope(nextScope)

        const nextStory = getPromotionShelfCache('story', languageRef.current)
        storyRef.current = nextStory
        setStoryRotation(nextStory)

        attemptsRef.current.story = current
        void load('story')
      }

      if (
        document.visibilityState === 'visible' &&
        !isSmartPromotionFresh(storyRef.current, current) &&
        current - attemptsRef.current.story >= RETRY_MS
      ) {
        attemptsRef.current.story = current
        void load('story')
      }
    }

    const onStorage = (event) => {
      if (event.key === 'shadow_story_language' || event.key === null) onLanguageChange()
    }
    const onVisibility = () => {
      if (document.visibilityState === 'visible') check()
    }

    check()
    const timer = window.setInterval(check, 1000)
    window.addEventListener('shadow:story-language-initialized', onLanguageChange)
    window.addEventListener('storage', onStorage)
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      mountedRef.current = false
      window.clearInterval(timer)
      window.removeEventListener('shadow:story-language-initialized', onLanguageChange)
      window.removeEventListener('storage', onStorage)
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [load])

  const refreshStory = useCallback(() => {
    attemptsRef.current.story = Date.now()
    void load('story', true)
  }, [load])

  const storyRemaining = isSmartPromotionFresh(storyRotation, now)
    ? Math.max(0, Math.ceil((storyRotation.expiresAt - now) / 1000))
    : 0
  const storeRemaining = storeRotation?.expiresAt
    ? Math.max(0, Math.ceil((storeRotation.expiresAt - now) / 1000))
    : 0

  return (
    <div className="space-y-6">
      <StoryPromotionShelf
        key={`story-${language}-${readerScope}`}
        rotation={storyRotation}
        remainingSeconds={storyRemaining}
        onStale={refreshStory}
      />
      <SmartPdfStoreShelf key={`store-${language}`} />
    </div>
  )
}
