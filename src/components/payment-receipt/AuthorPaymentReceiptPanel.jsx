import { useEffect, useRef, useState } from 'react'
import { API_BASE_URL, getAuthToken } from '../../config/api'
import { Receipt, ChevronDown, ChevronUp } from 'lucide-react'
import ReaderReceiptOrderPicker from './ReaderReceiptOrderPicker'
import { registerTranslationNamespace } from '../../i18n/registerTranslations'
import { useDisplayTranslation } from '../../utils/displayLanguage'

const UUID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i
const safeUrl = value => {
  try {
    const u = new URL(value)
    return u.protocol === 'https:' && /^[a-f0-9]{32}\.r2\.cloudflarestorage\.com$/i.test(u.hostname) && u.searchParams.has('X-Amz-Signature') && !u.username && !u.password && !u.port
  } catch { return false }
}
registerTranslationNamespace('receiptHistory', {
  km: { title:'វិក្កយបត្របង់ប្រាក់', refresh:'ផ្ទុកឡើងវិញ', empty:'មិនទាន់មានវិក្កយបត្រ', loading:'កំពុងផ្ទុក…', error:'មិនអាចផ្ទុកវិក្កយបត្របាន', view:'មើលវិក្កយបត្រ', close:'បិទ', prev:'មុន', next:'បន្ទាប់', pending:'បានទទួលវិក្កយបត្រ — មិនទាន់បញ្ជាក់ការបង់ប្រាក់', hint:'ព័ត៌មាន OCR មិនទាន់ផ្ទៀងផ្ទាត់', name:'ឈ្មោះ', id:'លេខប្រតិបត្តិការ', amount:'ទឹកប្រាក់', open:'បើករូបដើម', unread:'វិក្កយបត្រមិនទាន់អាន {{count}}' },
  en: { title:'Payment receipts', refresh:'Refresh', empty:'No receipts submitted', loading:'Loading…', error:'Could not load receipts', view:'View receipt', close:'Close', prev:'Previous', next:'Next', pending:'Receipt received — payment not confirmed', hint:'Unverified device OCR', name:'Sender name', id:'Transaction ID', amount:'Amount', open:'Open original', unread:'{{count}} unread receipts' },
  zh: { title:'付款凭证', refresh:'刷新', empty:'尚无付款凭证', loading:'加载中…', error:'无法加载付款凭证', view:'查看凭证', close:'关闭', prev:'上一页', next:'下一页', pending:'已收到凭证 — 付款尚未确认', hint:'未经验证的设备 OCR', name:'付款人姓名', id:'交易编号', amount:'金额', open:'打开原图', unread:'{{count}} 张未读凭证' },
  ja: { title:'支払い明細', refresh:'更新', empty:'明細はまだありません', loading:'読み込み中…', error:'明細を読み込めません', view:'明細を見る', close:'閉じる', prev:'前へ', next:'次へ', pending:'明細受領済み — 支払い未確認', hint:'未検証の端末 OCR', name:'送金者名', id:'取引 ID', amount:'金額', open:'元の画像を開く', unread:'未読の明細 {{count}} 件' },
  ko: { title:'결제 영수증', refresh:'새로고침', empty:'제출된 영수증 없음', loading:'불러오는 중…', error:'영수증을 불러올 수 없습니다', view:'영수증 보기', close:'닫기', prev:'이전', next:'다음', pending:'영수증 접수 — 결제 미확인', hint:'검증되지 않은 기기 OCR', name:'송금인 이름', id:'거래 ID', amount:'금액', open:'원본 이미지 열기', unread:'읽지 않은 영수증 {{count}}개' },
})

