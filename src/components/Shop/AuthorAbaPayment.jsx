import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate } from 'react-router-dom'
import { getCountryFeature, loadCountrySettings } from '../../utils/countrySettings'
import { getDisplayLanguageId } from '../../utils/displayLanguage'
import { getAbaPopupDeadline as deadline, isAbaPopupDismissed, setAbaPopupDismissed, isAbaPopupExpired } from './authorAbaPaymentSession'

const KEY = 'shadow_author_current_order_payment'
const SEEN = 'shadow_author_checkout_success_seen_v1'
const METHOD = new Set([
  'aba',
  'aba_payway',
  'aba_payment_link',
  'payway',
])
const PENDING = new Set(['pending', 'waiting_payment'])
const BLOCKED = new Set(['pending_review', 'payment_recheck_required', 'verification_unavailable', 'recovery_required', 'access_recovery', 'purchased', 'available'])
const COPY = {
  en: { title: 'Payment Confirmation', help: 'Return here after completing your payment. Do not pay twice.', waiting: 'Waiting for Payment', checking: 'Checking Payment', expired: 'Payment window ended. Check your previous payment before paying again.', product: 'Book Title', pdf: 'PDF Book', book: 'Physical Book', time: 'Time Left', amount: 'Amount', delivery: 'Delivery Fee', method: 'Payment Method', resume: 'Continue Payment', check: 'Check Status', close: 'Close', confirm: 'Continue to ABA only if you have not already paid for this order. Continue?', unavailable: 'Unable to verify this order. Please check its status before paying.', blocked: 'ABA could not be opened. Use Continue Payment if you have not paid.', status: 'Payment Status', author: 'Author', order: 'Order ID' },
  km: { title: 'ផ្ទៀងផ្ទាត់ការបង់ប្រាក់', help: 'សូមត្រឡប់មកទីនេះក្រោយបង់ប្រាក់រួច។ កុំបង់ប្រាក់ពីរដង។', waiting: 'កំពុងរង់ចាំការបង់ប្រាក់', checking: 'កំពុងផ្ទៀងផ្ទាត់', expired: 'ផុតពេលបង់ប្រាក់។ សូមផ្ទៀងផ្ទាត់ការបង់ប្រាក់ចាស់សិន។', product: 'ចំណងជើងសៀវភៅ', pdf: 'សៀវភៅ PDF', book: 'សៀវភៅក្រដាស', time: 'ពេលវេលានៅសល់', amount: 'ចំនួនទឹកប្រាក់', delivery: 'ថ្លៃដឹកជញ្ជូន', method: 'វិធីបង់ប្រាក់', resume: 'បន្តបង់ប្រាក់', check: 'ពិនិត្យស្ថានភាព', close: 'បិទ', confirm: 'សូមបន្តតែបើអ្នកមិនទាន់បានបង់ប្រាក់សម្រាប់ Order នេះ។ បន្តទៅ ABA?', unavailable: 'មិនអាចផ្ទៀងផ្ទាត់ Order នេះ។ សូមពិនិត្យស្ថានភាពមុនបង់ប្រាក់។', blocked: 'មិនអាចបើក ABA បាន។ ចុចបន្តបង់ប្រាក់ បើមិនទាន់បានបង់។', status: 'ស្ថានភាពការបង់ប្រាក់', author: 'អ្នកនិពន្ធ', order: 'លេខ Order' },
  zh: { title: '付款确认', help: '完成付款后返回此处，请勿重复付款。', waiting: '等待付款', checking: '正在核实付款', expired: '付款时间已结束，请先核实原订单。', product: '书名', pdf: 'PDF 电子书', book: '纸质书', time: '剩余时间', amount: '金额', delivery: '配送费', method: '付款方式', resume: '继续付款', check: '检查状态', close: '关闭', confirm: '仅在此订单尚未付款时继续。前往 ABA？', unavailable: '无法核实订单，请先检查付款状态。', blocked: '无法打开 ABA，请在尚未付款时选择继续付款。', status: '付款状态', author: '作者', order: '订单号' },
  ko: { title: '결제 확인', help: '결제 후 여기로 돌아오세요. 중복 결제하지 마세요.', waiting: '결제 대기 중', checking: '결제 확인 중', expired: '결제 시간이 종료되었습니다. 기존 결제를 먼저 확인하세요.', product: '책 제목', pdf: 'PDF 도서', book: '종이책', time: '남은 시간', amount: '금액', delivery: '배송비', method: '결제 방법', resume: '결제 계속하기', check: '상태 확인', close: '닫기', confirm: '아직 결제하지 않은 경우에만 계속하세요. ABA로 이동할까요?', unavailable: '주문을 확인할 수 없습니다. 결제 상태를 먼저 확인하세요.', blocked: 'ABA를 열 수 없습니다. 미결제 상태에서 계속하기를 선택하세요.', status: '결제 상태', author: '작가', order: '주문 번호' },
  ja: { title: '支払い確認', help: '支払い完了後にここへ戻ってください。二重払いしないでください。', waiting: 'お支払い待ち', checking: 'お支払い確認中', expired: '支払い期限が終了しました。以前の支払いをご確認ください。', product: '書籍名', pdf: 'PDF 書籍', book: '紙の書籍', time: '残り時間', amount: '金額', delivery: '配送料', method: '支払い方法', resume: '支払いを続ける', check: '状況を確認', close: '閉じる', confirm: '未払いの場合のみ続けてください。ABAに進みますか？', unavailable: '注文を確認できません。支払い状況をご確認ください。', blocked: 'ABAを開けませんでした。未払いの場合は支払いを続けてください。', status: '支払い状況', author: '著者', order: '注文番号' },
}
const DISMISS_COPY = {
  en: { cancel: 'Cancel Payment', cancelTitle: 'Cancel this payment session?', cancelHelp: 'Only cancel if you have not paid. This closes the payment window; any payment already sent will still need verification.', keep: 'Keep Payment', cancelled: 'Payment window closed.', timedOut: 'Payment session expired.' },
  km: { cancel: 'បោះបង់ការទូទាត់', cancelTitle: 'បោះបង់ការទូទាត់នេះ?', cancelHelp: 'សូមបោះបង់តែបើមិនទាន់បង់ប្រាក់។ ប្រសិនបើបានបង់រួច ប្រព័ន្ធនៅតែត្រូវផ្ទៀងផ្ទាត់ប្រាក់នោះ។', keep: 'បន្តការទូទាត់', cancelled: 'បានបិទផ្ទាំងទូទាត់។', timedOut: 'ផុតពេលទូទាត់។' },
  zh: { cancel: '取消付款', cancelTitle: '取消本次付款窗口？', cancelHelp: '仅在尚未付款时取消。窗口将关闭，已发送的付款仍需核实。', keep: '继续付款', cancelled: '付款窗口已关闭。', timedOut: '付款时间已结束。' },
  ko: { cancel: '결제 취소', cancelTitle: '이번 결제 창을 닫을까요?', cancelHelp: '아직 결제하지 않은 경우에만 취소하세요. 이미 보낸 결제는 계속 확인해야 합니다.', keep: '결제 유지', cancelled: '결제 창이 닫혔습니다.', timedOut: '결제 시간이 종료되었습니다.' },
  ja: { cancel: '支払いをキャンセル', cancelTitle: '今回の支払い画面を閉じますか？', cancelHelp: '未払いの場合のみキャンセルしてください。送金済みの支払いは引き続き確認が必要です。', keep: '支払いを続ける', cancelled: '支払い画面を閉じました。', timedOut: '支払い期限が終了しました。' },
}
const labels = () => {
  const language = getDisplayLanguageId()
  return { ...(COPY[language] || COPY.en), ...(DISMISS_COPY[language] || DISMISS_COPY.en) }
}
const idOf = o => String(o?.order_id || '')
const typeOf = i => String(i?.product_type || i?.type || '').toLowerCase()
const isPdf = o => Array.isArray(o?.items) && o.items.length > 0 && o.items.every(i => typeOf(i) === 'pdf')
const statusOf = o => String(o?.payment_status || '').toLowerCase()
const orderStatusOf = o => String(o?.order_status || o?.status || '').toLowerCase()
const terminalUnpaid = o => !o?.paid_at && statusOf(o) !== 'paid' &&
  ['cancelled', 'canceled', 'rejected'].includes(orderStatusOf(o))
