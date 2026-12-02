import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { getCountryFeature, loadCountrySettings } from '../../utils/countrySettings'
import { getDisplayLanguageId } from '../../utils/displayLanguage'

const KEY = 'shadow_author_current_order_payment'
const SEEN = 'shadow_author_checkout_success_seen_v1'
const WINDOW_MS = 15 * 60 * 1000
const SHARED_LINK = 'https://link.payway.com.kh/ABAPAYnw446278Y'
const METHOD = new Set([
  'aba',
  'aba_payway',
  'aba_payment_link',
  'payway',
])
const PENDING = new Set(['pending', 'waiting_payment'])
const BLOCKED = new Set(['pending_review', 'payment_recheck_required', 'verification_unavailable', 'recovery_required', 'purchased', 'available'])
const COPY = {
  en: { title: 'Payment Confirmation', help: 'Return here after completing your payment. Do not pay twice.', waiting: 'Waiting for Payment', checking: 'Checking Payment', expired: 'Payment window ended. Check your previous payment before paying again.', product: 'Book Title', pdf: 'PDF Book', book: 'Physical Book', time: 'Time Left', amount: 'Amount', delivery: 'Delivery Fee', method: 'Payment Method', resume: 'Continue Payment', check: 'Check Status', close: 'Close', confirm: 'Continue to ABA only if you have not already paid for this order. Continue?', unavailable: 'Unable to verify this order. Please check its status before paying.', blocked: 'ABA could not be opened. Use Continue Payment if you have not paid.', status: 'Payment Status', author: 'Author', order: 'Order ID' },
  km: { title: 'ផ្ទៀងផ្ទាត់ការបង់ប្រាក់', help: 'សូមត្រឡប់មកទីនេះក្រោយបង់ប្រាក់រួច។ កុំបង់ប្រាក់ពីរដង។', waiting: 'កំពុងរង់ចាំការបង់ប្រាក់', checking: 'កំពុងផ្ទៀងផ្ទាត់', expired: 'ផុតពេលបង់ប្រាក់។ សូមផ្ទៀងផ្ទាត់ការបង់ប្រាក់ចាស់សិន។', product: 'ចំណងជើងសៀវភៅ', pdf: 'សៀវភៅ PDF', book: 'សៀវភៅក្រដាស', time: 'ពេលវេលានៅសល់', amount: 'ចំនួនទឹកប្រាក់', delivery: 'ថ្លៃដឹកជញ្ជូន', method: 'វិធីបង់ប្រាក់', resume: 'បន្តបង់ប្រាក់', check: 'ពិនិត្យស្ថានភាព', close: 'បិទ', confirm: 'សូមបន្តតែបើអ្នកមិនទាន់បានបង់ប្រាក់សម្រាប់ Order នេះ។ បន្តទៅ ABA?', unavailable: 'មិនអាចផ្ទៀងផ្ទាត់ Order នេះ។ សូមពិនិត្យស្ថានភាពមុនបង់ប្រាក់។', blocked: 'មិនអាចបើក ABA បាន។ ចុចបន្តបង់ប្រាក់ បើមិនទាន់បានបង់។', status: 'ស្ថានភាពការបង់ប្រាក់', author: 'អ្នកនិពន្ធ', order: 'លេខ Order' },
  zh: { title: '付款确认', help: '完成付款后返回此处，请勿重复付款。', waiting: '等待付款', checking: '正在核实付款', expired: '付款时间已结束，请先核实原订单。', product: '书名', pdf: 'PDF 电子书', book: '纸质书', time: '剩余时间', amount: '金额', delivery: '配送费', method: '付款方式', resume: '继续付款', check: '检查状态', close: '关闭', confirm: '仅在此订单尚未付款时继续。前往 ABA？', unavailable: '无法核实订单，请先检查付款状态。', blocked: '无法打开 ABA，请在尚未付款时选择继续付款。', status: '付款状态', author: '作者', order: '订单号' },
  ko: { title: '결제 확인', help: '결제 후 여기로 돌아오세요. 중복 결제하지 마세요.', waiting: '결제 대기 중', checking: '결제 확인 중', expired: '결제 시간이 종료되었습니다. 기존 결제를 먼저 확인하세요.', product: '책 제목', pdf: 'PDF 도서', book: '종이책', time: '남은 시간', amount: '금액', delivery: '배송비', method: '결제 방법', resume: '결제 계속하기', check: '상태 확인', close: '닫기', confirm: '아직 결제하지 않은 경우에만 계속하세요. ABA로 이동할까요?', unavailable: '주문을 확인할 수 없습니다. 결제 상태를 먼저 확인하세요.', blocked: 'ABA를 열 수 없습니다. 미결제 상태에서 계속하기를 선택하세요.', status: '결제 상태', author: '작가', order: '주문 번호' },
  ja: { title: '支払い確認', help: '支払い完了後にここへ戻ってください。二重払いしないでください。', waiting: 'お支払い待ち', checking: 'お支払い確認中', expired: '支払い期限が終了しました。以前の支払いをご確認ください。', product: '書籍名', pdf: 'PDF 書籍', book: '紙の書籍', time: '残り時間', amount: '金額', delivery: '配送料', method: '支払い方法', resume: '支払いを続ける', check: '状況を確認', close: '閉じる', confirm: '未払いの場合のみ続けてください。ABAに進みますか？', unavailable: '注文を確認できません。支払い状況をご確認ください。', blocked: 'ABAを開けませんでした。未払いの場合は支払いを続けてください。', status: '支払い状況', author: '著者', order: '注文番号' },
}
const labels = () => COPY[getDisplayLanguageId()] || COPY.en
const idOf = o => String(o?.order_id || '')
const typeOf = i => String(i?.product_type || i?.type || '').toLowerCase()
const isPdf = o => Array.isArray(o?.items) && o.items.length > 0 && o.items.every(i => typeOf(i) === 'pdf')
const statusOf = o => String(o?.payment_status || '').toLowerCase()
export const isAbaOrder = o => METHOD.has(String(o?.payment_method || '').toLowerCase())
function readRecord() {
  try { return JSON.parse(localStorage.getItem(KEY) || 'null') } catch { return null }
}
function unseen(o) {
  return idOf(o) && localStorage.getItem(SEEN) !== idOf(o)
}
function deadline(o) {
  const a = Date.parse(o?.created_at || '')
  const b = Date.parse(o?.expires_at || '')
  return Math.min(Number.isFinite(a) ? a + WINDOW_MS : Infinity, Number.isFinite(b) ? b : Infinity)
}
function canPay(o, now = Date.now()) {
  const end = deadline(o)
  const orderStatus = String(
    o?.order_status || o?.status || ''
  ).toLowerCase()

  return (
    isAbaOrder(o) &&
    PENDING.has(statusOf(o)) &&
    orderStatus === 'waiting_payment' &&
    !o?.paid_at &&
    Number.isFinite(end) &&
    end > now &&
    !BLOCKED.has(
      String(o?.recovery_state || o?.state || '').toLowerCase()
    )
  )
}
function safeLink(o) {
  try {
    const u = new URL(o?.checkout_url || SHARED_LINK)
    return u.protocol === 'https:' && u.hostname === 'link.payway.com.kh' && !u.username && !u.password ? u.href : ''
  } catch { return '' }
}
export function reserveAbaTab() {
  try { const tab = window.open('about:blank', '_blank'); if (tab) tab.opener = null; return tab } catch { return null }
}
export function closeAbaTab(tab) { try { tab?.close() } catch {} }
export function prepareAbaOrder(order, items) {
  const actualItems = Array.isArray(order.items) && order.items.length ? order.items : items.map(i => ({ product_id: i.id || i.product_id, product_title: i.title, product_type: typeOf(i), quantity: i.quantity || 1 }))
  return {
  ...order,
  payment_method: order.payment_method || 'aba_payment_link',
  payment_status: order.payment_status || 'pending',
  created_at: order.created_at || new Date().toISOString(),
  items: actualItems,
}
}
function money(v) {
  if (v == null || v === '' || !Number.isFinite(Number(v))) return '—'
  return Number(v).toLocaleString('en-US', { style: 'currency', currency: 'USD' })
}
function formatTime(ms) {
  if (!Number.isFinite(ms)) return '—'
  const s = Math.max(0, Math.ceil(ms / 1000))
  return `${String(Math.floor(s / 60)).padStart(2,'0')}:${String(s % 60).padStart(2,'0')}`
}

