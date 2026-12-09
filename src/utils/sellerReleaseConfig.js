// Backend capability hints only. Never grant authorization from browser state.
export const SELLER_WEB_OFF=Object.freeze({ready:false,profileReady:false,trackingReady:false,walletReady:false,avatarReady:false})
export function resolveSellerWebFlags(data={},referralEnv={}) {
  if(!data || typeof data!=='object' || Array.isArray(data)) return SELLER_WEB_OFF
  if(['ready','trackingReady','walletReady','avatarReady'].some(k=>typeof data[k]!=='boolean')) return SELLER_WEB_OFF
  if(Object.hasOwn(data,'profileReady') && typeof data.profileReady!=='boolean')return SELLER_WEB_OFF
  // Backward-compatible with the original four-boolean Backend response.
  const profileReady=data.profileReady ?? data.ready
  if(data.ready && !profileReady)return SELLER_WEB_OFF
  if(!profileReady)return SELLER_WEB_OFF
  const ready=data.ready===true
  const referralReady=['VITE_SHADOW_REFERRAL_READ_READY','VITE_SHADOW_REFERRAL_WRITE_READY','VITE_SHADOW_REFERRAL_QR_READY','VITE_SHADOW_REFERRAL_WITHDRAWAL_READY'].every(k=>referralEnv[k]==='true')
  return Object.freeze({ready,profileReady:true,trackingReady:ready&&data.trackingReady,avatarReady:ready&&data.avatarReady,walletReady:ready&&data.walletReady&&referralReady})
}
// Profile-only transport never permits book sales, tracking, public storefront
// reads or management writes. Existing adapter and Backend verify identity.
export function restrictSellerProfileRequest(request){
  if(typeof request!=='function')throw new TypeError('Seller request required')
  return async function profileRequest(args={}){
    const method=args?.method??'GET',auth=args?.auth??'required'
    const permitted=auth==='required' && ((method==='GET'&&['/api/seller/me','/api/seller/me/finance'].includes(args?.path)) || (method==='POST'&&args?.path==='/api/seller/me/store'))
    if(!permitted)throw Object.assign(new Error('SELLER_NOT_READY'),{code:'SELLER_NOT_READY'})
    return request(args)
  }
}
export async function loadSellerWebFlags({baseUrl,fetcher,signal,referralEnv={}}={}) {
  try {
    const base=new URL(baseUrl)
    if(base.username||base.password||base.pathname!=='/'||base.search||base.hash||!(base.protocol==='https:'||base.protocol==='http:'&&['localhost','127.0.0.1'].includes(base.hostname)))return SELLER_WEB_OFF
    const response=await fetcher(new URL('/api/seller/runtime',base.origin).href,{
      method:'GET',headers:{Accept:'application/json'},credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',signal,
    })
    if(!response.ok||signal?.aborted)return SELLER_WEB_OFF
    const payload=await response.json()
    if(signal?.aborted||payload?.ok!==true)return SELLER_WEB_OFF
    return resolveSellerWebFlags(payload.data,referralEnv)
  } catch {return SELLER_WEB_OFF}
}