export const isAbaOrder = o => METHOD.has(String(o?.payment_method || '').toLowerCase())
function readRecord() {
  try { return JSON.parse(localStorage.getItem(KEY) || 'null') } catch { return null }
}
function unseen(o) {
  return idOf(o) && localStorage.getItem(SEEN) !== idOf(o)
}
function canPay(o, now = Date.now()) {
  const end = deadline(o)
  const orderStatus = orderStatusOf(o)

  return (
    isAbaOrder(o) &&
    PENDING.has(statusOf(o)) &&
    orderStatus === 'waiting_payment' &&
    (!o?.status || String(o.status).toLowerCase() === 'waiting_payment') &&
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
    const u = new URL(String(o?.checkout_url || ''))
    return u.protocol === 'https:' && u.hostname === 'link.payway.com.kh' && !u.username && !u.password ? u.href : ''
  } catch { return '' }
}
export function reserveAbaTab() {
  try { const tab = window.open('about:blank', '_blank'); if (tab) tab.opener = null; return tab } catch { return null }
}
export function closeAbaTab(tab) { try { tab?.close() } catch {} }
export function prepareAbaOrder(order, items) {
  const cart = Array.isArray(items) ? items : []
  const actualItems = Array.isArray(order.items) && order.items.length
    ? order.items
    : cart.map(i => ({ product_id: i.id || i.product_id, product_title: i.title, product_type: typeOf(i), quantity: i.quantity || 1 }))
  return {
    ...order,
    payment_method: order.payment_method || 'aba_payment_link',
    created_at: order.created_at || null,
    author_page_name: order.author_page_name || cart[0]?.author_page_name || '',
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
  const navigate = useNavigate()
  const [order, setOrder] = useState(null)
  const [open, setOpen] = useState(false)
  const [blocked, setBlocked] = useState(() => Boolean(resume?.orderId || (isAbaOrder(readRecord()?.order) && unseen(readRecord()?.order))))
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const [expiredStatusView, setExpiredStatusView] = useState('')
  const ref = useRef(null)
  const dismissed = useRef('')
  const restoringOrder = useRef('')
  const sessionGeneration = useRef(0)
  const retired = useRef(new Set())
  const paymentTab = useRef(null)
  const inFlight = useRef(false)
  const restoring = useRef(false)
  const alive = useRef(true)
  const tokenRef = useRef(getToken())
  const resumeId = String(resume?.orderId || '')
  const resumeProductId = String(resume?.productId || '')
  const copy = labels()
  const isDismissed = id => Boolean(id && (dismissed.current === id || isAbaPopupDismissed(id)))
  useEffect(() => {
    if (!notice) return undefined
    const timer = window.setTimeout(() => setNotice(''), 2500)
    return () => window.clearTimeout(timer)
  }, [notice])
  function requestCheck() {
    if (!ref.current) {
      const saved = readRecord()
      const target = resumeId || idOf(saved?.order)
      if (target && !retired.current.has(target)) {
        void restoreOrder(target, resumeProductId, resume?.paymentMethod || saved?.order?.payment_method || '')
        return
      }
    }
    window.dispatchEvent(new Event('shadow-author-payment-check'))
  }

  function finish(id) {
    const target = String(id || '')
    if (idOf(ref.current) && idOf(ref.current) !== target) return
    if (target) retired.current.add(target)
    sessionGeneration.current += 1
    setExpiredStatusView('')
    setNotice('')
    ref.current = null
    paymentTab.current = null
    setOrder(null)
    setOpen(false)
    setBlocked(false)
    setMessage('')
  }

  function sync(server, saved, recoveryState) {
    if (!alive.current || !getToken() || getToken() !== tokenRef.current) return
    const id = idOf(server)
    if (!id || retired.current.has(id) || (resumeId && id !== resumeId) || !unseen(server)) return
    const current = readRecord()
    // Ignore late polling results for a replaced or removed order.
    if (idOf(current?.order) !== id) return
    const prior = idOf(ref.current) === id ? ref.current : idOf(saved?.order) === id ? saved.order : current.order
    const next = {
      ...prior,
      ...server,
      payment_method: server.payment_method || prior.payment_method,
      items: Array.isArray(server.items) && server.items.length ? server.items : prior.items,
      ...(recoveryState ? { recovery_state: recoveryState } : {}),
    }
    if (!isAbaOrder(next)) return
    if (resumeProductId && !next.items?.some(i => String(i.product_id || i.id) === resumeProductId)) return

    // Expiry alone is not proof of nonpayment with a shared ABA link.
    // Only a confirmed terminal cancellation or explicit available result releases it.
    if (terminalUnpaid(next) || (isPdf(next) && recoveryState === 'available' && statusOf(next) !== 'paid' && !next.paid_at)) {
      localStorage.removeItem(KEY)
      finish(id)
      // Checkout's resume route blocks new orders by design; leave it after release.
      if (resumeId === id) navigate('/store', { replace: true })
      return
    }

    ref.current = next
    setOrder(next)
    setBlocked(true)
    if (!isDismissed(id)) setOpen(true)
    localStorage.setItem(KEY, JSON.stringify({ ...current, order: next }))
  }

  async function restoreOrder(id, productId = '', method = '') {
    const token = getToken()
    if (!id || !token) { if (!isDismissed(String(id || ''))) setOpen(true); setMessage(copy.unavailable); return }
    if (restoring.current || retired.current.has(String(id))) return
    restoring.current = true
    restoringOrder.current = String(id)
    tokenRef.current = token; setBlocked(true); setMessage('')
    if (!isDismissed(String(id))) setOpen(true)
    try {
      const response = await fetch(`${apiUrl}/api/author-store/orders/status/${encodeURIComponent(id)}`, { headers: { Authorization: `Bearer ${token}` }, cache: 'no-store' })
      const data = await response.json().catch(() => ({}))
      if (!alive.current || getToken() !== token) return
      if (!response.ok || data.ok === false || idOf(data.order) !== String(id)) throw new Error(copy.unavailable)
      const prior = readRecord()
      const previous = idOf(prior?.order) === String(id) ? prior.order : {}
      const next = { ...previous, ...data.order, payment_method: data.order.payment_method || previous.payment_method || method }
      if (!isAbaOrder(next) || !Array.isArray(next.items) || !next.items.length || (productId && !next.items.some(i => String(i.product_id || i.id) === String(productId)))) throw new Error(copy.unavailable)
      if (!unseen(next)) { finish(id); if (resumeId === String(id)) navigate('/store', { replace: true }); return }
      // Restore from the authenticated backend, not from unverified route state.
      localStorage.setItem(KEY, JSON.stringify({ ...(idOf(prior?.order) === String(id) ? prior : {}), order: next, created_at: next.created_at || (idOf(prior?.order) === String(id) ? prior.created_at : null) || new Date().toISOString(), return_path: (idOf(prior?.order) === String(id) ? prior.return_path : null) || '/store', checkout_items: next.items.map(i => ({ id: i.product_id || i.id, quantity: i.quantity || 1 })) }))
      sync(next, readRecord())
      if (!retired.current.has(String(id)) && !isDismissed(String(id))) requestCheck()
    } catch (error) { if (alive.current) setMessage(error.message || copy.unavailable) }
    finally { restoring.current = false; restoringOrder.current = '' }
  }
  useEffect(() => {
    alive.current = true
    const saved = readRecord()
    if (resumeId) {
      if (!isDismissed(resumeId)) void restoreOrder(resumeId, resumeProductId, resume?.paymentMethod || '')
    } else if (saved?.order && unseen(saved.order) && !isDismissed(idOf(saved.order)) && (isAbaOrder(saved.order) || !saved.order.payment_method)) {
      // Restore only from authenticated backend status, including legacy orders.
      void restoreOrder(idOf(saved.order))
    }
    return () => { alive.current = false }
  }, [resumeId, resumeProductId])

  function showCreated(next, tab) {
    tokenRef.current = getToken(); dismissed.current = ''; ref.current = next
    sessionGeneration.current += 1
    setAbaPopupDismissed(idOf(next), false)
    setExpiredStatusView('')
    setNotice('')
    retired.current.delete(idOf(next))
    setOrder(next); setOpen(true); setBlocked(true); setMessage('')
    const url = safeLink(next)
    if (!tab || !url || !canPay(next)) { setMessage(copy.blocked); return false }
    try { tab.location.replace(url); paymentTab.current = tab; return true } catch { setMessage(copy.blocked); return false }
  }
  function show() {
    const saved = readRecord()?.order
    const target = idOf(ref.current) || resumeId || idOf(saved)
    // A deliberate status request can reopen an expired order, without enabling payment.
    const known = idOf(ref.current) === target ? ref.current : idOf(saved) === target ? saved : null
    setExpiredStatusView(isAbaPopupExpired(known) ? target : '')
    dismissed.current = ''
    setAbaPopupDismissed(target, false)
    setNotice('')
    setOpen(true); setMessage(''); requestCheck()
  }
  function close(reason = 'close') {
    const target = idOf(ref.current) || restoringOrder.current || resumeId || idOf(readRecord()?.order)
    dismissed.current = target
    setAbaPopupDismissed(target, true)
    sessionGeneration.current += 1
    setOpen(false)
    setExpiredStatusView('')
    setMessage('')
    if (reason === 'expired') setNotice(copy.timedOut)
    if (reason === 'cancel') {
      // The shared ABA link and backend order are not cancelled here.
      // Keep the order recoverable if the customer already sent money.
      closeAbaTab(paymentTab.current)
      paymentTab.current = null
      setNotice(copy.cancelled)
    }
  }
  function cancel() { close('cancel') }
  function expire(expectedId) {
    const target = idOf(ref.current) || restoringOrder.current || resumeId || idOf(readRecord()?.order)
    if (target === expectedId && !isDismissed(target)) close('expired')
  }
  async function continuePayment() {
    const previous = ref.current
    if (inFlight.current || !canPay(previous) || !window.confirm(copy.confirm)) return
    const token = getToken(); const id = idOf(previous)
    if (!token || token !== tokenRef.current) return
    const generation = sessionGeneration.current
    const stillOpen = () => alive.current && sessionGeneration.current === generation &&
      !isDismissed(id) && idOf(ref.current) === id
    inFlight.current = true; setBusy(true); setMessage('')
    const existingTab = paymentTab.current
    const tab = existingTab && !existingTab.closed ? existingTab : reserveAbaTab()
    let opened = false
    try {
      const res = await fetch(`${apiUrl}/api/author-store/orders/status/${encodeURIComponent(id)}`, { headers: { Authorization: `Bearer ${token}` }, cache: 'no-store' })
      const data = await res.json().catch(() => ({}))
      if (!res.ok || data.ok === false || idOf(data.order) !== id || getToken() !== token || !stillOpen()) throw new Error(copy.unavailable)
      const next = { ...previous, ...data.order, payment_method: data.order.payment_method || previous.payment_method }
      if (!PENDING.has(statusOf(data.order))) throw new Error(copy.unavailable)
      // A previously paid or ambiguous order must never open the shared link.
      if (!canPay(next) || !Array.isArray(next.items) || !next.items.length) throw new Error(copy.unavailable)
      const pdf = isPdf(next)
      const rules = await loadCountrySettings({ force: true })
      if (!stillOpen()) return
      const bookAllowed = rules?.country === 'KH' || (rules?.countryPolicyEnabled === true && rules?.hasException === true && getCountryFeature(rules, 'physicalBooks', false) === true)
      if (rules?.countryVerified !== true || (pdf ? getCountryFeature(rules, 'pdfPayway', false) !== true : !bookAllowed || (rules.countryPolicyEnabled === true && getCountryFeature(rules, 'payway', false) !== true))) throw new Error(copy.unavailable)
      if (pdf) {
        const check = await fetch(`${apiUrl}/api/author-store/orders/${encodeURIComponent(id)}/recheck-pdf-payment`, { method: 'POST', headers: { Authorization: `Bearer ${token}` }, cache: 'no-store' })
        const result = await check.json().catch(() => ({}))
        if (!stillOpen()) return
        if (!check.ok || result.state !== 'checking_payment') throw new Error(copy.unavailable)
      }
      // Fetch again after country/recovery checks to reduce stale-status races.
      const finalResponse = await fetch(`${apiUrl}/api/author-store/orders/status/${encodeURIComponent(id)}`, { headers: { Authorization: `Bearer ${token}` }, cache: 'no-store' })
      const finalData = await finalResponse.json().catch(() => ({}))
      const verified = finalData.order
      if (!finalResponse.ok || finalData.ok === false || idOf(verified) !== id || !canPay(verified) || !canPay(ref.current) || idOf(ref.current) !== id || idOf(readRecord()?.order) !== id || getToken() !== token || !stillOpen()) throw new Error(copy.unavailable)
      const url = safeLink(verified)
      if (!tab || !url) throw new Error(copy.blocked)
      // Reuse an existing ABA tab instead of opening a second payment tab.
      if (tab === existingTab) tab.focus()
      else tab.location.replace(url)
      paymentTab.current = tab
      opened = true
    } catch (error) { if (stillOpen()) { setMessage(error.message || copy.unavailable); requestCheck() } }
    finally { if (!opened && tab !== existingTab) closeAbaTab(tab); inFlight.current = false; if (alive.current) setBusy(false) }
  }
  // During a slow restore, the saved deadline can still close the UI. It is
  // never used as payment proof or to enable the ABA link.
  const savedOrder = open ? readRecord()?.order : null
  const popupOrderId = idOf(order) || restoringOrder.current || resumeId || idOf(savedOrder)
  const popupDeadline = deadline(order || (idOf(savedOrder) === popupOrderId ? savedOrder : null))
  return { order, open, blocked, busy, message, notice, expiredStatusView, popupOrderId, popupDeadline, copy, sync, finish, restoreOrder, showCreated, show, close, cancel, expire, continuePayment, requestCheck }
}

export function AuthorAbaPaymentPopup({ payment, checking = false, checkMessage = '' }) {
  const [now, setNow] = useState(Date.now())
  const [confirmCancel, setConfirmCancel] = useState(false)
  const id = payment.popupOrderId
  const end = payment.popupDeadline
  // Use the real clock, not a countdown that can pause in background tabs.
  useEffect(() => {
    if (!payment.open || !id || !Number.isFinite(end) || payment.expiredStatusView === id) return undefined
    const checkExpiry = () => { if (Date.now() >= end) payment.expire(id) }
    checkExpiry()
    const timer = window.setTimeout(checkExpiry, Math.min(2147483647, Math.max(0, end - Date.now())))
    window.addEventListener('focus', checkExpiry)
    window.addEventListener('pageshow', checkExpiry)
    document.addEventListener('visibilitychange', checkExpiry)
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('focus', checkExpiry)
      window.removeEventListener('pageshow', checkExpiry)
      document.removeEventListener('visibilitychange', checkExpiry)
    }
  }, [payment.open, id, end, payment.expiredStatusView])
  useEffect(() => { setConfirmCancel(false) }, [payment.open, id])
  useEffect(() => {
    if (!payment.open) return undefined
    setNow(Date.now())
    const timer = window.setInterval(() => setNow(Date.now()), 1000)
    const before = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { window.clearInterval(timer); document.body.style.overflow = before }
  }, [payment.open])
  if (!payment.open) return payment.notice ? createPortal(
    <div role="status" className="pointer-events-none fixed inset-0 z-[1000000] flex items-center justify-center px-6">
      <div className="rounded-2xl bg-[var(--shadow-text-primary)] px-5 py-3 text-center text-sm font-bold text-[var(--shadow-bg-surface)] shadow-xl">{payment.notice}</div>
    </div>, document.body) : null
  const o = payment.order
  const c = payment.copy
  const active = canPay(o, Math.max(now, Date.now()))
  const canCancel = Boolean(o && PENDING.has(statusOf(o)) && !o.paid_at && !terminalUnpaid(o) && orderStatusOf(o) === 'waiting_payment')
  const remaining = deadline(o) - Math.max(now, Date.now())
  const amount = o?.total_usd ?? o?.total_amount ?? o?.total ?? o?.amount_usd
  const delivery = o?.delivery_fee_usd ?? o?.delivery_fee
  const disabled = checking || payment.busy
  return createPortal(
    <div className="fixed inset-0 z-[1000000] flex items-end justify-center bg-black/60 px-4 pb-4 sm:items-center sm:pb-0" role="dialog" aria-modal="true" aria-labelledby="author-aba-payment-title">
      <div className="max-h-[92vh] w-full max-w-[460px] overflow-y-auto rounded-[28px] bg-[var(--shadow-bg-surface)] p-5 text-[var(--shadow-text-primary)] shadow-2xl">
        <div className="flex items-start justify-between gap-3"><div><h2 id="author-aba-payment-title" className="text-[20px] font-black">{c.title}</h2><p className="mt-1 text-[12px] text-[var(--shadow-text-secondary)]">{c.help}</p></div><button type="button" aria-label={c.close} onClick={() => payment.close()} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--shadow-bg-soft)]"><i className="fa-solid fa-xmark" aria-hidden="true"/></button></div>
        {o ? <div className="mt-4 rounded-[22px] border border-[var(--shadow-border)] bg-[var(--shadow-bg-soft)] p-4">
          <div className="flex items-start justify-between gap-2"><div><p className="text-[11px] font-bold text-[var(--shadow-text-secondary)]">{c.amount}</p><p className="text-[27px] font-black text-[#e5484d]">{money(amount)}</p></div><span className="rounded-full bg-amber-100 px-3 py-1.5 text-right text-[11px] font-bold text-amber-900">{active ? c.waiting : c.checking}</span></div>
          <div className="mt-3 border-t border-[var(--shadow-border)] pt-3"><p className="text-[11px] font-bold text-[var(--shadow-text-secondary)]">{c.product}</p>{(o.items || []).map((item, i) => <div key={`${item.product_id || item.id || i}-${i}`} className="mt-2"><p className="text-[14px] font-black">{item.product_title || item.title || '—'}</p><p className="text-[11px] text-[var(--shadow-text-secondary)]">{typeOf(item) === 'pdf' ? c.pdf : c.book} · ×{item.quantity || 1}</p></div>)}{o.author_page_name ? <p className="mt-2 text-[12px] text-[var(--shadow-text-secondary)]">{c.author}: {o.author_page_name}</p> : null}</div>
          <div className="mt-4 grid grid-cols-2 gap-3 border-t border-[var(--shadow-border)] pt-3"><div><p className="text-[11px] text-[var(--shadow-text-secondary)]">{c.method}</p><p className="text-[15px] font-black">ABA Pay</p></div><div><p className="text-[11px] text-[var(--shadow-text-secondary)]">{c.time}</p><p className="text-[16px] font-black tabular-nums">{formatTime(remaining)}</p></div></div>
          {!isPdf(o) && delivery != null ? <p className="mt-3 text-[12px]">{c.delivery}: {money(delivery)}</p> : null}
          <p className="mt-3 break-all text-[11px] text-[var(--shadow-text-secondary)]">{c.order}: {idOf(o)}</p>
        </div> : <p className="mt-4 text-[13px] font-bold">{c.checking}</p>}
        {o && remaining <= 0 ? <p className="mt-3 rounded-xl bg-amber-50 p-3 text-[12px] text-amber-900">{c.expired}</p> : null}
        {payment.message || checkMessage ? <p role="status" className="mt-3 rounded-xl bg-[var(--shadow-bg-soft)] p-3 text-[12px]">{payment.message || checkMessage}</p> : null}
        {confirmCancel && canCancel ? <div className="mt-4 rounded-2xl border border-[var(--shadow-border)] p-4">
          <p className="text-sm font-black">{c.cancelTitle}</p>
          <p className="mt-2 text-xs text-[var(--shadow-text-secondary)]">{c.cancelHelp}</p>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <button type="button" onClick={() => setConfirmCancel(false)} className="min-h-11 rounded-full border border-[var(--shadow-border)] px-2 text-xs font-bold">{c.keep}</button>
            <button type="button" onClick={payment.cancel} className="min-h-11 rounded-full bg-[#e5484d] px-2 text-xs font-bold text-white">{c.cancel}</button>
          </div>
        </div> : <div className="mt-4 flex flex-col gap-2">{active ? <button type="button" disabled={disabled} onClick={payment.continuePayment} className="h-12 rounded-full bg-[var(--shadow-text-primary)] text-[13px] font-bold text-[var(--shadow-bg-surface)] disabled:opacity-50">{payment.busy ? c.checking : c.resume} <i className="fa-solid fa-arrow-up-right-from-square" aria-hidden="true"/></button> : null}<button type="button" disabled={disabled} onClick={payment.requestCheck} className="h-12 rounded-full border border-[var(--shadow-border)] text-[13px] font-bold disabled:opacity-50">{checking ? c.checking : c.check}</button>{canCancel ? <button type="button" onClick={() => setConfirmCancel(true)} className="h-12 rounded-full border border-[#e5484d] text-[13px] font-bold text-[#e5484d]">{c.cancel}</button> : null}<button type="button" onClick={() => payment.close()} className="h-10 rounded-full text-[12px] font-bold text-[var(--shadow-text-secondary)]">{c.close}</button></div>}
      </div>
    </div>, document.body)
}

