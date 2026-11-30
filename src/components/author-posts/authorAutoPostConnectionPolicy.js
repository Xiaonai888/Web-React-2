export const AUTO_POST_RETURN_PATH = '/author/auto-post'
export const AUTO_POST_PENDING_KEY = 'shadow.author.autoPost.oauth.redirect.v1'
export const AUTO_POST_REDIRECT_TTL = 9 * 60 * 1000
export const AUTO_POST_STATE_PATTERN = /^[A-Za-z0-9_-]{43}$/

const meta = url => url.origin === 'https://www.facebook.com' && /^\/v\d+\.\d+\/dialog\/oauth$/.test(url.pathname)
const providers = {
  facebook: { label: 'Facebook', icon: 'fa-brands fa-facebook', oauth: meta },
  instagram: { label: 'Instagram', icon: 'fa-brands fa-instagram', oauth: meta },
  threads: { label: 'Threads', icon: 'fa-solid fa-at', oauth: url => url.origin === 'https://threads.net' && url.pathname === '/oauth/authorize' },
  tiktok: { label: 'TikTok', icon: 'fa-brands fa-tiktok', oauth: url => url.origin === 'https://www.tiktok.com' && url.pathname === '/v2/auth/authorize/' },
  telegram: { label: 'Telegram', icon: 'fa-brands fa-telegram', oauth: null },
}

export function connectionPolicy(platform) {
  if (!Object.hasOwn(providers, platform)) throw new Error('Unsupported platform.')
  const { label, icon, oauth } = providers[platform]
  return { platform, label, icon, oauth: Boolean(oauth), methods: platform === 'telegram' ? ['web', 'app'] : ['web'] }
}

export function validateAuthorizationUrl(platform, authorizationUrl, origin) {
  const policy = connectionPolicy(platform)
  if (!policy.oauth) throw new Error('Unsupported authorization platform.')
  const url = new URL(authorizationUrl)
  const state = url.searchParams.get('state')
  const redirectValue = url.searchParams.get('redirect_uri')
  const redirect = new URL(redirectValue)
  if (url.username || url.password || !providers[platform].oauth(url) || url.hash || url.searchParams.getAll('state').length !== 1 || url.searchParams.getAll('redirect_uri').length !== 1 || !AUTO_POST_STATE_PATTERN.test(state || '') || redirect.origin !== origin || redirect.pathname !== `${AUTO_POST_RETURN_PATH}/${platform}/callback` || redirect.search || redirect.hash || redirect.username || redirect.password) throw new Error('Invalid authorization configuration.')
  return { url: url.href, state }
}

export function normalizeConnectionResult(platform, result) {
  if (!['facebook', 'instagram'].includes(platform)) return null
  const selection = result?.selection
  const pages = platform === 'facebook' ? selection?.pages : selection?.accounts
  if (typeof selection?.selectionId !== 'string' || !selection.selectionId || !Array.isArray(pages) || !pages.length || pages.some(x => typeof x?.externalId !== 'string' || !x.externalId || typeof x.displayName !== 'string')) throw new Error('Invalid account selection.')
  return { selectionId: selection.selectionId, platform, pages: pages.map(({externalId,displayName}) => ({externalId,displayName})) }
}
