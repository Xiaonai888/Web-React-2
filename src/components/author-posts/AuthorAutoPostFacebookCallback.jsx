import { useEffect, useState } from 'react'
import { AUTHOR_AUTO_POST_OAUTH_MESSAGE } from './authorAutoPostOAuth.js'

export default function AuthorAutoPostFacebookCallback() {
  const [sent, setSent] = useState(false)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const state = params.get('state')
    const code = params.get('code')
    const error = params.has('error') || !code
    window.history.replaceState(null, '', window.location.pathname)
    if (!window.opener || !/^[A-Za-z0-9_-]{43}$/.test(state || '')) return
    window.opener.postMessage({ type: AUTHOR_AUTO_POST_OAUTH_MESSAGE, state, code: error ? null : code, error }, window.location.origin)
    setSent(true)
  }, [])
  return <main className="mx-auto max-w-md p-6 text-center"><h1 className="text-lg font-semibold">Facebook connection</h1><p className="mt-3 text-sm">{sent ? 'Return to Auto Post to choose your Facebook Pages.' : 'Open Auto Post and start the connection again.'}</p><button type="button" onClick={() => window.close()} className="mt-4 rounded-xl border px-4 py-2">Close window</button></main>
}
