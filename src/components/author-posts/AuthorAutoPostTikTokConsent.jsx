import { useEffect, useRef, useState } from 'react'

const button='rounded-lg border border-[var(--shadow-border)] px-3 py-2 text-sm font-medium disabled:opacity-40'
const statuses={awaiting_consent:'Awaiting your approval',submitting:'Submission in progress — do not resubmit',submitted:'Sent to TikTok — not published yet',processing:'TikTok is processing your draft',awaiting_author:'Open TikTok and finish publishing from your inbox',published:'Published',failed:'Failed',needs_review:'Outcome uncertain — contact support before attempting again',cancelled:'Cancelled'}
const pollable=['submitted','processing','awaiting_author']
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const safeImage=value=>{try{const u=new URL(value);return typeof value==='string'&&u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&!u.search&&!u.hash?u.href:null}catch{return null}}
function validConsent(c,groupId){return c&&uuid.test(c.id||'')&&c.groupId===groupId&&Object.hasOwn(statuses,c.status)&&/^[a-f0-9]{64}$/.test(c.payloadHash||'')&&Number.isFinite(Date.parse(c.expiresAt))&&typeof c.displayName==='string'&&typeof c.post?.title==='string'&&typeof c.post?.caption==='string'&&Array.isArray(c.post.photos)&&c.post.photos.length>=1&&c.post.photos.length<=35&&c.post.photos.every(safeImage)}
export default function AuthorAutoPostTikTokConsent({groupId,actions,busy=false}){
 const [draft,setDraft]=useState(null)
 const [checked,setChecked]=useState(false)
 const [loading,setLoading]=useState(false)
 const [error,setError]=useState('')
 const [notice,setNotice]=useState('')
 const [needsRead,setNeedsRead]=useState(false)
 const active=useRef(true),lock=useRef(false),controller=useRef(null),lastPoll=useRef(0)
 useEffect(()=>{active.current=true;return()=>{active.current=false;controller.current?.abort()}},[])
 const disabled=busy||loading
 async function read(){
  if(lock.current||busy)return
  lock.current=true;setLoading(true);setError('');setChecked(false);setNeedsRead(true)
  const abort=new AbortController();controller.current=abort
  try{const result=await actions.readConsent(groupId,abort.signal);if(!validConsent(result.consent,groupId))throw new Error('Invalid TikTok preview response.');if(active.current&&!abort.signal.aborted){setDraft(result.consent);setNeedsRead(false)}}
  catch(e){if(active.current&&!abort.signal.aborted)setError(e.status===404?'No TikTok draft is available for this post.':e.message||'Could not load TikTok preview.')}
  finally{lock.current=false;if(active.current)setLoading(false)}
 }
 async function act(kind){
  if(lock.current||busy||needsRead||!draft)return
  if(kind==='submit'&&(!checked||draft.status!=='awaiting_consent'||Date.parse(draft.expiresAt)<=Date.now()))return
  if(kind==='cancel'&&draft.status!=='awaiting_consent')return
  if(kind==='poll'&&!pollable.includes(draft.status))return
  if(kind==='poll'&&Date.now()-lastPoll.current<60000){setError('Wait at least 60 seconds between status checks.');return}
  if(kind==='cancel'&&!window.confirm('Cancel this TikTok draft?'))return
  lock.current=true;setLoading(true);setError('');setNotice('');setChecked(false);setNeedsRead(true)
  if(kind==='poll')lastPoll.current=Date.now()
  try{
   const result=kind==='submit'?await actions.submitConsent({id:draft.id,payloadHash:draft.payloadHash,confirmed:true}):kind==='poll'?await actions.pollConsent(draft.id):await actions.cancelConsent(draft.id)
   if(!Object.hasOwn(statuses,result.status))throw new Error('Unknown TikTok outcome. Reload the draft before taking another action.')
   if(active.current){setDraft(d=>({...d,status:result.status}));setNotice(statuses[result.status]);setNeedsRead(false)}
  }catch(e){if(active.current)setError(e.message||'Outcome not confirmed. Reload the draft before taking another action.')}
  finally{lock.current=false;if(active.current)setLoading(false)}
 }
 const awaiting=draft?.status==='awaiting_consent',expired=!!draft&&Date.parse(draft.expiresAt)<=Date.now()
 return <section className="space-y-3 rounded-xl border border-[var(--shadow-border)] p-3">
  <h3 className="text-sm font-semibold">TikTok Draft</h3>
  <p className="text-xs opacity-75">Review the exact content before sending it to TikTok. You must finish publishing in TikTok. Sending a draft does not mean it is published.</p>
  <button type="button" className={button} disabled={disabled} onClick={read}>{loading?'Please wait…':draft?'Reload draft':'Review TikTok draft'}</button>
  {draft&&<>
   <div className="space-y-2 text-sm"><p className="font-medium">{statuses[draft.status]}</p><p className="break-words text-xs">Account: {draft.displayName}</p><p className="text-xs opacity-70">Approval expires: {new Date(draft.expiresAt).toLocaleString(undefined,{timeZone:'Asia/Phnom_Penh',dateStyle:'medium',timeStyle:'short'})} (Cambodia)</p><strong className="block break-words">{draft.post.title}</strong><p className="max-h-64 overflow-y-auto whitespace-pre-wrap break-words">{draft.post.caption}</p><div className="flex gap-2 overflow-x-auto">{draft.post.photos.map((photo,i)=><img key={`${i}-${photo}`} src={safeImage(photo)} alt={`Preview ${i+1}`} loading="lazy" referrerPolicy="no-referrer" className="h-36 w-24 shrink-0 rounded-lg object-contain"/>)}</div><p className="text-xs">{draft.post.photos.length} photo(s)</p>{draft.errorCode&&<p className="break-all text-xs text-red-500">{draft.errorCode}</p>}</div>
   {awaiting&&<><label className="flex items-start gap-2 text-sm"><input type="checkbox" checked={checked} disabled={disabled||needsRead||expired} onChange={e=>setChecked(e.target.checked)}/><span>I approve sending this exact title, caption and photos to my TikTok account.</span></label><div className="flex flex-wrap gap-2"><button type="button" className={`${button} text-red-500`} disabled={disabled||needsRead} onClick={()=>act('cancel')}>Cancel draft</button><button type="button" className={button} disabled={disabled||needsRead||!checked||expired} onClick={()=>act('submit')}>Confirm &amp; send draft</button></div>{expired&&<p className="text-xs text-red-500">Approval expired. This draft cannot be submitted.</p>}</>}
   {pollable.includes(draft.status)&&<><button className={button} type="button" disabled={disabled||needsRead} onClick={()=>act('poll')}>Check publishing status</button><p className="text-xs opacity-70">Status can be checked once per minute.</p></>}
  </>}
  {notice&&<p role="status" className="text-xs">{notice}</p>}
  {needsRead&&!loading&&<p className="text-xs text-amber-600">Reload the draft to verify its current state before taking another action.</p>}
  {error&&<p role="alert" className="break-words text-xs text-red-500">{error}</p>}
 </section>
}
