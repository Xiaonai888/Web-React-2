import { useEffect, useRef, useState } from 'react'
import { API_BASE_URL, getAuthToken } from '../../config/api'
import { Receipt, ChevronDown, ChevronUp } from 'lucide-react'
import ReaderReceiptOrderPicker from './ReaderReceiptOrderPicker'

const UUID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i
const safeUrl = value => {
  try {
    const u = new URL(value)
    return u.protocol === 'https:' && /^[a-f0-9]{32}\.r2\.cloudflarestorage\.com$/i.test(u.hostname) && u.searchParams.has('X-Amz-Signature') && !u.username && !u.password && !u.port
  } catch { return false }
}
const words = {
  km: { title:'វិក្កយបត្របង់ប្រាក់', refresh:'ផ្ទុកឡើងវិញ', empty:'មិនទាន់មានវិក្កយបត្រ', loading:'កំពុងផ្ទុក…', error:'មិនអាចផ្ទុកវិក្កយបត្របាន', view:'មើលវិក្កយបត្រ', close:'បិទ', prev:'មុន', next:'បន្ទាប់', pending:'បានទទួលវិក្កយបត្រ — មិនទាន់បញ្ជាក់ការបង់ប្រាក់', hint:'ព័ត៌មាន OCR មិនទាន់ផ្ទៀងផ្ទាត់', name:'ឈ្មោះ', id:'លេខប្រតិបត្តិការ', amount:'ទឹកប្រាក់', open:'បើករូបដើម' },
  en: { title:'Payment receipts', refresh:'Refresh', empty:'No receipts submitted', loading:'Loading…', error:'Could not load receipts', view:'View receipt', close:'Close', prev:'Previous', next:'Next', pending:'Receipt received — payment not confirmed', hint:'Unverified device OCR', name:'Sender name', id:'Transaction ID', amount:'Amount', open:'Open original' },
}

