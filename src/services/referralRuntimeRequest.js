// Use only the existing authenticated API origin; no alternate server or token store.
const UUID='[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}'
const root='/api/referral'
const READ=new Set(['/overview','/readers','/history','/rewards','/withdrawals'])
const WRITE=new Set(['/code','/bind','/transfer'])
const QR=new Set(['/payment/profile/init','/payment/profile/finalize','/payment/profile/discard'])
const fail=code=>Object.assign(new Error(code),{code})
export function createReferralRuntimeRequest({ready=false,writesReady=false,qrReady=false,withdrawalReady=false,baseUrl,getToken,isCurrent,fetcher}={}){
  const base=new URL(baseUrl)
  if(base.username||base.password||base.pathname!=='/'||base.search||base.hash||!(base.protocol==='https:'||base.protocol==='http:'&&['localhost','127.0.0.1'].includes(base.hostname)))throw new TypeError('Invalid API origin')
  if([getToken,isCurrent,fetcher].some(fn=>typeof fn!=='function'))throw new TypeError('Referral auth adapter required')
  return async function request({path,method='GET',body,signal}={}){
    if(!ready)throw fail('REFERRAL_NOT_READY')
    if(typeof path!=='string'||path.length>2048||!path.startsWith(root+'/')||/[\\#\u0000-\u0020]/.test(path)||!['GET','POST'].includes(method))throw fail('REFERRAL_INVALID_REQUEST')
    const url=new URL(path,base.origin), sub=url.pathname.slice(root.length)
    if(url.origin!==base.origin||url.pathname!==path.split('?')[0])throw fail('REFERRAL_INVALID_REQUEST')
    const get=method==='GET'
    const read=get&&READ.has(sub)
    const write=!get&&WRITE.has(sub)
    const qr=get&&sub==='/payment/profile/review'||!get&&QR.has(sub)
    const withdrawal=get&&sub==='/payment/terms'||!get&&(sub==='/withdrawals'||new RegExp(`^/withdrawals/${UUID}/cancel$`,'i').test(sub))
    if(!(read||write||qr||withdrawal))throw fail('REFERRAL_INVALID_REQUEST')
    if(write&&!writesReady||qr&&!qrReady||withdrawal&&!withdrawalReady)throw fail('REFERRAL_NOT_READY')
    const allowedQuery=read&&sub!=='/overview'?sub==='/history'?['page','kind']:['page']:[]
    const seen=new Set()
    for(const [key,value] of url.searchParams){if(!allowedQuery.includes(key)||seen.has(key)||key==='page'&&!/^[1-9]\d{0,6}$/.test(value)||key==='kind'&&value!=='transfer')throw fail('REFERRAL_INVALID_REQUEST');seen.add(key)}
    if(get&&body!==undefined||!get&&(!body||typeof body!=='object'||Array.isArray(body)))throw fail('REFERRAL_INVALID_REQUEST')
    const assertCurrent=()=>{if(!isCurrent()||!getToken())throw fail('REFERRAL_SESSION_CHANGED');if(signal?.aborted)throw fail('REFERRAL_REQUEST_CANCELED')}
    assertCurrent()
    const headers={Accept:'application/json',Authorization:`Bearer ${getToken()}`}
    let payload
    if(!get){payload=JSON.stringify(body);if(!payload||payload.length>16000)throw fail('REFERRAL_INVALID_REQUEST');headers['Content-Type']='application/json'}
    const response=await fetcher(url.href,{method,headers,body:payload,signal,credentials:'omit',redirect:'error',cache:'no-store',referrerPolicy:'no-referrer'})
    assertCurrent()
    const result=await response.json().catch(()=>null)
    assertCurrent()
    if(!response.ok||result?.ok!==true||!Object.hasOwn(result,'data'))return {ok:false,code:typeof result?.code==='string'&&/^REFERRAL_[A-Z0-9_]+$/.test(result.code)?result.code:'REFERRAL_OPERATION_FAILED'}
    return result
  }
}
export function referralData(result){if(result?.ok!==true||!Object.hasOwn(result,'data'))throw fail(result?.code||'REFERRAL_OPERATION_FAILED');return result.data}
// The signed URL must be an R2 PUT for this exact reader/review. No public CDN,
// API fallback, Authorization header or arbitrary user supplied URL.
export function referralQrUploadUrl(value,userId,reviewId,mime){
  const ext={'image/png':'png','image/jpeg':'jpg','image/webp':'webp'}[mime]
  const validId=new RegExp(`^${UUID}$`,'i')
  if(!ext||!validId.test(userId)||!validId.test(reviewId)||typeof value!=='string')throw fail('REFERRAL_PRIVATE_QR_UNAVAILABLE')
  const u=new URL(value)
  if(u.protocol!=='https:'||u.username||u.password||u.port||u.hash||!/^[a-z0-9-]+\.r2\.cloudflarestorage\.com$/i.test(u.hostname)||!u.pathname.endsWith(`/referral-qr-temp/${userId}/${reviewId}.${ext}`)||!u.searchParams.get('X-Amz-Signature')||u.searchParams.get('X-Amz-Algorithm')!=='AWS4-HMAC-SHA256')throw fail('REFERRAL_PRIVATE_QR_UNAVAILABLE')
  const signed=u.searchParams.get('X-Amz-SignedHeaders')?.split(';')||[]
  if(!signed.includes('content-type')||!signed.includes('content-length'))throw fail('REFERRAL_PRIVATE_QR_UNAVAILABLE')
  return u.href
}