// Keep the existing filename for compatibility. Both roles use their own
// server-authorized routes; no bank data or payment approval is exposed here.
export default function AuthorPaymentReceiptPanel({ conversationId, locale='km', role='author', refreshKey=0 }) {
  if (!UUID.test(conversationId??'') || !['reader','author'].includes(role)) return null
  return <Panel key={`${role}:${conversationId}`} conversationId={conversationId} locale={locale} role={role} refreshKey={refreshKey}/>
}
function Panel({conversationId,locale,role,refreshKey}) {
  const { t }=useDisplayTranslation()
  const tr=(key,options)=>t(`receiptHistory.${key}`,options)
  const [noticeRevision,setNoticeRevision]=useState(0)
  const [page,setPage]=useState(1),[list,setList]=useState(null),[open,setOpen]=useState(false),[selected,setSelected]=useState(null),[detail,setDetail]=useState(null),[image,setImage]=useState(null),[error,setError]=useState(false),[revision,setRevision]=useState(0),[disabled,setDisabled]=useState(false)
  const lastSubmitRefresh=useRef(refreshKey)
  const root=`${API_BASE_URL}/api/payment-receipt-review/${role}/${conversationId}`
  const token=getAuthToken()
  async function request(path,signal,method='GET'){
    if(!token||getAuthToken()!==token)throw new Error('Account changed')
    const res=await fetch(root+path,{method,headers:{Accept:'application/json',Authorization:`Bearer ${token}`},signal,cache:'no-store',redirect:'error'})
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
  },[root,token,page,revision,noticeRevision,disabled])
  useEffect(()=>{
    const c=new AbortController();setDetail(null);setImage(null)
    if(selected&&!disabled){
      Promise.all([request(`/${selected}`,c.signal),request(`/${selected}/image`,c.signal)]).then(([d,i])=>{
        if(!c.signal.aborted && d?.receipt?.submission_id===selected){
          setDetail(d);if(safeUrl(i.imageUrl))setImage(i.imageUrl);else setError(true)
          if(role==='author' && document.visibilityState==='visible'){
            // Mark exactly the opened receipt, not the entire conversation.
            void request(`/${selected}/seen`,c.signal,'POST').then(result=>{
              if(!c.signal.aborted && typeof result.changed==='boolean')setNoticeRevision(n=>n+1)
            }).catch(()=>{}) // Keep history usable when the optional badge fails.
          }
        }else if(!c.signal.aborted){setError(true)}
      }).catch(()=>{if(!c.signal.aborted)setError(true)})
    }
    return()=>c.abort()
  },[root,token,selected,revision,disabled,role])
  useEffect(()=>{if(!image)return;const timer=setTimeout(()=>setImage(null),55000);return()=>clearTimeout(timer)},[image])
  if(disabled||!token||(!open&&!list?.items?.length))return null
  const unread=role==='author'&&Number.isSafeInteger(list?.unreadCount)&&list.unreadCount>0?list.unreadCount:0
  const f=detail?.receipt?.ocr_hint?.fields||{}
  const amount=Number.isSafeInteger(f.amountMinor)&&['USD','KHR'].includes(f.currency)?`${f.currency} ${f.currency==='USD'?(f.amountMinor/100).toFixed(2):f.amountMinor}`:'—'
  const date=value=>{const d=new Date(value);return Number.isFinite(d.getTime())?d.toLocaleString(['km','en','zh','ja','ko'].includes(locale)?locale:'en',{timeZone:'Asia/Phnom_Penh'}):'—'}
  return <section style={{margin:'6px 12px',border:'1px solid var(--shadow-border,#ddd)',borderRadius:12,padding:10,color:'var(--shadow-text-primary,#111827)'}}>
    <button type="button" aria-expanded={open} onClick={()=>{setOpen(v=>!v);if(open)setSelected(null);else setRevision(n=>n+1)}} style={{display:'flex',alignItems:'center',gap:8,width:'100%',textAlign:'left',background:'none',border:0,color:'inherit'}}><Receipt size={18}/><strong style={{flex:1}}>{tr('title')}</strong>{unread>0&&<span aria-label={tr('unread',{count:unread})} style={{background:'#7C3AED',color:'#fff',borderRadius:999,minWidth:22,padding:'2px 6px',textAlign:'center',fontSize:12,fontWeight:700}}>{unread>99?'99+':unread}</span>}{open?<ChevronUp size={16}/>:<ChevronDown size={16}/>}</button>
    {open&&<div style={{display:'grid',gap:8,maxHeight:'38dvh',overflowY:'auto',paddingTop:10}}>
      <button type="button" onClick={()=>setRevision(n=>n+1)}>{tr('refresh')}</button>
      {error&&<p role="alert">{tr('error')}</p>}
      {!list&&!error&&<p>{tr('loading')}</p>}
      {list&&<>{!list.items.length&&<p>{tr('empty')}</p>}{list.items.map(r=><div key={r.submission_id} style={{borderBottom:'1px solid var(--shadow-border,#ddd)',paddingBottom:8}}><small>{date(r.submitted_at)}</small><p>{tr('pending')}</p><button type="button" onClick={()=>{setSelected(r.submission_id);setError(false)}}>{tr('view')}</button></div>)}{(page>1||list.hasMore)&&<div><button disabled={page===1} onClick={()=>{setSelected(null);setList(null);setPage(n=>n-1)}}>{tr('prev')}</button> {page} <button disabled={!list.hasMore} onClick={()=>{setSelected(null);setList(null);setPage(n=>n+1)}}>{tr('next')}</button></div>}</>}
      {selected&&<div style={{display:'grid',gap:8}}><button type="button" onClick={()=>setSelected(null)}>{tr('close')}</button>{!detail&&!error&&<p>{tr('loading')}</p>}{detail&&<>{role==='reader'&&<ReaderReceiptOrderPicker key={selected} submissionId={selected} token={token}/>}<p>{tr('hint')}</p><div>{tr('name')}: {f.senderName??'—'}</div><div>{tr('id')}: {f.transactionId??'—'}</div><div>{tr('amount')}: {amount}</div>{image?<><img src={image} alt={tr('title')} referrerPolicy="no-referrer" style={{maxWidth:'100%',maxHeight:420,objectFit:'contain'}}/><a href={image} target="_blank" rel="noopener noreferrer">{tr('open')}</a></>:<button type="button" onClick={()=>setRevision(n=>n+1)}>{tr('view')}</button>}</>}</div>}
    </div>}
  </section>
}
