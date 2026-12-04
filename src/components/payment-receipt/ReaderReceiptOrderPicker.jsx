import { useEffect, useRef, useState } from 'react'
import { API_BASE_URL, getAuthToken } from '../../config/api'
import { registerTranslationNamespace } from '../../i18n/registerTranslations'
import { useDisplayTranslation } from '../../utils/displayLanguage'

registerTranslationNamespace('receiptOrderPicker', {
  km: { title:'ភ្ជាប់ការកក់', load:'កំពុងផ្ទុក…', empty:'មិនទាន់មានការកក់ក្នុងកម្មវិធីនេះ។ អ្នកនៅតែអាចផ្ញើវិក្កយបត្របាន។', error:'មិនអាចភ្ជាប់ ឬផ្ទុកការកក់បាន', retry:'ព្យាយាមម្តងទៀត', choose:'ជ្រើសការកក់', bind:'បញ្ជាក់ការភ្ជាប់', caution:'ការភ្ជាប់នេះមិនអាចប្តូរបាន និងមិនមែនជាការបញ្ជាក់ការបង់ប្រាក់ទេ។', bound:'បានភ្ជាប់សម្រាប់ត្រួតពិនិត្យ', prev:'មុន', next:'បន្ទាប់', paid:'បានបង់', pending:'រង់ចាំ', cancelled:'បានបោះបង់', other:'ស្ថានភាពផ្សេង', refunded:'បានសងប្រាក់' },
  en: { title:'Link pre-order', load:'Loading…', empty:'No orders in this campaign yet. You can still submit a receipt.', error:'Could not load or link orders', retry:'Retry', choose:'Choose an order', bind:'Confirm link', caution:'This link cannot be changed and does not confirm payment.', bound:'Linked for review', prev:'Previous', next:'Next', paid:'Paid', pending:'Pending', cancelled:'Cancelled', other:'Other status', refunded:'Refunded' },
  zh: { title:'关联预订单', load:'加载中…', empty:'此活动暂无订单。仍可提交付款凭证。', error:'无法加载或关联订单', retry:'重试', choose:'选择订单', bind:'确认关联', caution:'关联后不可更改，也不代表付款已确认。', bound:'已关联，待审核', prev:'上一页', next:'下一页', paid:'已付款', pending:'待处理', cancelled:'已取消', other:'其他状态', refunded:'已退款' },
  ja: { title:'予約注文を関連付ける', load:'読み込み中…', empty:'この企画にはまだ注文がありません。領収書は送信できます。', error:'注文の取得または関連付けに失敗しました', retry:'再試行', choose:'注文を選択', bind:'関連付けを確定', caution:'関連付けは変更できません。支払いの確定ではありません。', bound:'確認用に関連付け済み', prev:'前へ', next:'次へ', paid:'支払い済み', pending:'保留中', cancelled:'キャンセル済み', other:'その他', refunded:'返金済み' },
  ko: { title:'예약 주문 연결', load:'불러오는 중…', empty:'이 행사에 주문이 없습니다. 영수증은 계속 제출할 수 있습니다.', error:'주문을 불러오거나 연결하지 못했습니다', retry:'다시 시도', choose:'주문 선택', bind:'연결 확인', caution:'연결은 변경할 수 없으며 결제 확인을 의미하지 않습니다.', bound:'검토용으로 연결됨', prev:'이전', next:'다음', paid:'결제 완료', pending:'대기 중', cancelled:'취소됨', other:'기타 상태', refunded:'환불됨' },
})
const UUID=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i
const validId=v=>typeof v==='string'&&UUID.test(v)
const statuses=new Set(['paid','pending','cancelled','refunded'])

