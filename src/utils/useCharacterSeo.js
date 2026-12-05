import { useEffect } from 'react'
import { characterDetailPath, validCharacterDiscoveryId } from './characterDiscoveryRules'

const ORIGIN = 'https://www.shadowerabook.site'
const MARK = 'data-shadow-character-seo'
const clean = (value, max) => Array.from(typeof value === 'string' ? value.replace(/\s+/gu, ' ').trim() : '').slice(0, max).join('')

// SPA navigation metadata. The edge Worker independently enforces HTTP status and noindex.
// Call only from CharacterDetailPage. Never derive metadata from a cached owner/private payload.
export function useCharacterSeo({ id, character, loading, unavailable }) {
  const valid = validCharacterDiscoveryId(id) && validCharacterDiscoveryId(character?.id) && character.id.toLowerCase() === id.toLowerCase()
  const name = valid ? clean(character.name, 100) : ''
  const author = valid ? clean(character.author_name, 100) : ''
  const biography = valid ? clean(character.biography, 155) : ''
  const indexable = Boolean(name && character?.seo_indexable === true && !unavailable)
  const canonical = validCharacterDiscoveryId(id) ? `${ORIGIN}${characterDetailPath(id)}` : ''

  useEffect(() => {
    if (typeof document === 'undefined') return undefined
    // Preserve verified initial server metadata while the matching route is loading.
    // On an in-app navigation with no edge metadata, default to noindex until confirmed.
    const initialCanonical = document.head.querySelector(`link[${MARK}][rel="canonical"]`)
    if (loading && canonical && initialCanonical?.getAttribute('href') === canonical) {
      return () => {
        // Clear stale edge metadata if the reader leaves before the API finishes.
        document.head.querySelectorAll(`[${MARK}]`).forEach(node => {
          if (node.tagName === 'TITLE') { node.removeAttribute(MARK); node.textContent = 'Shadow' }
          else node.remove()
        })
      }
    }
    const title = name ? `${name}${author ? ` — ${author}` : ''} | Shadow` : 'Character | Shadow'
    const description = name ? biography || clean(`${name}${author ? ` — ${author}` : ''}. Character profile on Shadow.`,155) : ''
    const previousTitle = document.title
    const initialTitle = document.head.querySelector(`title[${MARK}]`)
    document.title = title
    const edits = []
    function setTag(selector, tagName, attributes, valueKey, value) {
      let node = document.head.querySelector(selector)
      const managed = node?.hasAttribute(MARK) === true
      const created = !node
      if (!node) {
        node = document.createElement(tagName)
        Object.entries(attributes).forEach(([key,v]) => node.setAttribute(key,v))
        document.head.appendChild(node)
      }
      const oldValue = node.getAttribute(valueKey)
      node.setAttribute(valueKey,value)
      edits.push(() => {
        // Avoid overwriting metadata another page has already set.
        if (!node.isConnected || node.getAttribute(valueKey) !== value) return
        if (created || managed) node.remove()
        else if (oldValue === null) node.removeAttribute(valueKey)
        else node.setAttribute(valueKey,oldValue)
      })
    }
    if (description) setTag('meta[name="description"]','meta',{name:'description'},'content',description)
    if (canonical && name) setTag('link[rel="canonical"]','link',{rel:'canonical'},'href',canonical)
    // Do not erase a pre-existing global noindex policy on a public character.
    if (!indexable) {
      const existing = document.head.querySelector('meta[name="robots"]')?.getAttribute('content') || ''
      const directives = existing.split(',').map(x => x.trim()).filter(Boolean).filter(x => x.toLowerCase() !== 'index')
      if (!directives.some(x => x.toLowerCase() === 'noindex')) directives.push('noindex')
      setTag('meta[name="robots"]','meta',{name:'robots'},'content',directives.join(', '))
    }
    return () => {
      edits.reverse().forEach(undo => undo())
      if (document.title === title) document.title = initialTitle ? 'Shadow' : previousTitle
      initialTitle?.removeAttribute(MARK)
    }
  }, [canonical,name,author,biography,indexable,loading,unavailable])
}
