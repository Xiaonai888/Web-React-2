import { useEffect, useState } from 'react'
import { fetchMyAuthorPageCached } from '../../services/myAuthorPageClientCache.js'

// UI only. Reuse the existing authenticated /api/authors/me client cache.
// No direct Supabase access, intervals, automatic retries or earnings scans.
// Integration requires /me to return { income_protection: { active: boolean } }.
const requests = new Map()
function loadProtection(apiBaseUrl, token) {
  const key = JSON.stringify([apiBaseUrl, token])
  if (requests.has(key)) return requests.get(key)
  const request = fetchMyAuthorPageCached({ apiBaseUrl, token }).then(data =>
    data?.income_protection?.active === true ? { active: true } : { active: false }
  ).finally(() => { if (requests.get(key) === request) requests.delete(key) })
  requests.set(key, request)
  return request
}

export default function useAuthorIncomeProtection({ apiBaseUrl, token } = {}) {
  const [snapshot, setSnapshot] = useState(null)
  useEffect(() => {
    let ignore = false
    if (!token || !apiBaseUrl) return undefined
    loadProtection(apiBaseUrl, token).then(protection => {
      if (!ignore) setSnapshot({ token, apiBaseUrl, protection })
    }).catch(() => {
      if (!ignore) setSnapshot({ token, apiBaseUrl, protection: null })
    })
    return () => { ignore = true }
  }, [apiBaseUrl, token])
  return snapshot?.token === token && snapshot?.apiBaseUrl === apiBaseUrl ? snapshot.protection : null
}
