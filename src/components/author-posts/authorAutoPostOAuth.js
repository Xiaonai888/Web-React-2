import { authorAutoPostApi as api } from './authorAutoPostApi.js'
import { getAuthToken } from '../../config/api'

export const AUTHOR_AUTO_POST_OAUTH_MESSAGE = 'shadow-author-auto-post-oauth-v2'
const statePattern = /^[A-Za-z0-9_-]{43}$/
const metaUrl = url => url.origin === 'https://www.facebook.com' && /^\/v\d+\.\d+\/dialog\/oauth$/.test(url.pathname)
const providers = {
  facebook: metaUrl,
  instagram: metaUrl,
  threads: url => url.origin === 'https://threads.net' && url.pathname === '/oauth/authorize',
  tiktok: url => url.origin === 'https://www.tiktok.com' && url.pathname === '/v2/auth/authorize/',
}
export async function connectAuthorPlatform(platform) {
  if (!Object.hasOwn(providers, platform)) throw new Error('Unsupported platform.')
  const token = getAuthToken()
  if (!token) throw new Error('Please sign in again.')
  const popup = window.open('about:blank', '_blank', 'popup,width=520,height=720')
  if (!popup) throw new Error('Allow popups to connect your account.')
  try {
    const { authorizationUrl } = await (platform === 'facebook' ? api.startFacebook() : api.startPlatform(platform))
    const url = new URL(authorizationUrl)
    const state = url.searchParams.get('state')
    const redirect = new URL(url.searchParams.get('redirect_uri'))
    if (url.username || url.password || !providers[platform](url) || !statePattern.test(state || '') || redirect.origin !== window.location.origin || redirect.pathname !== `/author/auto-post/${platform}/callback` || redirect.search || redirect.hash || redirect.username || redirect.password) throw new Error('Invalid authorization configuration.')
    const value = await new Promise((resolve, reject) => {
      let settled = false, timer, closeTimer
      const finish = (error, result) => {
        if (settled) return
        settled = true
        window.removeEventListener('message', receive)
        clearTimeout(timer)
        clearInterval(closeTimer)
        error ? reject(error) : resolve(result)
      }
      function receive(event) {
        const data = event.data
        if (event.origin !== window.location.origin || event.source !== popup || data?.type !== AUTHOR_AUTO_POST_OAUTH_MESSAGE || data.platform !== platform || data.state !== state) return
        if (data.error) return finish(new Error('Authorization was cancelled or denied.'))
        if (typeof data.code !== 'string' || !data.code || data.code.length > 8192 || /\s/.test(data.code)) return finish(new Error('Invalid authorization response.'))
        finish(null, { state, code: data.code })
      }
      window.addEventListener('message', receive)
      timer = setTimeout(() => finish(new Error('Authorization expired. Try again.')), 9 * 60 * 1000)
      closeTimer = setInterval(() => { if (popup.closed || getAuthToken() !== token) finish(new Error('Connection window closed or account changed.')) }, 1000)
      try { popup.location.replace(url.href) } catch (error) { finish(error) }
    })
    if (getAuthToken() !== token) throw new Error('Account changed. Open Auto Post again.')
    const result = await (platform === 'facebook' ? api.completeFacebook(value) : api.completePlatform(platform, value))
    if (platform === 'facebook' || platform === 'instagram') {
      const selection = result.selection
      const candidates = platform === 'facebook' ? selection?.pages : selection?.accounts
      if (!selection?.selectionId || !Array.isArray(candidates) || !candidates.length || candidates.some(x => typeof x.externalId !== 'string' || typeof x.displayName !== 'string')) throw new Error('Invalid account selection.')
      return { ...selection, platform, pages: candidates }
    }
    return null
  } finally { if (!popup.closed) popup.close() }
}
export const connectAuthorFacebook = () => connectAuthorPlatform('facebook')
