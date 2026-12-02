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

const card = 'rounded-xl border border-[var(--shadow-border)] bg-[var(--shadow-bg-surface)] p-3'
const button = 'rounded-xl border border-[var(--shadow-border)] px-3 py-2 text-sm font-semibold disabled:opacity-50'
const primary = 'rounded-xl bg-[#171923] px-3 py-2 text-sm font-semibold text-white disabled:opacity-50'
const money = cents => `$${(cents / 100).toFixed(2)}`
function Progress({ count, total }) { return <div className="h-1.5 overflow-hidden rounded-full bg-[var(--shadow-bg-soft)]" role="progressbar" aria-valuenow={Math.min(count,total)} aria-valuemin={0} aria-valuemax={Math.max(total,1)}><div className="h-full rounded-full bg-[#b89a57]" style={{width:`${Math.min(100, Math.max(0,count/Math.max(1,total)*100))}%`}}/></div> }
export default function AuthorCharacterRegistrationPage() {
  useAuthorPageFooterVisibility(false)
  const navigate = useNavigate(), returnToAuthorMenu = useAuthorMenuReturn()
  const { t } = useDisplayTranslation(), text = key => t(`authorCharacterRegistration.${key}`)
  const token = getAuthToken()
  const [items,setItems] = useState([]), [quota,setQuota] = useState(null), [query,setQuery] = useState(''), [search,setSearch] = useState('')
  const [page,setPage] = useState(1), [more,setMore] = useState(false), [loading,setLoading] = useState(true), [error,setError] = useState(''), [revision,setRevision] = useState(0)
  const [editor,setEditor] = useState(null), [detail,setDetail] = useState(null), [purchase,setPurchase] = useState(null), [busy,setBusy] = useState(false)
  const mutation = useRef(null), mutationLock = useRef(false)
  const refresh = () => {setPage(1);setRevision(v=>v+1)}
  useEffect(()=>{const timer=setTimeout(()=>{setPage(1);setSearch(query.trim())},250);return()=>clearTimeout(timer)},[query])
  useEffect(()=>{
    const controller = new AbortController();setLoading(true);setError('');if(page===1){setItems([]);setMore(false);setQuota(null)}
    fetchAuthorCharacters({search,page,signal:controller.signal,token}).then(data=>{if(controller.signal.aborted)return;setQuota(data.quota);setItems(old=>page===1?data.items:[...new Map([...old,...data.items].map(item=>[item.id,item])).values()]);setMore(data.has_more===true)}).catch(err=>{if(!controller.signal.aborted)setError(err.message)}).finally(()=>{if(!controller.signal.aborted)setLoading(false)})
    return()=>controller.abort()
  },[search,page,revision,token])
  useEffect(()=>()=>mutation.current?.abort(),[token])
  useEffect(()=>{setEditor(null);setDetail(null);setPurchase(null);setBusy(false)},[token])
  const runMutation = async fn => {if(mutationLock.current)return;mutationLock.current=true;setBusy(true);setError('');const controller=new AbortController();mutation.current=controller;try{await fn(controller.signal);if(!controller.signal.aborted)refresh()}catch(err){if(!controller.signal.aborted)setError(err.message||text('failed'))}finally{mutationLock.current=false;if(!controller.signal.aborted)setBusy(false)}}
  const remove = item => {if(window.confirm(text('deleteConfirm')))runMutation(async signal=>{await deleteAuthorCharacter(item.id,{signal,token});setDetail(null)})}
  if(editor) return <AuthorCharacterForm key={editor.id || 'new'} character={editor.id?editor:null} text={text} onBack={()=>setEditor(null)} onSaved={()=>{setEditor(null);refresh()}}/>
  const available = quota ? Math.max(0,quota.limit-quota.used):0
  const followers = Math.max(0,Number(quota?.followers)||0), episodes = Math.max(0,Number(quota?.max_published_episodes)||0)
  const price = Number.isSafeInteger(quota?.unit_price_cents)&&quota.unit_price_cents>0?quota.unit_price_cents:CHARACTER_POLICY.priceCents
  return <main className="mx-auto min-h-screen max-w-[800px] space-y-4 px-4 pb-8 text-[var(--shadow-text-primary)]">
    <header className="flex min-h-14 items-center gap-3"><button type="button" aria-label={text('back')} onClick={()=>detail?setDetail(null):returnToAuthorMenu(()=>navigate('/author/page'))}><ArrowLeft size={22}/></button><h1 className="text-xl font-bold">{text('title')}</h1></header>
    {error && <div role="alert" className={card}><p className="text-sm text-red-600">{error}</p><button className={button} disabled={busy} onClick={refresh}>{text('retry')}</button></div>}
    {detail ? <section className="space-y-4"><div className="flex gap-4"><img src={detail.profile_url} alt={detail.name} className="h-28 w-28 rounded-xl object-cover"/><div><h2 className="text-xl font-bold">{detail.name}</h2><p>{detail.nickname}</p><p className="text-sm opacity-70">{detail.role} · {text(detail.visibility==='public'?'public':'private')}</p></div></div><div className="grid grid-cols-2 gap-2">{(detail.gallery_urls||[]).map(url=><a key={url} href={url} target="_blank" rel="noopener noreferrer"><img src={url} loading="lazy" alt={detail.name} className="max-h-80 w-full rounded-xl object-contain"/></a>)}</div>{Object.keys(detail).filter(k=>['gender','age','birthday','height','occupation','personality','biography','relationships','private_notes'].includes(k)&&detail[k]).map(k=><div key={k}><h3 className="font-semibold">{text(k)}</h3><p className="whitespace-pre-wrap break-words text-sm">{detail[k]}</p></div>)}<div className="flex gap-2"><button className={primary} disabled={busy} onClick={()=>{setEditor(detail);setDetail(null)}}>{text('edit')}</button><button className={button} disabled={busy} onClick={()=>remove(detail)}>{text('delete')}</button></div></section> : <>
    {quota && <><section className={card}><div className="mb-2 flex items-center justify-between"><span className="flex items-center gap-2 font-semibold"><Users size={18}/>{text('used')}</span><strong>{quota.used} / {quota.limit}</strong></div><Progress count={quota.used} total={quota.limit}/><p className="mt-2 text-xs opacity-70">{text('remaining')}: {available} · {text('purchased')}: {quota.purchased_slots||0}</p></section>
    {!quota.unlocked && <section className={`${card} space-y-3`}><h2 className="flex items-center gap-2 font-bold"><Gift size={20}/>{text('reward')}</h2>{[[text('followers'),followers,CHARACTER_POLICY.followers],[text('episodes'),episodes,CHARACTER_POLICY.episodes]].map(([label,count,total])=><div key={label}><div className="mb-1 flex justify-between gap-2 text-xs"><span>{label}</span><strong>{Math.min(count,total)}/{total}</strong></div><Progress count={count} total={total}/></div>)}</section>}
    {quota.unlocked && <p className="text-sm font-semibold text-[#927333]">{text('unlocked')}</p>}
    <div className="flex flex-wrap gap-2"><button className={`${primary} flex flex-1 items-center justify-center gap-1`} disabled={!available||busy} onClick={()=>setEditor({})}><Plus size={18}/>{text('add')}</button><button className={button} disabled={busy||!quota.purchase_enabled} onClick={()=>setPurchase({quantity:1,id:crypto.randomUUID(),price})}>{text('buy')} · {money(price)}</button></div>{!available&&<p className="text-xs opacity-70">{text('noSlots')}</p>}</>}
    <label className={`${card} flex items-center gap-2`}><Search size={18}/><input className="w-full bg-transparent text-sm outline-none" value={query} placeholder={text('search')} onChange={e=>setQuery(e.target.value)}/></label>
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">{items.map(item=><article key={item.id} className="overflow-hidden rounded-xl border border-[var(--shadow-border)]"><button className="block w-full text-left" onClick={()=>setDetail(item)}><img src={item.profile_url} alt={item.name} loading="lazy" className="aspect-square w-full object-cover"/><div className="p-2"><p className="truncate font-semibold">{item.name}</p><p className="truncate text-xs opacity-70">{item.role||text(item.visibility==='public'?'public':'private')}</p></div></button><div className="flex justify-end gap-3 px-3 pb-3"><button disabled={busy} aria-label={text('edit')} onClick={()=>setEditor(item)}><Pencil size={16}/></button><button disabled={busy} aria-label={text('delete')} onClick={()=>remove(item)}><Trash2 size={16}/></button></div></article>)}</div>
    {loading?<p className="py-5 text-center text-sm opacity-70">{text('loading')}</p>:!error&&!items.length?<p className="py-5 text-center text-sm opacity-70">{text('empty')}</p>:null}
    {more&&<button disabled={loading} className={`${button} w-full`} onClick={()=>setPage(p=>p+1)}>{text('loadMore')}</button>}
    </>}
    {purchase&&<div className="fixed inset-0 z-[250] flex items-end justify-center bg-black/40 sm:items-center"><section role="dialog" aria-modal="true" aria-label={text('buy')} className="w-full max-w-md space-y-4 rounded-t-2xl bg-[var(--shadow-bg-surface)] p-5 sm:rounded-2xl"><h2 className="text-lg font-bold">{text('buy')}</h2><p className="text-sm">{money(purchase.price)} {text('price')}</p><label className="block">{text('quantity')}<input className="mt-1 block w-full rounded-xl border border-[var(--shadow-border)] bg-transparent p-2" type="number" min="1" max="1000" value={purchase.quantity} disabled={busy||purchase.attempted} onChange={e=>setPurchase(old=>({...old,quantity:e.target.value===''?'':Math.min(1000,Math.max(1,Math.floor(Number(e.target.value)||1)))}))}/></label><p className="font-semibold">{text('total')}: {money(purchase.price*Number(purchase.quantity||0))}</p>{error&&<p role="alert" className="text-sm text-red-600">{error}</p>}<div className="flex gap-2"><button className={`${button} flex-1`} disabled={busy} onClick={()=>setPurchase(null)}>{text('cancel')}</button><button className={`${primary} flex-1`} disabled={busy||!Number.isSafeInteger(purchase.quantity)||purchase.quantity<1} onClick={()=>{setPurchase(old=>({...old,attempted:true}));runMutation(async signal=>{await purchaseAuthorCharacterSlots({quantity:purchase.quantity,requestId:purchase.id,expectedPriceCents:purchase.price,signal,token});setPurchase(null)})}}>{text(busy?'buying':'confirm')}</button></div></section></div>}
  </main>
}
