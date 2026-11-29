import { useEffect, useRef, useState } from 'react'
import { useParams } from 'react-router-dom'
import { useAuthorPageFooterVisibility } from '../AuthorPageFooterShell'
import { AUTHOR_AUTO_POST_OAUTH_MESSAGE } from './authorAutoPostOAuth.js'

export default function AuthorAutoPostFacebookCallback() {
  useAuthorPageFooterVisibility(false)
  const { platform } = useParams()
  const [sent, setSent] = useState(false)
  const handled = useRef(false)
  useEffect(() => {
    if (handled.current) return
    handled.current = true
    const params = new URLSearchParams(window.location.search)
    const state = params.get('state')
    const code = params.get('code')
    const error = params.has('error') || !code
    window.history.replaceState(window.history.state, '', window.location.pathname)
    if (!['facebook','instagram','threads','tiktok'].includes(platform) || !window.opener || !/^[A-Za-z0-9_-]{43}$/.test(state || '')) return
    window.opener.postMessage({ type: AUTHOR_AUTO_POST_OAUTH_MESSAGE, platform, state, code: error ? null : code, error }, window.location.origin)
    setSent(true)
  }, [platform])
  return <main className="mx-auto max-w-md p-6 text-center"><h1 className="text-lg font-semibold">Social connection</h1><p className="mt-3 text-sm">{sent ? 'Return to Auto Post to finish connecting your account.' : 'Open Auto Post and start the connection again.'}</p><button type="button" onClick={() => window.close()} className="mt-4 rounded-xl border px-4 py-2">Close window</button></main>
}
