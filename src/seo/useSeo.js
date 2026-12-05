import { useLayoutEffect } from 'react'
import { DEFAULT_SEO_CONFIG } from './seoConfig.js'
import { applySeoDocumentHead } from './seoDocumentHead.js'

// Single owner at the routing boundary; no API or database requests.
// Static guest HTML remains the authoritative public SEO document.
export function useSeo({ pathname, record = null, publicTitleOnly = false, config = DEFAULT_SEO_CONFIG } = {}) {
  const id = record?.id
  const title = record?.title
  const language = record?.language
  const eligible = record?.eligible === true
  useLayoutEffect(() => {
    if (typeof document === 'undefined') return undefined
    applySeoDocumentHead(document, { pathname, record: { id, title, language, eligible }, publicTitleOnly, config })
    return () => {
      // Fail closed between routes and if the owner is removed.
      applySeoDocumentHead(document, { config })
    }
  }, [pathname, id, title, language, eligible, publicTitleOnly, config])
}
