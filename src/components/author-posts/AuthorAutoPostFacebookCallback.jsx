import { useEffect, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useAuthorPageFooterVisibility } from '../AuthorPageFooterShell'
import { getAuthToken } from '../../config/api'
import { authorAutoPostApi as api } from './authorAutoPostApi.js'
import { AUTO_POST_RETURN_PATH } from './authorAutoPostConnectionPolicy.js'
import { finishRedirectConnection } from './authorAutoPostRedirectFlow.js'

export default function AuthorAutoPostFacebookCallback() {
  useAuthorPageFooterVisibility(false)
  const { platform } = useParams()
  const navigate = useNavigate()
  const [error, setError] = useState('')
  const operation = useRef(null)
  const validPlatform = ['facebook','instagram','threads','tiktok'].includes(platform)
  useEffect(() => {
    let active = true
    if (!operation.current) {
      const search = window.location.search
      window.history.replaceState(window.history.state, '', window.location.pathname)
      operation.current = Promise.resolve().then(() => {
        if (!validPlatform) throw new Error('Unsupported connection platform.')
        return finishRedirectConnection(platform, search, { api, getToken: getAuthToken, storage: window.sessionStorage })
      })
    }
    operation.current.then(result => {
      if (active) navigate(AUTO_POST_RETURN_PATH, { replace: true, state: { autoPostConnection: result } })
    }).catch(e => {
      if (active) setError(e.message || 'Connection failed. Start again from Auto Post.')
    })
    return () => { active = false }
  }, [platform, validPlatform, navigate])
  return <main className="author-profile-theme mx-auto max-w-md p-6 text-center text-[var(--shadow-text-primary)]">
    <h1 className="text-lg font-semibold">Social connection</h1>
    {error ? <>
      <p role="alert" className="mt-3 break-words text-sm text-red-500">{error}</p>
      <button type="button" onClick={()=>navigate(AUTO_POST_RETURN_PATH,{replace:true,state:{autoPostConnection:{platform:validPlatform?platform:'facebook',selection:null}}})} className="mt-4 rounded-xl border border-[var(--shadow-border)] px-4 py-2 text-sm">Return to Connections</button>
    </> : <p role="status" className="mt-3 text-sm">Verifying your connection…</p>}
  </main>
}
