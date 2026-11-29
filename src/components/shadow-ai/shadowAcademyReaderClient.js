const languages=['km','en','zh','ko','ja']
const storyLanguages=['Khmer','English','Chinese','Korean','Japanese']
const uuid=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/iu
const fault=(code,status=0)=>Object.assign(new Error(code),{code,status})
export const ACADEMY_CHAT_MAX_TURNS=10
export function academyChatAppend(turns,turn){return [...turns.slice(-(ACADEMY_CHAT_MAX_TURNS-1)),turn]}
export function validateAcademyChatInput({message,language,storyLanguage,storyId=null,variant=0}={}){
 if(typeof message!=='string'||!message.trim()||[...message.trim()].length>2000||new TextEncoder().encode(message).length>8000||/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/u.test(message)||!languages.includes(language)||!storyLanguages.includes(storyLanguage)||(storyId!==null&&(typeof storyId!=='string'||!uuid.test(storyId)))||!Number.isSafeInteger(variant)||variant<0||variant>1000000)throw fault('SHADOW_AI_ACADEMY_INVALID',400)
 return {message:message.trim(),language,storyLanguage,storyId,variant}
}
function normalizeReply(data,language){
 if(data?.ok!==true||data.language!==language||data.external_requests!==0||typeof data.kind!=='string'||typeof data.text!=='string'||!data.text.trim()||new TextEncoder().encode(data.text).length>32000)throw fault('SHADOW_AI_ACADEMY_UNAVAILABLE')
 const stories=data.stories??[]
 if(!Array.isArray(stories)||stories.length>5||stories.some(s=>typeof s?.story_id!=='string'||!uuid.test(s.story_id)||typeof s.title!=='string'||!s.title.trim()||s.title.length>600||!storyLanguages.includes(s.language)||!Number.isInteger(s.total_episodes)||s.total_episodes<1))throw fault('SHADOW_AI_ACADEMY_UNAVAILABLE')
 return {text:data.text,kind:data.kind,language,stories:stories.map(s=>({story_id:s.story_id,title:s.title,language:s.language,total_episodes:s.total_episodes,completed:s.completed===true,fully_free:s.fully_free===true})),requires_existing_handler:data.requires_existing_handler===true}
}
export function createAcademyReaderClient({baseUrl,getToken,isSameSession,fetchImpl=globalThis.fetch,timeoutMs=25000}={}){
 if(typeof baseUrl!=='string'||!baseUrl||[getToken,isSameSession,fetchImpl].some(f=>typeof f!=='function')||!Number.isInteger(timeoutMs)||timeoutMs<1||timeoutMs>60000)throw new TypeError('Academy client dependencies required')
 return async function send(raw,{signal}={}){
  const body=validateAcademyChatInput(raw),token=getToken()
  if(!token||!isSameSession(token,token))throw fault('SHADOW_AI_ACADEMY_SESSION_REQUIRED',401)
  if(signal?.aborted)throw fault('SHADOW_AI_ACADEMY_CANCELLED')
  const controller=new AbortController()
  const abort=()=>controller.abort()
  signal?.addEventListener('abort',abort,{once:true})
  const timer=setTimeout(abort,timeoutMs)
  const active=()=>isSameSession(token,getToken())
  try{
   const response=await fetchImpl(`${baseUrl.replace(/\/$/u,'')}/api/shadow-ai/academy/message`,{method:'POST',headers:{Accept:'application/json','Content-Type':'application/json',Authorization:`Bearer ${token}`},body:JSON.stringify(body),signal:controller.signal,cache:'no-store',redirect:'error'})
   if(!active())throw fault('SHADOW_AI_ACADEMY_SESSION_REQUIRED',401)
   const data=await response.json().catch(()=>null)
   if(!active())throw fault('SHADOW_AI_ACADEMY_SESSION_REQUIRED',401)
   if(controller.signal.aborted)throw fault('SHADOW_AI_ACADEMY_CANCELLED')
   if(!response.ok||data?.ok!==true)throw fault(/^SHADOW_AI_ACADEMY_[A-Z0-9_]{1,80}$/u.test(data?.code??'')?data.code:'SHADOW_AI_ACADEMY_UNAVAILABLE',response.status)
   return normalizeReply(data,body.language)
  }catch(e){
   if(!active())throw fault('SHADOW_AI_ACADEMY_SESSION_REQUIRED',401)
   if(controller.signal.aborted)throw fault(signal?.aborted?'SHADOW_AI_ACADEMY_CANCELLED':'SHADOW_AI_ACADEMY_TIMEOUT')
   if(/^SHADOW_AI_ACADEMY_[A-Z0-9_]+$/u.test(e?.code??''))throw e
   throw fault('SHADOW_AI_ACADEMY_UNAVAILABLE')
  }finally{clearTimeout(timer);signal?.removeEventListener('abort',abort)}
 }
}
