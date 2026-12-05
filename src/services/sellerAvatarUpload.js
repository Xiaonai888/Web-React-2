import {getAuthToken} from '../config/api'
import {optimizeImageForUpload} from '../utils/imageUploadOptimizer'
import {uploadMediaWithFallback} from '../utils/uploadMediaWithFallback'
// Dedicated category must be registered in the existing frontend/backend R2
// allowlists and verified by seller ownership adapter before enabling uploads.
// Never reuse a reader/author avatar key or route images through Render.
export async function uploadSellerAvatar({file,signal,ready=false,onProgress}={}){
 if(ready!==true)throw new Error('SELLER_AVATAR_NOT_READY')
 if(!file||!['image/jpeg','image/png','image/webp'].includes(file.type)||!Number.isSafeInteger(file.size)||file.size<16||file.size>5*1024*1024)throw new Error('SELLER_INVALID_AVATAR')
 const token=getAuthToken();if(!token)throw new Error('SELLER_UNAUTHORIZED')
 const check=()=>{if(signal?.aborted||token!==getAuthToken())throw new Error('SELLER_UPLOAD_CANCELED')}
 check();const optimized=await optimizeImageForUpload(file,{preset:'avatar',maxSourceBytes:5*1024*1024});check()
 if(!optimized?.file||optimized.file.size>2*1024*1024)throw new Error('SELLER_INVALID_AVATAR')
 const data=await uploadMediaWithFallback({file:optimized.file,category:'seller_store_avatar',token,signal,onProgress});check()
 const value=data?.image_url||data?.imageUrl
 if(typeof value!=='string'||value.length>2048)throw new Error('SELLER_INVALID_AVATAR')
 const url=new URL(value);if(url.protocol!=='https:'||url.username||url.password||url.hash)throw new Error('SELLER_INVALID_AVATAR')
 return value // canonical backend must still verify the finalized R2 key belongs to this owner/store.
}
