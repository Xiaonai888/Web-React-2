// Narrow adapter for the existing config/api + installed authenticated fetch.
// No new tokens, cache, automatic retries or alternate backend.
const METHODS = new Set(['GET','POST','PUT','DELETE'])
const UUID = '[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}'
const SLUG = '[a-z0-9][a-z0-9_-]{2,39}'
const routes = [
['GET', /^\/api\/seller\/me$/],

['GET', /^\/api\/seller\/me\/notifications$/],

['PUT', new RegExp(
  `^/api/seller/me/notifications/${UUID}/read$`,
  'i'
)],
  ['POST', /^\/api\/seller\/me\/store$/],
  ['PUT', new RegExp(`^/api/seller/me/store/${UUID}$`,'i')],
  ['GET', new RegExp(`^/api/seller/me/store/${UUID}/(?:books|categories|search)$`,'i')],
  ['PUT', new RegExp(`^/api/seller/me/store/${UUID}/(?:books|categories)$`,'i')],
  ['DELETE', new RegExp(`^/api/seller/me/store/${UUID}/(?:books|categories)/${UUID}$`,'i')],
  ['GET', new RegExp(`^/api/seller/stores/${SLUG}(?:/books/${UUID})?$`,'i')],
  ['POST', /^\/api\/seller\/tracking\/(?:click|claim|read)$/],
  ['GET', /^\/api\/seller\/me\/finance(?:\/history)?$/],
]
function error(code){return Object.assign(new Error(code),{code})}
export function createSellerRuntimeRequest({ready=false,baseUrl,token='',getToken,fetcher}={}){
  if(typeof getToken!=='function'||typeof fetcher!=='function')throw new TypeError('Seller runtime dependencies required')
  const base=new URL(baseUrl)
  if(base.username||base.password||base.pathname!=='/'||base.search||base.hash||!(base.protocol==='https:'||base.protocol==='http:'&&['localhost','127.0.0.1'].includes(base.hostname)))throw new TypeError('Invalid API origin')
  return async function request({path,method='GET',body,signal,auth='required'}={}){
    if(ready!==true)throw error('SELLER_NOT_READY')
    if(typeof path!=='string'||path.length>2048||!path.startsWith('/api/seller/')||/[\\#\u0000-\u0020]/.test(path)||!METHODS.has(method))throw error('SELLER_INVALID_REQUEST')
    const url=new URL(path,base.origin)
    // Reject URL normalization, other APIs, arbitrary endpoints and redirects.
    if(url.origin!==base.origin||url.pathname!==path.split('?')[0]||!routes.some(([m,pattern])=>m===method&&pattern.test(url.pathname)))throw error('SELLER_INVALID_REQUEST')
    const optional=method==='GET'&&url.pathname.startsWith('/api/seller/stores/')||method==='POST'&&url.pathname==='/api/seller/tracking/click'
    if(!['required','optional'].includes(auth)||auth==='optional'&&!optional)throw error('SELLER_INVALID_REQUEST')
    if(!token&&!optional||!token&&auth==='required')throw error('SELLER_UNAUTHORIZED')
    if(method==='GET'&&body!==undefined)throw error('SELLER_INVALID_REQUEST')
    const assertCurrent=()=>{if(getToken()!==token)throw error('SELLER_SESSION_CHANGED');if(signal?.aborted)throw error('SELLER_REQUEST_CANCELED')}
    assertCurrent()
    const headers={Accept:'application/json'}
    if(token)headers.Authorization=`Bearer ${token}`
    let payload
    if(body!==undefined){payload=JSON.stringify(body);if(typeof payload!=='string'||payload.length>16000)throw error('SELLER_INVALID_REQUEST');headers['Content-Type']='application/json'}
    // Guest attribution requires verified backend cookie/CORS/origin guard before
    // readiness. The existing globally installed API auth fetch remains in use.
    const res = await fetcher(url.href, {
  method,
  headers,
  body: payload,
  signal,
  mode: 'cors',
  credentials: 'include',
  redirect: 'error',
  cache: 'no-store',
  referrerPolicy:
    method === 'GET'
      ? 'no-referrer'
      : 'strict-origin',
})
    assertCurrent()
    const result=await res.json().catch(()=>null)
    assertCurrent()
    const isCreateStore =
  method === 'POST' &&
  url.pathname === '/api/seller/me/store'

const diagnostic = isCreateStore
  ? result?.diagnostic || {
      version: 'trace-unavailable',
      stage: 'backend_response',
      httpStatus: res.status,
      code: result?.code || null,
      stages: [],
    }
  : null

if (isCreateStore) {
  console.info(
    '[Create Store] Backend response',
    diagnostic
  )

  if (Array.isArray(diagnostic?.stages)) {
    console.table(diagnostic.stages)
  }
}

if (!res.ok || result?.ok !== true) {
  const code =
    typeof result?.code === 'string' &&
    /^SELLER_[A-Z0-9_]+$/.test(result.code)
      ? result.code
      : 'SELLER_OPERATION_FAILED'

  return {
    ok: false,
    code,
    ...(isCreateStore ? { diagnostic } : {}),
  }
}

return result
  }
}