// The checkout page retains its existing payment-status and PDF-recovery loop.
// This hook stores the ABA popup and verifies any explicit resume request.
export function useAuthorAbaPayment({ apiUrl, getToken, resume }) {
  const [order, setOrder] = useState(null)
  const [open, setOpen] = useState(false)
  const [blocked, setBlocked] = useState(() => Boolean(resume?.orderId || (isAbaOrder(readRecord()?.order) && unseen(readRecord()?.order))))
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const ref = useRef(null)
  const dismissed = useRef('')
  const inFlight = useRef(false)
  const restoring = useRef(false)
  const alive = useRef(true)
  const tokenRef = useRef(getToken())
  const resumeId = String(resume?.orderId || '')
  const resumeProductId = String(resume?.productId || '')
  const copy = labels()
  function requestCheck() {
    if (!ref.current && resumeId && idOf(readRecord()?.order) !== resumeId) {
      void restoreOrder(resumeId, resumeProductId, resume?.paymentMethod || '')
      return
    }
    window.dispatchEvent(new Event('shadow-author-payment-check'))
  }

  function finish(id) {
    if (idOf(ref.current) && idOf(ref.current) !== String(id)) return
    ref.current = null; setOrder(null); setOpen(false); setBlocked(false); setMessage('')
  }
  function sync(server, saved, recoveryState) {
    if (!alive.current || !getToken() || getToken() !== tokenRef.current) return
    const id = idOf(server)
    if (!id || (resumeId && id !== resumeId) || !unseen(server)) return
    const prior = idOf(ref.current) === id ? ref.current : idOf(saved?.order) === id ? saved.order : {}
    const next = { ...prior, ...server, payment_method: server.payment_method || prior.payment_method, items: Array.isArray(server.items) && server.items.length ? server.items : prior.items, ...(recoveryState ? { recovery_state: recoveryState } : {}) }
    if (!isAbaOrder(next)) return
    if (resumeProductId && !next.items?.some(i => String(i.product_id || i.id) === resumeProductId)) return
    if ((isPdf(next) && recoveryState === 'available' && statusOf(next) !== 'paid') || (!isPdf(next) && Array.isArray(next.items) && next.items.length && next.items.every(i => typeOf(i) === 'book') && ['expired','cancelled','canceled','rejected','failed'].includes(statusOf(next)))) {
      if (idOf(readRecord()?.order) === id) localStorage.removeItem(KEY)
      finish(id); return
    }
    ref.current = next; setOrder(next); setBlocked(true)
    if (dismissed.current !== id) setOpen(true)
    const current = readRecord()
    // Never replace an unrelated payment record on a background status update.
    if (idOf(current?.order) === id) localStorage.setItem(KEY, JSON.stringify({ ...current, order: next }))
  }

  const orderStatus = String(
  next.order_status || next.status || ''
).toLowerCase()

if (
  ['cancelled', 'canceled', 'rejected'].includes(orderStatus) &&
  statusOf(next) !== 'paid' &&
  !next.paid_at
) {
  if (idOf(readRecord()?.order) === id) {
    localStorage.removeItem(KEY)
  }

  finish(id)
  return
}
  
  async function restoreOrder(id, productId = '', method = '') {
    const token = getToken()
    if (!id || !token) { setMessage(copy.unavailable); return }
    if (restoring.current) return
    restoring.current = true
    tokenRef.current = token; setBlocked(true); setOpen(true); setMessage('')
    try {
      const response = await fetch(`${apiUrl}/api/author-store/orders/status/${encodeURIComponent(id)}`, { headers: { Authorization: `Bearer ${token}` }, cache: 'no-store' })
      const data = await response.json().catch(() => ({}))
      if (!alive.current || getToken() !== token) return
      if (!response.ok || data.ok === false || idOf(data.order) !== String(id)) throw new Error(copy.unavailable)
      const prior = readRecord()
      const previous = idOf(prior?.order) === String(id) ? prior.order : {}
      const next = { ...previous, ...data.order, payment_method: data.order.payment_method || previous.payment_method || method }
      if (!isAbaOrder(next) || !Array.isArray(next.items) || !next.items.length || (productId && !next.items.some(i => String(i.product_id || i.id) === String(productId)))) throw new Error(copy.unavailable)
      if (!unseen(next)) { finish(id); return }
      // Restore from the authenticated backend, not from unverified route state.
      localStorage.setItem(KEY, JSON.stringify({ ...(idOf(prior?.order) === String(id) ? prior : {}), order: next, created_at: next.created_at || (idOf(prior?.order) === String(id) ? prior.created_at : null) || new Date().toISOString(), return_path: '/store', checkout_items: next.items.map(i => ({ id: i.product_id || i.id, quantity: i.quantity || 1 })) }))
      dismissed.current = ''; sync(next, readRecord()); requestCheck()
    } catch (error) { if (alive.current) setMessage(error.message || copy.unavailable) }
    finally { restoring.current = false }
  }
  useEffect(() => {
    alive.current = true
    const saved = readRecord()
    if (resumeId) void restoreOrder(resumeId, resumeProductId, resume?.paymentMethod || '')
    else if (isAbaOrder(saved?.order) && unseen(saved.order)) {
      // Existing checkout polling will restore a saved ABA order after status verification.
      setOpen(true)
    } else if (saved?.order && unseen(saved.order) && !saved.order.payment_method && getToken()) {
      // Older ABA orders may not have a method in localStorage. Let the backend identify it.
      void restoreOrder(idOf(saved.order))
    }
    return () => { alive.current = false }
  }, [resumeId, resumeProductId])

  function showCreated(next, tab) {
    tokenRef.current = getToken(); dismissed.current = ''; ref.current = next
    setOrder(next); setOpen(true); setBlocked(true); setMessage('')
    const url = safeLink(next)
    if (!tab || !url || !canPay(next)) { setMessage(copy.blocked); return false }
    try { tab.location.replace(url); return true } catch { setMessage(copy.blocked); return false }
  }
  function show() { dismissed.current = ''; setOpen(true); setMessage(''); requestCheck() }
  function close() { dismissed.current = idOf(ref.current); setOpen(false) }
  async function continuePayment() {
    const previous = ref.current
    if (inFlight.current || !canPay(previous) || !window.confirm(copy.confirm)) return
    const token = getToken(); const id = idOf(previous)
    if (!token || token !== tokenRef.current) return
    inFlight.current = true; setBusy(true); setMessage('')
    const tab = reserveAbaTab(); let opened = false
    try {
      const res = await fetch(`${apiUrl}/api/author-store/orders/status/${encodeURIComponent(id)}`, { headers: { Authorization: `Bearer ${token}` }, cache: 'no-store' })
      const data = await res.json().catch(() => ({}))
      if (!res.ok || data.ok === false || idOf(data.order) !== id || getToken() !== token || !alive.current) throw new Error(copy.unavailable)
      const next = { ...previous, ...data.order, payment_method: data.order.payment_method || previous.payment_method }
      if (!PENDING.has(statusOf(data.order))) throw new Error(copy.unavailable)
      // A previously paid or ambiguous order must never open the shared link.
      if (!canPay(next) || !Array.isArray(next.items) || !next.items.length) throw new Error(copy.unavailable)
      const pdf = isPdf(next)
      const rules = await loadCountrySettings({ force: true })
      const bookAllowed = rules?.country === 'KH' || (rules?.countryPolicyEnabled === true && rules?.hasException === true && getCountryFeature(rules, 'physicalBooks', false) === true)
      if (rules?.countryVerified !== true || (pdf ? getCountryFeature(rules, 'pdfPayway', false) !== true : !bookAllowed || (rules.countryPolicyEnabled === true && getCountryFeature(rules, 'payway', false) !== true))) throw new Error(copy.unavailable)
      if (pdf) {
        const check = await fetch(`${apiUrl}/api/author-store/orders/${encodeURIComponent(id)}/recheck-pdf-payment`, { method: 'POST', headers: { Authorization: `Bearer ${token}` }, cache: 'no-store' })
        const result = await check.json().catch(() => ({}))
        if (!check.ok || result.state !== 'checking_payment') throw new Error(copy.unavailable)
      }
      if (!canPay(next) || !canPay(ref.current) || idOf(ref.current) !== id || getToken() !== token || !alive.current) throw new Error(copy.unavailable)
      const url = safeLink(next)
      if (!tab || !url) throw new Error(copy.blocked)
      tab.location.replace(url); opened = true
    } catch (error) { if (alive.current) { setMessage(error.message || copy.unavailable); requestCheck() } }
    finally { if (!opened) closeAbaTab(tab); inFlight.current = false; if (alive.current) setBusy(false) }
  }
  return { order, open, blocked, busy, message, copy, sync, finish, restoreOrder, showCreated, show, close, continuePayment, requestCheck }
}