export default function ReaderReceiptOrderPicker({submissionId,token}) {
  if(!validId(submissionId)||!token)return null
  return <Picker key={submissionId} submissionId={submissionId} token={token}/>
}
function Picker({submissionId,token}) {
  const {t}=useDisplayTranslation()
  const tr=k=>t(`receiptOrderPicker.${k}`)
  const [page,setPage]=useState(1),[data,setData]=useState(null),[selected,setSelected]=useState(''),[error,setError]=useState(false),[busy,setBusy]=useState(false),[revision,setRevision]=useState(0),[opened,setOpened]=useState(false)
  const active=useRef(null), writing=useRef(false)
  const root=`${API_BASE_URL}/api/payment-receipt-order-binding/${submissionId}/orders`
  async function request(path,signal,method='GET'){
    if(getAuthToken()!==token)throw new Error('Account changed')
    const response=await fetch(root+path,{method,signal,headers:{Accept:'application/json',Authorization:`Bearer ${token}`},cache:'no-store',redirect:'error'})
    const body=await response.json().catch(()=>null)
    if(getAuthToken()!==token||!response.ok||body?.ok!==true||body.submissionId!==submissionId||body.paymentApproved!==false)throw new Error('Unavailable')
    return body
  }
  useEffect(()=>{setOpened(false);setData(null);setSelected('');setPage(1);setError(false);setBusy(false)},[token])
  useEffect(()=>{
    if(!opened)return
    const c=new AbortController();active.current=c
    setData(null);setError(false);setSelected('')
    request(`?page=${page}`,c.signal).then(v=>{
      if(v.page!==page||!Array.isArray(v.items)||v.items.length>10||typeof v.hasMore!=='boolean'||(v.boundOrderId!==null&&(!validId(v.boundOrderId)||v.items.length||v.hasMore))||v.items.some(o=>!validId(o?.orderId)||!Number.isSafeInteger(o.amountMinor)||o.amountMinor<=0||!Number.isFinite(Date.parse(o.createdAt))))throw new Error('Invalid response')
      if(!c.signal.aborted)setData(v)
    }).catch(()=>{if(!c.signal.aborted)setError(true)})
    return()=>{c.abort();active.current=null;writing.current=false}
  },[opened,root,token,page,revision])
  async function bind(){
    const c=active.current
    if(!c||c.signal.aborted||writing.current||!data?.items.some(o=>o.orderId===selected)||!validId(selected))return
    writing.current=true;setBusy(true);setError(false)
    try{
      const v=await request(`/${selected}`,c.signal,'POST')
      if(v.orderId!==selected||v.status!=='bound_for_review')throw new Error('Invalid response')
      if(!c.signal.aborted)setData({boundOrderId:selected,items:[],hasMore:false})
    }catch{if(!c.signal.aborted){setData(null);setError(true)}}
    finally{if(!c.signal.aborted){writing.current=false;setBusy(false)}}
  }
  const orderLabel=id=>id.toUpperCase()
  return <div className="grid gap-2 rounded-xl border p-3" style={{borderColor:'var(--shadow-border,#ddd)'}}>
    <button type="button" aria-expanded={opened} disabled={busy} className="text-left font-semibold" onClick={()=>setOpened(v=>!v)}>{tr('title')}</button>
    {opened&&<>
      {error?<p role="alert">{tr('error')} <button type="button" className="underline" onClick={()=>setRevision(n=>n+1)}>{tr('retry')}</button></p>:!data?<p role="status">{tr('load')}</p>:data.boundOrderId?<p role="status">{tr('bound')}: {orderLabel(data.boundOrderId)}</p>:<>
        {!data.items.length?<p>{tr('empty')}</p>:<fieldset disabled={busy} className="grid gap-2">
          <legend>{tr('choose')}</legend>
          {data.items.map(o=><label key={o.orderId} className="flex items-start gap-2 rounded-lg border p-2" style={{borderColor:'var(--shadow-border,#ddd)'}}><input type="radio" name={`receipt-order-${submissionId}`} checked={selected===o.orderId} onChange={()=>setSelected(o.orderId)}/><span className="min-w-0 break-all"><strong>USD {(o.amountMinor/100).toFixed(2)}</strong> · {tr(statuses.has(o.paymentStatus)?o.paymentStatus:'other')}<br/><small>{new Date(o.createdAt).toLocaleString(undefined,{timeZone:'Asia/Phnom_Penh'})}</small><br/><small>{orderLabel(o.orderId)}</small></span></label>)}
          <p className="text-xs">{tr('caution')}</p>
          <button type="button" disabled={!selected||busy} className="rounded-lg border p-2 font-semibold disabled:opacity-50" onClick={()=>void bind()}>{busy?tr('load'):tr('bind')}</button>
        </fieldset>}
        {(page>1||data.hasMore)&&<div className="flex justify-between"><button type="button" disabled={busy||page===1} onClick={()=>setPage(n=>n-1)}>{tr('prev')}</button><span>{page}</span><button type="button" disabled={busy||!data.hasMore||page>=1000} onClick={()=>setPage(n=>n+1)}>{tr('next')}</button></div>}
      </>}
    </>}
  </div>
}
