import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowLeft, Plus, Users, Search, Gift, Trash2, Pencil } from 'lucide-react'
import { useAuthorPageFooterVisibility } from '../../components/AuthorPageFooterShell'
import { useAuthorMenuReturn } from '../../utils/authorMenuNavigation'
import { useDisplayTranslation } from '../../utils/displayLanguage'
import { getAuthToken } from '../../config/api'
import { CHARACTER_POLICY } from '../../utils/authorCharacterRules'
import { fetchAuthorCharacters, deleteAuthorCharacter, purchaseAuthorCharacterSlots } from '../../services/authorCharacter.service'
import AuthorCharacterForm from '../../components/author/characters/AuthorCharacterForm'
import OwnerCharacterImage from '../../components/author/characters/OwnerCharacterImage'
import { CharacterAccountNotice, useCharacterSessionKey } from '../../components/events/CharacterAccountGate'

const card = 'rounded-xl border border-[var(--shadow-border)] bg-[var(--shadow-bg-surface)] p-3'
const button = 'rounded-xl border border-[var(--shadow-border)] px-3 py-2 text-sm font-semibold disabled:opacity-50'
const primary = 'rounded-xl bg-[#171923] px-3 py-2 text-sm font-semibold text-white disabled:opacity-50'
const diamonds = value => `💎 ${Number(value).toLocaleString()}`
// A pending purchase survives modal close and reload in the same browser tab/session.
// The key is only a client-side namespace; server authentication and the RPC own authorization.
function pendingKey(token) {
  if (!token) return null
  let hash = 2166136261
  for (let i = 0; i < token.length; i++) hash = Math.imul(hash ^ token.charCodeAt(i), 16777619)
  return `shadow_character_purchase_v1:${(hash >>> 0).toString(36)}:${token.length}`
}
function readPending(token) {
  try {
    const key = pendingKey(token)
    const item = key && JSON.parse(sessionStorage.getItem(key) || 'null')
    return item && /^[0-9a-f-]{36}$/i.test(item.id) && Number.isSafeInteger(item.quantity) && item.quantity >= 1 && item.quantity <= 1000 && item.price === CHARACTER_POLICY.priceDiamonds
      ? { ...item, attempted: true } : null
  } catch { return null }
}
function writePending(token, item) {
  try {
    const key = pendingKey(token)
    if (key) item ? sessionStorage.setItem(key, JSON.stringify(item)) : sessionStorage.removeItem(key)
  } catch { /* in-memory retry remains available */ }
}
const definitivePurchaseErrors = new Set(['INSUFFICIENT_DIAMONDS','CHARACTER_INVALID_PURCHASE','CHARACTER_PRICE_CHANGED','CHARACTER_AUTHOR_REQUIRED','CHARACTER_SLOT_LIMIT','CHARACTER_PURCHASE_NOT_READY'])
function Progress({ count, total }) { return <div className="h-1.5 overflow-hidden rounded-full bg-[var(--shadow-bg-soft)]" role="progressbar" aria-valuenow={Math.min(count,total)} aria-valuemin={0} aria-valuemax={Math.max(total,1)}><div className="h-full rounded-full bg-[#b89a57]" style={{width:`${Math.min(100, Math.max(0,count/Math.max(1,total)*100))}%`}}/></div> }
export default function AuthorCharacterRegistrationPage() {
  useAuthorPageFooterVisibility(false)
  const sessionKey = useCharacterSessionKey()
  return sessionKey ? <AuthenticatedAuthorCharacterRegistration key={sessionKey} /> : <main className="p-4"><CharacterAccountNotice /></main>
}
function AuthenticatedAuthorCharacterRegistration() {
  const navigate = useNavigate(), returnToAuthorMenu = useAuthorMenuReturn()
  const { t } = useDisplayTranslation(), text = key => t(`authorCharacterRegistration.${key}`)
  const token = useRef(getAuthToken()).current
  const [items,setItems] = useState([]), [quota,setQuota] = useState(null), [query,setQuery] = useState(''), [search,setSearch] = useState('')
  const [page,setPage] = useState(1), [more,setMore] = useState(false), [loading,setLoading] = useState(true), [error,setError] = useState(''), [revision,setRevision] = useState(0)
  const [editor,setEditor] = useState(null), [detail,setDetail] = useState(null), [purchase,setPurchase] = useState(null), [busy,setBusy] = useState(false)
  const [pending,setPending] = useState(()=>readPending(token)), [purchaseError,setPurchaseError] = useState('')
  const mutation = useRef(null), mutationLock = useRef(false)
  const refresh = () => {setPage(1);setRevision(v=>v+1)}
  useEffect(()=>{const timer=setTimeout(()=>{setPage(1);setSearch(query.trim())},250);return()=>clearTimeout(timer)},[query])
  useEffect(()=>{
    const controller = new AbortController();setLoading(true);setError('');if(page===1){setItems([]);setMore(false);setQuota(null)}
    fetchAuthorCharacters({search,page,signal:controller.signal,token}).then(data=>{if(controller.signal.aborted)return;setQuota(data.quota);setItems(old=>page===1?data.items:[...new Map([...old,...data.items].map(item=>[item.id,item])).values()]);setMore(data.has_more===true)}).catch(err=>{if(!controller.signal.aborted)setError(err.message)}).finally(()=>{if(!controller.signal.aborted)setLoading(false)})
    return()=>controller.abort()
  },[search,page,revision,token])
  useEffect(()=>()=>mutation.current?.abort(),[token])
  useEffect(()=>{setEditor(null);setDetail(null);setPurchase(null);setPurchaseError('');setPending(readPending(token));setBusy(false)},[token])
  const runMutation = async fn => {if(mutationLock.current)return;mutationLock.current=true;setBusy(true);setError('');const controller=new AbortController();mutation.current=controller;try{await fn(controller.signal);if(!controller.signal.aborted)refresh()}catch(err){if(!controller.signal.aborted)setError(err.message||text('failed'))}finally{mutationLock.current=false;if(!controller.signal.aborted)setBusy(false)}}
  const remove = item => {if(window.confirm(text('deleteConfirm')))runMutation(async signal=>{await deleteAuthorCharacter(item.id,{signal,token});setDetail(null)})}
  if(editor) return <AuthorCharacterForm key={editor.id || 'new'} character={editor.id?editor:null} text={text} onBack={()=>setEditor(null)} onSaved={()=>{setEditor(null);refresh()}}/>
  const available = quota ? Math.max(0,quota.limit-quota.used):0
  const followers = Math.max(0,Number(quota?.followers)||0), episodes = Math.max(0,Number(quota?.max_published_episodes)||0)
  const price = CHARACTER_POLICY.priceDiamonds
  const balance = Number.isSafeInteger(quota?.diamond_balance) && quota.diamond_balance >= 0 ? quota.diamond_balance : null
  const canPurchase = quota?.purchase_enabled === true && quota?.unit_price_diamonds === price && balance !== null
  const openPurchase = () => {
    setPurchaseError('')
    setPurchase(pending || { quantity: 1, id: crypto.randomUUID(), price })
  }
  const confirmPurchase = () => {
    if (mutationLock.current || !purchase || !Number.isSafeInteger(purchase.quantity) || purchase.quantity < 1 || purchase.quantity > 1000 || (!purchase.attempted && (!canPurchase || balance < purchase.quantity * price))) return
    const intent = { ...purchase, attempted: true }
    setPurchase(intent); setPending(intent); writePending(token,intent); setPurchaseError('')
    runMutation(async signal => {
      try {
        await purchaseAuthorCharacterSlots({quantity:intent.quantity,requestId:intent.id,expectedPriceDiamonds:price,signal,token})
        writePending(token,null)
        if (!signal.aborted) { setPending(null); setPurchase(null) }
      } catch (err) {
        // A retry of an uncertain request must preserve its original ID and quantity.
        // Only a first attempt with an explicit rejection is safe to discard.
        if (!purchase.attempted && definitivePurchaseErrors.has(err.code)) {
          writePending(token,null)
          if (!signal.aborted) { setPending(null); setPurchase({...intent,attempted:false,id:crypto.randomUUID()}) }
        }
        if (!signal.aborted) setPurchaseError(err.message || text('purchaseUnconfirmed'))
        throw err
      }
    })
  }
  return <main className="mx-auto min-h-screen max-w-[800px] space-y-4 px-4 pb-8 text-[var(--shadow-text-primary)]">
    <header className="flex min-h-14 items-center gap-3"><button type="button" aria-label={text('back')} onClick={()=>detail?setDetail(null):returnToAuthorMenu(()=>navigate('/author/page'))}><ArrowLeft size={22}/></button><h1 className="text-xl font-bold">{text('title')}</h1></header>
    {error && <div role="alert" className={card}><p className="text-sm text-red-600">{error}</p><button className={button} disabled={busy} onClick={refresh}>{text('retry')}</button></div>}
    {detail ? <section className="space-y-4"><div className="flex gap-4"><OwnerCharacterImage imageRef={detail.profile_url} media={detail.profile_media} kind="profile" alt={detail.name} className="h-28 w-28 rounded-xl object-cover"/><div><h2 className="text-xl font-bold">{detail.name}</h2><p>{detail.nickname}</p><p className="text-sm opacity-70">{detail.role} · {text(detail.visibility==='public'?'public':'private')}</p></div></div><div className="grid grid-cols-2 gap-2">{(detail.gallery_urls||[]).map((url,i)=><OwnerCharacterImage key={url} imageRef={url} media={detail.gallery_media?.[i]} kind="gallery" loading="lazy" alt={detail.name} className="max-h-80 w-full rounded-xl object-contain"/>)}</div>{Object.keys(detail).filter(k=>['gender','age','birthday','height','occupation','personality','biography','relationships','private_notes'].includes(k)&&detail[k]).map(k=><div key={k}><h3 className="font-semibold">{text(k)}</h3><p className="whitespace-pre-wrap break-words text-sm">{detail[k]}</p></div>)}<div className="flex gap-2"><button className={primary} disabled={busy} onClick={()=>{setEditor(detail);setDetail(null)}}>{text('edit')}</button><button className={button} disabled={busy} onClick={()=>remove(detail)}>{text('delete')}</button></div></section> : <>
    {quota && <><section className={card}><div className="mb-2 flex items-center justify-between"><span className="flex items-center gap-2 font-semibold"><Users size={18}/>{text('used')}</span><strong>{quota.used} / {quota.limit}</strong></div><Progress count={quota.used} total={quota.limit}/><p className="mt-2 text-xs opacity-70">{text('remaining')}: {available} · {text('purchased')}: {quota.purchased_slots||0}</p></section>
    {!quota.unlocked && <section className={`${card} space-y-3`}><h2 className="flex items-center gap-2 font-bold"><Gift size={20}/>{text('reward')}</h2>{[[text('followers'),followers,CHARACTER_POLICY.followers],[text('episodes'),episodes,CHARACTER_POLICY.episodes]].map(([label,count,total])=><div key={label}><div className="mb-1 flex justify-between gap-2 text-xs"><span>{label}</span><strong>{Math.min(count,total)}/{total}</strong></div><Progress count={count} total={total}/></div>)}</section>}
    {quota.unlocked && <p className="text-sm font-semibold text-[#927333]">{text('unlocked')}</p>}
    <div className="flex flex-wrap gap-2"><button className={`${primary} flex flex-1 items-center justify-center gap-1`} disabled={!available||busy} onClick={()=>setEditor({})}><Plus size={18}/>{text('add')}</button><button className={button} disabled={busy||(!pending&&!canPurchase)} onClick={openPurchase}>{text(pending?'retryPurchase':'buy')} · {diamonds(price)}</button></div>{!available&&<p className="text-xs opacity-70">{text('noSlots')}</p>}{quota.wallet_unavailable&&<p className="text-xs opacity-70">{text('walletUnavailable')}</p>}</>}
    <label className={`${card} flex items-center gap-2`}><Search size={18}/><input className="w-full bg-transparent text-sm outline-none" value={query} placeholder={text('search')} onChange={e=>setQuery(e.target.value)}/></label>
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">{items.map(item=><article key={item.id} className="overflow-hidden rounded-xl border border-[var(--shadow-border)]"><button className="block w-full text-left" onClick={()=>setDetail(item)}><OwnerCharacterImage imageRef={item.profile_url} media={item.profile_media} kind="profile" alt={item.name} loading="lazy" className="aspect-square w-full object-cover"/><div className="p-2"><p className="truncate font-semibold">{item.name}</p><p className="truncate text-xs opacity-70">{item.role||text(item.visibility==='public'?'public':'private')}</p></div></button><div className="flex justify-end gap-3 px-3 pb-3"><button disabled={busy} aria-label={text('edit')} onClick={()=>setEditor(item)}><Pencil size={16}/></button><button disabled={busy} aria-label={text('delete')} onClick={()=>remove(item)}><Trash2 size={16}/></button></div></article>)}</div>
    {loading?<p className="py-5 text-center text-sm opacity-70">{text('loading')}</p>:!error&&!items.length?<p className="py-5 text-center text-sm opacity-70">{text('empty')}</p>:null}
    {more&&<button disabled={loading} className={`${button} w-full`} onClick={()=>setPage(p=>p+1)}>{text('loadMore')}</button>}
    </>}
    {purchase && <div className="fixed inset-0 z-[250] flex items-end justify-center bg-black/40 sm:items-center">
      <section role="dialog" aria-modal="true" aria-label={text('buy')} className="w-full max-w-md space-y-4 rounded-t-2xl bg-[var(--shadow-bg-surface)] p-5 sm:rounded-2xl">
        <h2 className="text-lg font-bold">{text('buy')}</h2>
        <div className={card}>
          <p className="text-sm font-semibold">{text('wallet')}</p>
          <p className="mt-1 text-sm">{text('balance')}: {balance === null ? '—' : diamonds(balance)}</p>
        </div>
        <p className="text-sm">{diamonds(price)} {text('price')}</p>
        <label className="block">{text('quantity')}
          <input className="mt-1 block w-full rounded-xl border border-[var(--shadow-border)] bg-transparent p-2" type="number" min="1" max="1000" value={purchase.quantity} disabled={busy||purchase.attempted} onChange={e=>{setPurchaseError('');setPurchase(old=>({...old,quantity:e.target.value===''?'':Math.min(1000,Math.max(1,Math.floor(Number(e.target.value)||1)))}))}}/>
        </label>
        <p className="font-semibold">{text('total')}: {diamonds(price * Number(purchase.quantity || 0))}</p>
        {!purchase.attempted && balance !== null && balance < price * Number(purchase.quantity || 0) && <p className="text-sm text-red-600">{text('insufficient')}</p>}
        {purchase.attempted && !busy && <p className="text-sm opacity-80">{text('purchaseUnconfirmed')}</p>}
        {purchaseError && <p role="alert" className="text-sm text-red-600">{purchaseError}</p>}
        <div className="flex gap-2">
          <button className={`${button} flex-1`} disabled={busy} onClick={()=>setPurchase(null)}>{text(purchase.attempted?'close':'cancel')}</button>
          <button className={`${primary} flex-1`} disabled={busy||!Number.isSafeInteger(purchase.quantity)||purchase.quantity<1||purchase.quantity>1000||(!purchase.attempted&&(!canPurchase||balance<price*purchase.quantity))} onClick={confirmPurchase}>{text(busy?'buying':purchase.attempted?'retryPurchase':'confirm')}</button>
        </div>
      </section>
    </div>}
  </main>
}
