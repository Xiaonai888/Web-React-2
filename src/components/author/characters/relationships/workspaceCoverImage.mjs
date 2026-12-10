// Device-only center crop. Never send the source image or base64 to Render/Supabase.
export const COVER_MAX_SOURCE=10*1024*1024
export const COVER_MAX_BYTES=512000
export const COVER_SIZES=[[1280,720,.84],[1280,720,.72],[960,540,.76],[960,540,.62],[640,360,.65],[480,270,.55]]
const MIME=new Set(['image/jpeg','image/png','image/webp'])
const fail=(code,message)=>Object.assign(new Error(message||code),{code})
const active=signal=>{if(signal?.aborted)throw new DOMException('Canceled','AbortError')}
export function coverCrop(width,height){
  if(!Number.isSafeInteger(width)||!Number.isSafeInteger(height)||width<1||height<1||width>12000||height>12000||width*height>60000000)throw fail('CR_COVER_DIMENSIONS','Image dimensions are too large or invalid.')
  const w=Math.min(width,height*16/9),h=w*9/16
  return {x:(width-w)/2,y:(height-h)/2,width:w,height:h}
}
async function decode(file,signal){
  const url=URL.createObjectURL(file),image=new Image()
  try{await new Promise((resolve,reject)=>{const abort=()=>finish(new DOMException('Canceled','AbortError'));function finish(error){image.onload=null;image.onerror=null;signal?.removeEventListener('abort',abort);error?reject(error):resolve()}image.onload=()=>finish();image.onerror=()=>finish(fail('CR_COVER_DECODE','Unable to read this image.'));signal?.addEventListener('abort',abort,{once:true});if(signal?.aborted)return abort();image.src=url});return {image,close:()=>{image.src='';URL.revokeObjectURL(url)}}}catch(e){image.src='';URL.revokeObjectURL(url);throw e}
}
export async function prepareWorkspaceCover(file,{signal}={}){
  if(!file||!MIME.has(file.type)||!Number.isSafeInteger(file.size)||file.size<16||file.size>COVER_MAX_SOURCE)throw fail('CR_COVER_INPUT','Choose JPEG, PNG or WebP up to 10 MB.')
  active(signal);const decoded=await decode(file,signal),canvas=document.createElement('canvas')
  try{const {image}=decoded,crop=coverCrop(image.naturalWidth,image.naturalHeight),ctx=canvas.getContext('2d',{alpha:true});if(!ctx)throw fail('CR_COVER_COMPRESS','Image compression unavailable.')
    for(const [w,h,q] of COVER_SIZES){active(signal);canvas.width=w;canvas.height=h;ctx.drawImage(image,crop.x,crop.y,crop.width,crop.height,0,0,w,h);const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/webp',q));active(signal);if(!blob||blob.type!=='image/webp')throw fail('CR_COVER_COMPRESS','WebP compression unavailable.');if(blob.size>=30&&blob.size<=COVER_MAX_BYTES)return blob}
    throw fail('CR_COVER_SIZE','Unable to compress cover below 500 KB.')
  }finally{decoded.close();canvas.width=0;canvas.height=0}
}
