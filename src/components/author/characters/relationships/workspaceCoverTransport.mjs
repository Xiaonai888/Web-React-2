import {id,draftError} from './workspaceDraftModel.mjs'
import {COVER_MAX_BYTES} from './workspaceCoverImage.mjs'
const BUCKET='shadow-character-private-media'
// Never follow redirects or accept an upload/read destination outside private R2.
export function checkedCoverUrl(value,coverId,kind){
  let u;try{u=new URL(value)}catch{throw draftError('CR_COVER_INVALID_URL')}
  const key=`/${BUCKET}/relationship-covers/${kind==='upload'?'temp':'final'}/${id(coverId)}.webp`
  if(typeof value!=='string'||value.length>4096||u.protocol!=='https:'||!(/^[a-z0-9-]+\.r2\.cloudflarestorage\.com$/i.test(u.hostname))||u.username||u.password||u.port||u.hash||u.pathname!==key||u.searchParams.get('X-Amz-Algorithm')!=='AWS4-HMAC-SHA256'||u.searchParams.get('X-Amz-Expires')!=='300'||u.searchParams.getAll('X-Amz-Signature').length!==1||!(/^[0-9a-f]{64}$/i.test(u.searchParams.get('X-Amz-Signature')||'')))throw draftError('CR_COVER_INVALID_URL','Invalid private cover destination.')
  return u.href
}
export function createWorkspaceCoverApi({baseUrl,token,isActive,fetchImpl=globalThis.fetch}){
  const root=`${String(baseUrl||'').replace(/\/+$/,'')}/api/author-character-relationships/workspace`
  function active(signal){if(signal?.aborted)throw new DOMException('Canceled','AbortError');if(!token||!isActive(token))throw draftError('CR_LOGIN_REQUIRED','Account changed. Please sign in again.')}
  async function request(path,{method='GET',body,signal}={}){active(signal);const r=await fetchImpl(root+path,{method,signal,cache:'no-store',redirect:'error',headers:{Authorization:`Bearer ${token}`,...(body===undefined?{}:{'Content-Type':'application/json'})},...(body===undefined?{}:{body:JSON.stringify(body)})});active(signal);const data=await r.json().catch(()=>null);active(signal);if(!r.ok||data?.ok!==true)throw Object.assign(draftError(data?.code||'CR_COVER_UNCONFIRMED',data?.message||'Cover request not confirmed.'),{status:r.status});return data}
  function ready(row,x){if(row.cover_id!==x||row.state!=='ready'||row.media?.expires_in!==300)throw draftError('CR_COVER_UNCONFIRMED');checkedCoverUrl(row.media.url,x,'read');return {cover_id:x,media:row.media}}
  async function upload(blob,requestId,{signal,onStage=()=>{}}={}){
    const x=id(requestId);if(blob?.type!=='image/webp'||!Number.isSafeInteger(blob.size)||blob.size<30||blob.size>COVER_MAX_BYTES)throw draftError('CR_COVER_SIZE')
    onStage('preparing');let row=await request('/cover/init',{method:'POST',body:{request_id:x,mime_type:blob.type,file_size:blob.size},signal});if(row.state==='ready')return ready(row,x)
    if(row.cover_id!==x||row.state!=='reserved'||row.expires_in_seconds!==300||row.required_headers?.['Content-Type']!=='image/webp'||row.required_headers?.['Cache-Control']!=='private, no-store')throw draftError('CR_COVER_UNCONFIRMED')
    const url=checkedCoverUrl(row.upload_url,x,'upload');active(signal);onStage('uploading')
    // Browser supplies signed Content-Length; bearer token never goes to R2.
    const put=await fetchImpl(url,{method:'PUT',body:blob,signal,redirect:'error',credentials:'omit',headers:{'Content-Type':'image/webp','Cache-Control':'private, no-store'}});active(signal);if(!put.ok)throw draftError('CR_COVER_R2_REJECTED','Cloudflare rejected the cover upload.')
    onStage('verifying');row=await request('/cover/finalize',{method:'POST',body:{cover_id:x},signal});return ready(row,x)
  }
  async function get(x,signal){x=id(x);const row=await request(`/cover/${x}`,{signal});if(row.state==='ready')return ready(row,x);if(row.cover_id!==x||!['reserved','copying'].includes(row.state))throw draftError('CR_COVER_UNCONFIRMED');return {cover_id:x,state:row.state}}
  async function preview(x,media,signal){active(signal);if(media?.expires_in!==300)throw draftError('CR_COVER_INVALID_URL');const url=checkedCoverUrl(media.url,x,'read');const r=await fetchImpl(url,{signal,cache:'no-store',credentials:'omit',redirect:'error',referrerPolicy:'no-referrer'});active(signal);if(!r.ok||r.headers.get('content-type')?.split(';')[0]!=='image/webp')throw draftError('CR_COVER_READ_FAILED');const length=Number(r.headers.get('content-length'));if(length>COVER_MAX_BYTES)throw draftError('CR_COVER_SIZE');const blob=await r.blob();active(signal);if(blob.type!=='image/webp'||blob.size<30||blob.size>COVER_MAX_BYTES)throw draftError('CR_COVER_READ_FAILED');return blob}
  return {upload,get,preview}
}