export function AuthorAbaPaymentPopup({ payment, checking = false, checkMessage = '' }) {
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    if (!payment.open) return undefined
    setNow(Date.now())
    const timer = window.setInterval(() => setNow(Date.now()), 1000)
    const before = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { window.clearInterval(timer); document.body.style.overflow = before }
  }, [payment.open])
  if (!payment.open) return null
  const o = payment.order
  const c = payment.copy
  const active = canPay(o, now)
  const remaining = deadline(o) - now
  const amount = o?.total_usd ?? o?.total_amount ?? o?.total ?? o?.amount_usd
  const delivery = o?.delivery_fee_usd ?? o?.delivery_fee
  const disabled = checking || payment.busy
  return createPortal(
    <div className="fixed inset-0 z-[1000000] flex items-end justify-center bg-black/60 px-4 pb-4 sm:items-center sm:pb-0" role="dialog" aria-modal="true" aria-labelledby="author-aba-payment-title">
      <div className="max-h-[92vh] w-full max-w-[460px] overflow-y-auto rounded-[28px] bg-[var(--shadow-bg-surface)] p-5 text-[var(--shadow-text-primary)] shadow-2xl">
        <div className="flex items-start justify-between gap-3"><div><h2 id="author-aba-payment-title" className="text-[20px] font-black">{c.title}</h2><p className="mt-1 text-[12px] text-[var(--shadow-text-secondary)]">{c.help}</p></div><button type="button" aria-label={c.close} disabled={payment.busy} onClick={payment.close} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--shadow-bg-soft)]"><i className="fa-solid fa-xmark" aria-hidden="true"/></button></div>
        {o ? <div className="mt-4 rounded-[22px] border border-[var(--shadow-border)] bg-[var(--shadow-bg-soft)] p-4">
          <div className="flex items-start justify-between gap-2"><div><p className="text-[11px] font-bold text-[var(--shadow-text-secondary)]">{c.amount}</p><p className="text-[27px] font-black text-[#e5484d]">{money(amount)}</p></div><span className="rounded-full bg-amber-100 px-3 py-1.5 text-right text-[11px] font-bold text-amber-900">{active ? c.waiting : c.checking}</span></div>
          <div className="mt-3 border-t border-[var(--shadow-border)] pt-3"><p className="text-[11px] font-bold text-[var(--shadow-text-secondary)]">{c.product}</p>{(o.items || []).map((item, i) => <div key={`${item.product_id || item.id || i}-${i}`} className="mt-2"><p className="text-[14px] font-black">{item.product_title || item.title || '—'}</p><p className="text-[11px] text-[var(--shadow-text-secondary)]">{typeOf(item) === 'pdf' ? c.pdf : c.book} · ×{item.quantity || 1}</p></div>)}{o.author_page_name ? <p className="mt-2 text-[12px] text-[var(--shadow-text-secondary)]">{c.author}: {o.author_page_name}</p> : null}</div>
          <div className="mt-4 grid grid-cols-2 gap-3 border-t border-[var(--shadow-border)] pt-3"><div><p className="text-[11px] text-[var(--shadow-text-secondary)]">{c.method}</p><p className="text-[15px] font-black">ABA Pay</p></div><div><p className="text-[11px] text-[var(--shadow-text-secondary)]">{c.time}</p><p className="text-[16px] font-black tabular-nums">{formatTime(remaining)}</p></div></div>
          {!isPdf(o) && delivery != null ? <p className="mt-3 text-[12px]">{c.delivery}: {money(delivery)}</p> : null}
          <p className="mt-3 break-all text-[11px] text-[var(--shadow-text-secondary)]">{c.order}: {idOf(o)}</p>
        </div> : <p className="mt-4 text-[13px] font-bold">{c.checking}</p>}
        {o && remaining <= 0 ? <p className="mt-3 rounded-xl bg-amber-50 p-3 text-[12px] text-amber-900">{c.expired}</p> : null}
        {payment.message || checkMessage ? <p role="status" className="mt-3 rounded-xl bg-[var(--shadow-bg-soft)] p-3 text-[12px]">{payment.message || checkMessage}</p> : null}
        <div className="mt-4 flex flex-col gap-2">{active ? <button type="button" disabled={disabled} onClick={payment.continuePayment} className="h-12 rounded-full bg-[var(--shadow-text-primary)] text-[13px] font-bold text-[var(--shadow-bg-surface)] disabled:opacity-50">{payment.busy ? c.checking : c.resume} <i className="fa-solid fa-arrow-up-right-from-square" aria-hidden="true"/></button> : null}<button type="button" disabled={disabled} onClick={payment.requestCheck} className="h-12 rounded-full border border-[var(--shadow-border)] text-[13px] font-bold disabled:opacity-50">{checking ? c.checking : c.check}</button><button type="button" disabled={payment.busy} onClick={payment.close} className="h-10 rounded-full text-[12px] font-bold text-[var(--shadow-text-secondary)]">{c.close}</button></div>
      </div>
    </div>, document.body)
}
