import { useEffect, useRef, useState } from 'react'
import { Send, Sparkles, Square, X, Trash2 } from 'lucide-react'
import { getAuthToken } from '../../config/api'
import { isSameReaderSession } from '../../utils/readerActiveAccount'
import { getStoryLanguageLabel } from '../../utils/storyLanguage'
import { sendAcademyReaderMessage } from './shadowAcademyReaderApi.js'
import { academyChatAppend } from './shadowAcademyReaderClient.js'
import { useAcademyReaderText } from './shadowAcademyReaderText.js'

function errorKey(e){
 if(e?.status===401||e?.status===403)return 'signIn'
 if(e?.status===429)return 'rate'
 return ({SHADOW_AI_ACADEMY_READER_DISABLED:'disabled',SHADOW_AI_ACADEMY_INVALID:'invalid',SHADOW_AI_ACADEMY_TIMEOUT:'timeout',SHADOW_AI_ACADEMY_SESSION_REQUIRED:'session'})[e?.code]??'error'
}
export default function ShadowAcademyChat({onClose,onOpenStory,storyId=null}){
 const {tr,language}=useAcademyReaderText()
 const [initialToken]=useState(()=>getAuthToken())
 const [message,setMessage]=useState(''),[turns,setTurns]=useState([]),[pending,setPending]=useState(''),[error,setError]=useState(''),[sessionLost,setSessionLost]=useState(false)
 const controller=useRef(null),sequence=useRef(0),bottom=useRef(null),active=useRef(true)
 const signedIn=Boolean(initialToken&&isSameReaderSession(initialToken,getAuthToken()))&&!sessionLost
 const busy=Boolean(pending)
 function cancel(){const old=controller.current;controller.current=null;old?.abort();setPending('')}
 function verifySession(){
  if(initialToken&&!isSameReaderSession(initialToken,getAuthToken())){cancel();setTurns([]);setMessage('');setError('session');setSessionLost(true);return false}
  return Boolean(initialToken)
 }
 useEffect(()=>{
  active.current=true
  const verify=()=>verifySession()
  window.addEventListener('storage',verify);window.addEventListener('focus',verify);document.addEventListener('visibilitychange',verify)
  return ()=>{active.current=false;controller.current?.abort();controller.current=null;window.removeEventListener('storage',verify);window.removeEventListener('focus',verify);document.removeEventListener('visibilitychange',verify)}
 },[initialToken])
 useEffect(()=>{bottom.current?.scrollIntoView({block:'nearest'})},[turns,pending,error])
 async function send(){
  const text=message.trim()
  if(!text||controller.current||!verifySession()||sessionLost)return
  const request=new AbortController();controller.current=request;const id=++sequence.current
  setPending(text);setError('')
  try{
   const reply=await sendAcademyReaderMessage({message:text,language,storyLanguage:getStoryLanguageLabel(),storyId,variant:id%1000000},{signal:request.signal})
   if(!active.current||controller.current!==request||request.signal.aborted||!verifySession())return
   setTurns(old=>academyChatAppend(old,{id,sent:text,reply}));setMessage('')
  }catch(e){if(active.current&&controller.current===request&&!request.signal.aborted&&verifySession())setError(errorKey(e))}
  finally{if(active.current&&controller.current===request){controller.current=null;setPending('')}}
 }
 function clear(){cancel();setTurns([]);setMessage('');setError('')}
 function close(){cancel();setTurns([]);setMessage('');onClose?.()}
 const iconButton='app-muted shrink-0 rounded-full p-2'
 return <section aria-label={tr('title')} className="app-card app-border mx-auto flex h-full min-h-0 w-full max-w-[620px] flex-col border-x">
  <header className="app-nav app-border flex shrink-0 items-center gap-2 border-b px-3 py-2"><Sparkles size={20} className="app-accent"/><h2 className="app-title flex-1 text-[16px] font-bold">{tr('title')}</h2><button type="button" onClick={clear} disabled={!signedIn||(!turns.length&&!message&&!busy)} aria-label={tr('clear')} className={iconButton}><Trash2 size={18}/></button><button type="button" onClick={close} aria-label={tr('close')} className={iconButton}><X size={20}/></button></header>
  <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-3 text-[14px]" aria-live="polite">
   <div className="app-soft rounded-xl p-3"><p className="app-title font-semibold">{tr('hello')}</p><p className="app-muted mt-2 text-[12px]">{tr('privacy')}</p><p className="app-muted mt-1 text-[12px]">{tr('independent')}</p></div>
   {!signedIn&&<p role="alert" className="app-danger">{tr(sessionLost||initialToken?'session':'signIn')}</p>}
   {signedIn&&turns.map(({id,sent,reply})=><article key={id} className="space-y-2"><div className="flex justify-end"><p className="max-w-[90%] whitespace-pre-wrap break-words rounded-2xl bg-[#7951d1] px-4 py-3 text-white">{sent}</p></div><div className="app-soft space-y-2 rounded-2xl p-3"><p className="app-title whitespace-pre-wrap break-words">{reply.text}</p>{reply.stories.map(s=><div key={s.story_id} className="app-card app-border rounded-xl border p-3"><p className="app-title break-words font-semibold">{s.title}</p><p className="app-muted mt-1 text-[12px]">{[tr('episodes',{count:s.total_episodes}),s.completed&&tr('completed'),s.fully_free&&tr('free')].filter(Boolean).join(' · ')}</p>{onOpenStory&&<button type="button" className="app-accent mt-2 text-[12px] font-semibold" onClick={()=>{if(verifySession())onOpenStory(s.story_id)}}>{tr('openStory')}</button>}</div>)}</div></article>)}
   {signedIn&&pending&&<><div className="flex justify-end"><p className="max-w-[90%] whitespace-pre-wrap break-words rounded-2xl bg-[#7951d1] px-4 py-3 text-white">{pending}</p></div><p role="status" className="app-muted">{tr('thinking')}</p></>}
   {signedIn&&error&&<p role="alert" className="app-danger">{tr(error)}</p>}<div ref={bottom}/>
  </div>
  <form className="app-border shrink-0 space-y-2 border-t p-3" onSubmit={e=>{e.preventDefault();void send()}}>
   {storyId&&<button type="button" disabled={!signedIn||busy||Boolean(message.trim())} className="app-soft app-title rounded-xl px-3 py-2 text-[12px]" onClick={()=>setMessage(tr('summary'))}>{tr('summary')}</button>}
   <div className="flex items-end gap-2"><textarea rows={2} maxLength={2000} value={signedIn?message:''} disabled={!signedIn||busy} onChange={e=>setMessage(e.target.value)} placeholder={tr('placeholder')} aria-label={tr('placeholder')} className="app-input app-border min-w-0 flex-1 resize-none rounded-xl border px-3 py-2 text-[14px]" onKeyDown={e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.nativeEvent.isComposing){e.preventDefault();void send()}}}/>{busy?<button type="button" onClick={cancel} aria-label={tr('stop')} className="app-soft app-title rounded-full p-3"><Square size={18}/></button>:<button type="submit" disabled={!signedIn||!message.trim()} aria-label={tr('send')} className="rounded-full bg-[#7951d1] p-3 text-white disabled:opacity-40"><Send size={18}/></button>}</div>
  </form>
 </section>
}
