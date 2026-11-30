import { autoPostRequest } from './authorAutoPostApi.js'

const base = '/platforms/telegram/managed'
const post = (path, signal) => autoPostRequest(`${base}/${path}`, { method: 'POST', body: {}, signal })
export function validateManagedTelegramLinks(result) {
  const url = new URL(result?.authorizationUrl)
  const challenge = url.searchParams.get('start')
  const bot = url.pathname.slice(1)
  if (url.origin !== 'https://t.me' || url.username || url.password || url.hash || !/^[A-Za-z0-9_]{5,32}$/.test(bot) || url.searchParams.getAll('start').length !== 1 || [...url.searchParams.keys()].length !== 1 || !/^[A-Za-z0-9_-]{43}$/.test(challenge || '') || result.appUrl !== `tg://resolve?domain=${bot}&start=${challenge}`) throw new Error('Invalid Telegram connection link.')
  return { authorizationUrl: url.href, appUrl: result.appUrl }
}
export const managedTelegramApi = {
  start: async signal => { const result = await post('start', signal); return { ...result, ...validateManagedTelegramLinks(result) } },
  status: signal => autoPostRequest(`${base}/status`, { signal }),
  confirm: signal => post('confirm', signal),
  cancel: signal => post('cancel', signal),
}
