// Seller UI release hints are obtained from the Backend, not VITE Seller ENV.
// Browser data never grants permission; every protected operation is checked
// by existing Backend auth and DB policy. Existing Referral UI gates are kept.
export const SELLER_WEB_OFF=Object.freeze({ready:false,trackingReady:false,walletReady:false,avatarReady:false})
export function resolveSellerWebFlags(data={},referralEnv={}) {
  if(!data || typeof data!=='object' || Array.isArray(data) || data.ready!==true) return SELLER_WEB_OFF
  if(['trackingReady','walletReady','avatarReady'].some(k=>typeof data[k]!=='boolean')) return SELLER_WEB_OFF
  const referralReady=['VITE_SHADOW_REFERRAL_READ_READY','VITE_SHADOW_REFERRAL_WRITE_READY','VITE_SHADOW_REFERRAL_QR_READY','VITE_SHADOW_REFERRAL_WITHDRAWAL_READY'].every(k=>referralEnv[k]==='true')
  return Object.freeze({ready:true,trackingReady:data.trackingReady,avatarReady:data.avatarReady,walletReady:data.walletReady&&referralReady})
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
