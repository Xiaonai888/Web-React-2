import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { X, CheckCircle2, RefreshCw } from 'lucide-react'
import { currentPayoutToken, fetchStoryPayoutDetail, payoutDateText, payoutMoney, payoutMonthText } from './authorStoryPayoutApiV2'

export default function AuthorStoryPayoutDetailV2({ id, token, onClose, label, locale }) {
  const dialog = useRef(null)
  const [revision, setRevision] = useState(0)
  const [state, setState] = useState({ loading: true })
  const [imageFailed, setImageFailed] = useState(false)
  useEffect(() => {
    const node = dialog.current
    if (node && !node.open) node.showModal()
    return () => { if (node?.open) node.close() }
  }, [])
  useEffect(() => {
    const controller = new AbortController()
    let live = true
    setState({ loading:true }); setImageFailed(false)
    fetchStoryPayoutDetail({ id, token, signal:controller.signal }).then(data => {
      if (live && currentPayoutToken() === token) setState({ data })
    }).catch(e => { if (live && e.name !== 'AbortError') setState({ error:e.code === 'AUTH_REQUIRED' ? 'auth' : 'error' }) })
    return () => { live=false; controller.abort() }
  }, [id, token, revision])
  const data = currentPayoutToken() === token ? state.data : null
  const p = data?.payout
  return createPortal(<dialog ref={dialog} className="aspv2-dialog" aria-labelledby="aspv2-detail-title" onCancel={e=>{e.preventDefault();onClose()}} onClick={e=>{if(e.target===dialog.current)onClose()}}>
    <div className="aspv2-dialog-body">
      <header className="aspv2-dialog-head"><h3 id="aspv2-detail-title">{label('details')}</h3><button type="button" className="aspv2-icon" aria-label={label('close')} onClick={onClose}><X size={20}/></button></header>
      {state.loading ? <p role="status">{label('loading')}</p> : !p ? <div role="alert"><p>{label(state.error || 'auth')}</p><button type="button" className="aspv2-button" onClick={()=>setRevision(v=>v+1)}>{label('refresh')}</button></div> : <>
        <div className="aspv2-receipt">
          <h4>{label('receipt')}</h4>
          {data.receiptUrl && !imageFailed ? <img src={data.receiptUrl} alt={label('receipt')} referrerPolicy="no-referrer" onError={()=>setImageFailed(true)}/> : <p>{label(p.has_receipt ? 'receiptError' : 'noReceipt')}</p>}
          {p.has_receipt && <button type="button" className="aspv2-button" onClick={()=>setRevision(v=>v+1)}><RefreshCw size={14}/>{label('refresh')}</button>}
        </div>
        <div className="aspv2-total"><CheckCircle2 size={22}/><strong>{payoutMoney(p.amount_usd)}</strong><span>{label('paid')}</span></div>
        <dl className="aspv2-fields">
          {[[label('month'),payoutMonthText(p.payout_month,locale)],[label('date'),`${payoutDateText(p.paid_at,locale)} (${label('cambodia')})`],[label('method'),p.bank_name||p.method_type],[label('account'),p.account_name],[label('reference'),p.transfer_reference]].map(([name,value])=><div key={name}><dt>{name}</dt><dd>{value||'—'}</dd></div>)}
        </dl>
        {typeof p.note==='string' && p.note.trim() && <section className="aspv2-note"><h4>{label('note')}</h4><p>{p.note}</p></section>}
      </>}
    </div>
  </dialog>,document.body)
}