// Keep the existing filename for compatibility. Both roles use their own
// server-authorized routes; no bank data or payment approval is exposed here.
export default function AuthorPaymentReceiptPanel({ conversationId, locale='km', role='author', refreshKey=0 }) {
  if (!UUID.test(conversationId??'') || !['reader','author'].includes(role)) return null
  return <Panel key={`${role}:${conversationId}`} conversationId={conversationId} locale={locale} role={role} refreshKey={refreshKey}/>
}
function Panel({conversationId,locale,role,refreshKey}) {
  const t=words[locale==='km'?'km':'en']
  const [page,setPage]=useState(1),[list,setList]=useState(null),[open,setOpen]=useState(false),[selected,setSelected]=useState(null),[detail,setDetail]=useState(null),[image,setImage]=useState(null),[error,setError]=useState(false),[revision,setRevision]=useState(0),[disabled,setDisabled]=useState(false)
  const lastSubmitRefresh=useRef(refreshKey)
  const root=`${API_BASE_URL}/api/payment-receipt-review/${role}/${conversationId}`
  const token=getAuthToken()
  async function request(path,signal){
    if(!token||getAuthToken()!==token)throw new Error('Account changed')
    const res=await fetch(root+path,{headers:{Accept:'application/json',Authorization:`Bearer ${token}`},signal,cache:'no-store',redirect:'error'})
    const result=await res.json().catch(()=>null)
    if(getAuthToken()!==token)throw new Error('Account changed')
    if(!res.ok||result?.ok!==true)throw Object.assign(new Error('Unavailable'),{code:result?.code,status:res.status})
    return result
  }
  useEffect(()=>{
    setList(null);setOpen(false);setSelected(null);setDetail(null);setImage(null);setDisabled(false);setError(false)
  },[root,token])
  useEffect(()=>{
    if(lastSubmitRefresh.current===refreshKey)return
    lastSubmitRefresh.current=refreshKey
    setPage(1);setOpen(true);setRevision(n=>n+1)
  },[refreshKey])
  useEffect(()=>{
    if(!token||disabled)return
    const c=new AbortController();let inFlight=false
    async function load(){
      if(inFlight||c.signal.aborted||document.visibilityState==='hidden')return
      inFlight=true
      try{
        const v=await request(`?page=${page}`,c.signal)
        if(!Array.isArray(v.items)||typeof v.hasMore!=='boolean')throw new Error('Invalid response')
        if(!c.signal.aborted){setList(v);setError(false)}
      }catch(e){if(!c.signal.aborted){if(e?.code==='RECEIPT_DISABLED'||e?.status===404||e?.status===401||e?.status===403){setDisabled(true);setList(null);setOpen(false);setSelected(null);setDetail(null);setImage(null)}else setError(true)}}
      finally{inFlight=false}
    }
    void load()
    const visible=()=>{if(document.visibilityState==='visible')void load()}
    document.addEventListener('visibilitychange',visible)
    // Only one small metadata request per minute while the chat is visible.
    const timer=setInterval(()=>void load(),60000)
    return()=>{c.abort();clearInterval(timer);document.removeEventListener('visibilitychange',visible)}
  },[root,token,page,revision,disabled])
  useEffect(()=>{
    const c=new AbortController();setDetail(null);setImage(null)
    if(selected&&!disabled){
      Promise.all([request(`/${selected}`,c.signal),request(`/${selected}/image`,c.signal)]).then(([d,i])=>{
        if(!c.signal.aborted){setDetail(d);if(safeUrl(i.imageUrl))setImage(i.imageUrl);else setError(true)}
      }).catch(()=>{if(!c.signal.aborted)setError(true)})
    }
    return()=>c.abort()
  },[root,token,selected,revision,disabled])
  useEffect(()=>{if(!image)return;const timer=setTimeout(()=>setImage(null),55000);return()=>clearTimeout(timer)},[image])
  if(disabled||!token||(!open&&!list?.items?.length))return null
  const f=detail?.receipt?.ocr_hint?.fields||{}
  const amount=Number.isSafeInteger(f.amountMinor)&&['USD','KHR'].includes(f.currency)?`${f.currency} ${f.currency==='USD'?(f.amountMinor/100).toFixed(2):f.amountMinor}`:'—'
  const date=value=>{const d=new Date(value);return Number.isFinite(d.getTime())?d.toLocaleString(locale==='km'?'km-KH':'en',{timeZone:'Asia/Phnom_Penh'}):'—'}
  return <section style={{margin:'6px 12px',border:'1px solid var(--shadow-border,#ddd)',borderRadius:12,padding:10,color:'var(--shadow-text-primary,#111827)'}}>
    <button type="button" aria-expanded={open} onClick={()=>{setOpen(v=>!v);if(open)setSelected(null);else setRevision(n=>n+1)}} style={{display:'flex',alignItems:'center',gap:8,width:'100%',textAlign:'left',background:'none',border:0,color:'inherit'}}><Receipt size={18}/><strong style={{flex:1}}>{t.title}</strong>{open?<ChevronUp size={16}/>:<ChevronDown size={16}/>}</button>
    {open&&<div style={{display:'grid',gap:8,maxHeight:'38dvh',overflowY:'auto',paddingTop:10}}>
      <button type="button" onClick={()=>setRevision(n=>n+1)}>{t.refresh}</button>
      {error&&<p role="alert">{t.error}</p>}
      {!list&&!error&&<p>{t.loading}</p>}
      {list&&<>{!list.items.length&&<p>{t.empty}</p>}{list.items.map(r=><div key={r.submission_id} style={{borderBottom:'1px solid var(--shadow-border,#ddd)',paddingBottom:8}}><small>{date(r.submitted_at)}</small><p>{t.pending}</p><button type="button" onClick={()=>{setSelected(r.submission_id);setError(false)}}>{t.view}</button></div>)}{(page>1||list.hasMore)&&<div><button disabled={page===1} onClick={()=>{setSelected(null);setList(null);setPage(n=>n-1)}}>{t.prev}</button> {page} <button disabled={!list.hasMore} onClick={()=>{setSelected(null);setList(null);setPage(n=>n+1)}}>{t.next}</button></div>}</>}
      {selected&&<div style={{display:'grid',gap:8}}><button type="button" onClick={()=>setSelected(null)}>{t.close}</button>{!detail&&!error&&<p>{t.loading}</p>}{detail&&<>{role==='reader'&&<ReaderReceiptOrderPicker key={selected} submissionId={selected} token={token}/>}<p>{t.hint}</p><div>{t.name}: {f.senderName??'—'}</div><div>{t.id}: {f.transactionId??'—'}</div><div>{t.amount}: {amount}</div>{image?<><img src={image} alt={t.title} referrerPolicy="no-referrer" style={{maxWidth:'100%',maxHeight:420,objectFit:'contain'}}/><a href={image} target="_blank" rel="noopener noreferrer">{t.open}</a></>:<button type="button" onClick={()=>setRevision(n=>n+1)}>{t.view}</button>}</>}</div>}
    </div>}
  </section>
}
