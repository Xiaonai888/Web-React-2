import { authorAutoPostApi } from './authorAutoPostApi.js'

export const AUTHOR_AUTO_POST_OAUTH_MESSAGE = 'shadow-author-auto-post-facebook-v1'
const statePattern = /^[A-Za-z0-9_-]{43}$/

export async function connectAuthorFacebook() {
  const popup = window.open('about:blank', '_blank', 'popup,width=520,height=720')
  if (!popup) throw new Error('Allow popups to connect Facebook.')
  try {
    const { authorizationUrl } = await authorAutoPostApi.startFacebook()
    const url = new URL(authorizationUrl)
    const state = url.searchParams.get('state')
    const redirect = new URL(url.searchParams.get('redirect_uri'))
    if (url.origin !== 'https://www.facebook.com' || !/^\/v\d+\.\d+\/dialog\/oauth$/.test(url.pathname) || !statePattern.test(state || '') || redirect.origin !== window.location.origin || redirect.pathname !== '/author/auto-post/facebook/callback') throw new Error('Invalid Facebook authorization configuration.')
    const result = await new Promise((resolve, reject) => {
      let settled = false
      let timer, closeTimer
      const finish = (error, value) => {
        if (settled) return
        settled = true
        window.removeEventListener('message', receive)
        clearTimeout(timer)
        clearInterval(closeTimer)
        error ? reject(error) : resolve(value)
      }
      function receive(event) {
        if (event.origin !== window.location.origin || event.source !== popup || event.data?.type !== AUTHOR_AUTO_POST_OAUTH_MESSAGE || event.data.state !== state) return
        if (event.data.error) return finish(new Error('Facebook authorization was cancelled or denied.'))
        const code = event.data.code
        if (typeof code !== 'string' || !code || code.length > 8192 || /\s/.test(code)) return finish(new Error('Invalid Facebook authorization response.'))
        finish(null, { state, code })
      }
      window.addEventListener('message', receive)
      timer = setTimeout(() => finish(new Error('Facebook authorization expired. Try again.')), 9 * 60 * 1000)
      closeTimer = setInterval(() => { if (popup.closed) finish(new Error('Facebook connection window closed.')) }, 1000)
      try { popup.location.replace(url.href) } catch (error) { finish(error) }
    })
    const { selection } = await authorAutoPostApi.completeFacebook(result)
    if (!selection?.selectionId || !Array.isArray(selection.pages)) throw new Error('Invalid Facebook Page selection.')
    return selection
  } finally { if (!popup.closed) popup.close() }
}
