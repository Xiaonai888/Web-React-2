// Backend capability hints only. Never grant authorization from browser state.
export const REFERRAL_WEB_OFF=Object.freeze({readReady:false,writesReady:false,qrReady:false,withdrawalReady:false})
export const SELLER_WEB_OFF=Object.freeze({ready:false,profileReady:false,trackingReady:false,walletReady:false,avatarReady:false,referral:REFERRAL_WEB_OFF})
export function resolveReferralWebFlags(data) {
  if(!data || typeof data!=='object' || Array.isArray(data) ||
    ['readReady','writesReady','qrReady','withdrawalReady'].some(k=>typeof data[k]!=='boolean'))return REFERRAL_WEB_OFF
  const readReady=data.readReady
  const writesReady=readReady&&data.writesReady
  const qrReady=readReady&&data.qrReady
  return Object.freeze({readReady,writesReady,qrReady,withdrawalReady:writesReady&&qrReady&&data.withdrawalReady})
}
export function resolveSellerWebFlags(data={}) {
  if(!data || typeof data!=='object' || Array.isArray(data)) return SELLER_WEB_OFF
  if(['ready','trackingReady','walletReady','avatarReady'].some(k=>typeof data[k]!=='boolean')) return SELLER_WEB_OFF
  if(Object.hasOwn(data,'profileReady') && typeof data.profileReady!=='boolean')return SELLER_WEB_OFF
  const profileReady=data.profileReady ?? data.ready
  if(data.ready && !profileReady)return SELLER_WEB_OFF
  const referral=resolveReferralWebFlags(data.referral)
  // Referral is independent of Seller. Old Backend responses leave Referral off.
  if(!profileReady)return Object.freeze({...SELLER_WEB_OFF,referral})
  const ready=data.ready===true
  return Object.freeze({ready,profileReady:true,trackingReady:ready&&data.trackingReady,avatarReady:ready&&data.avatarReady,walletReady:ready&&data.walletReady&&referral.withdrawalReady,referral})
}
// Profile-only transport never permits book sales, tracking, public storefront
// reads or management writes. Existing adapter and Backend verify identity.
export function restrictSellerProfileRequest(request){
  if(typeof request!=='function')throw new TypeError('Seller request required')
  return async function profileRequest(args={}){
    const method=args?.method??'GET',auth=args?.auth??'required'
    const path = args?.path ?? ''

const notificationList =
  /^\/api\/seller\/me\/notifications(?:\?page=[1-9]\d{0,5})?$/
    .test(path)

const notificationRead =
  /^\/api\/seller\/me\/notifications\/[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}\/read$/i
    .test(path)

const permitted = auth === 'required' && (
  (
    method === 'GET' &&
    (
      [
        '/api/seller/me',
        '/api/seller/me/finance'
      ].includes(path) ||
      notificationList
    )
  ) ||
  (
    method === 'POST' &&
    path === '/api/seller/me/store'
  ) ||
  (
    method === 'PUT' &&
    notificationRead
  )
)
    if(!permitted)throw Object.assign(new Error('SELLER_NOT_READY'),{code:'SELLER_NOT_READY'})
    return request(args)
  }
}
export async function loadSellerWebFlags({baseUrl,fetcher,signal}={}) {
  try {
    const base=new URL(baseUrl)
    if(base.username||base.password||base.pathname!=='/'||base.search||base.hash||!(base.protocol==='https:'||base.protocol==='http:'&&['localhost','127.0.0.1'].includes(base.hostname)))return SELLER_WEB_OFF
    const response=await fetcher(new URL('/api/seller/runtime',base.origin).href,{
      method:'GET',headers:{Accept:'application/json'},credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',signal,
    })
    if(!response.ok||signal?.aborted)return SELLER_WEB_OFF
    const payload=await response.json()
    if(signal?.aborted||payload?.ok!==true)return SELLER_WEB_OFF
    return resolveSellerWebFlags(payload.data)
  } catch {return SELLER_WEB_OFF}
}
