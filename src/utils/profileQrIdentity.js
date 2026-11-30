const clean = value => String(value ?? '').trim().replace(/^@+/, '')
const safeId = value => /^[a-zA-Z0-9_-]{1,128}$/.test(String(value ?? ''))

export function createProfileQrIdentity(type, reader, author, origin) {
  if (!safeId(reader?.id)) return null
  const source = type === 'reader' ? reader : type === 'author' ? author : null
  if (!source || !safeId(source.id)) return null
  if (type === 'author' && String(source.user_id) !== String(reader.id)) return null
  const username = clean(type === 'reader' ? source.username : source.page_username)
  if (!username) return null
  const id = String(source.id)
  const path = type === 'reader'
    ? `/profile?username=${encodeURIComponent(username)}`
    : `/author/page/${encodeURIComponent(username)}`
  return {
    type, id, username, ownerId: String(reader.id),
    shareUrl: new URL(path, origin).href,
    storageId: type === 'reader' ? id : `author:${reader.id}:${id}`,
    imagePath: type === 'reader' ? '/api/share-profile/custom-image' : `/api/share-profile/custom-image?type=author&pageId=${encodeURIComponent(id)}`,
    backPath: type === 'reader' ? '/profile' : '/author/page-options',
  }
}

export function parseProfileQr(raw, origin) {
  try {
    const current = new URL(origin)
    const url = new URL(raw)
    const allowed = new Set(['shadowerabook.site', 'www.shadowerabook.site'])
    if (url.username || url.password || !(url.origin === current.origin || (url.protocol === 'https:' && !url.port && allowed.has(url.hostname)))) return null
    if (!['http:', 'https:'].includes(url.protocol)) return null
    if (url.pathname === '/profile') {
      const username = clean(url.searchParams.get('username'))
      return username ? `/profile?username=${encodeURIComponent(username)}` : null
    }
    const match = /^\/author\/page\/([^/]+)$/.exec(url.pathname)
    if (!match) return null
    const username = clean(decodeURIComponent(match[1]))
    if (!username || /[/?#\\\s]/.test(username) || ['.', '..'].includes(username)) return null
    const reserved = new Set(['store','pre-order','ads','dashboard','posts','notifications','chat','edit','finance','photo-library','covers'])
    if (reserved.has(username.toLowerCase())) return null
    return `/author/page/${encodeURIComponent(username)}`
  } catch { return null }
}
