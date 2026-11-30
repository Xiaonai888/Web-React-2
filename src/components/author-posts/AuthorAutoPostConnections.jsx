import { useEffect, useRef, useState } from 'react'
import AuthorAutoPostConnectionMethodSheet from './AuthorAutoPostConnectionMethodSheet.jsx'
import AuthorAutoPostManagedTelegramSheet from './AuthorAutoPostManagedTelegramSheet.jsx'
import { connectionPolicy } from './authorAutoPostConnectionPolicy.js'
import { Lock, ChevronDown, ChevronUp, Crown, Star } from 'lucide-react'
const platforms=[['facebook','Facebook','fa-brands fa-facebook'],['telegram','Telegram','fa-brands fa-telegram'],['instagram','Instagram','fa-brands fa-instagram'],['tiktok','TikTok','fa-brands fa-tiktok'],['threads','Threads','fa-solid fa-at']]
const box='rounded-2xl border border-[var(--shadow-border)] bg-[var(--shadow-bg-card,var(--shadow-bg-soft))] p-4'
const button='rounded-lg border border-[var(--shadow-border)] px-3 py-2 text-xs font-medium disabled:opacity-50'
export default function AuthorAutoPostConnections({membership,selection,onConnect,onSelect,onCancelSelection,onAction,onPrimary,onPremium,onTelegramConnected,busy=false,supportedPlatforms=['facebook'],initialPlatform='facebook'}){
 const [open,setOpen]=useState(selection?.platform||initialPlatform)
 const [methodPlatform,setMethodPlatform]=useState(null)
 const methodLock=useRef(false)
 const selectionForm=useRef(null)
 const [chosen,setChosen]=useState([])
 const [error,setError]=useState('')
 const [confirm,setConfirm]=useState(null)
 const [telegramOpen,setTelegramOpen]=useState(false)
 const limit=selection?.platform==='instagram'?1:membership.facebook_limit
 useEffect(()=>{if(selection?.selectionId)selectionForm.current?.scrollIntoView({block:'nearest'})},[selection?.selectionId])
 async function chooseMethod(method){
  const platform=methodPlatform
  if(!platform||methodLock.current||busy||!membership.allowed_platforms.includes(platform)||!supportedPlatforms.includes(platform)||!connectionPolicy(platform).methods.includes(method))return
  methodLock.current=true
  setError('')
  try{
   await onConnect(platform)
   setMethodPlatform(null)
  }catch(e){setMethodPlatform(null);setError(e.message||'Connection action failed.')}
  finally{methodLock.current=false}
 }
 const connections=membership.connections||[]
 const premium=membership.plan==='premium'
 const selectedIds=selection?.pages?.filter(p=>chosen.includes(p.externalId)).map(p=>p.externalId)||[]
 async function run(fn){setError('');try{await fn()}catch(e){setError(e.message||'Connection action failed.')}}
 return <div className="space-y-3">
  {error&&<p role="alert" className="break-words text-sm text-red-500">{error}</p>}
  {methodPlatform&&<AuthorAutoPostConnectionMethodSheet platform={methodPlatform} busy={busy} onClose={()=>{if(!methodLock.current)setMethodPlatform(null)}} onChoose={chooseMethod}/>}
  <section className={box}><div className="flex items-center justify-between"><h2 className="font-semibold">{premium?'Premium':'Free'} Connections</h2><Crown size={18}/></div><p className="mt-2 text-xs">One Facebook account · {premium?`Up to ${membership.facebook_limit} Facebook Pages`:'1 Facebook Page'}</p></section>
  {platforms.map(([id,label,icon])=>{const rows=connections.filter(c=>c.platform===id);const locked=!membership.allowed_platforms.includes(id);const available=supportedPlatforms.includes(id);return <section key={id} className={box}><button type="button" className="flex w-full items-center gap-3 text-left" onClick={()=>setOpen(open===id?null:id)} aria-expanded={open===id}><i aria-hidden="true" className={`${icon} text-2xl`}/><span className="min-w-0 flex-1"><strong className="block">{label}</strong><span className="text-xs opacity-70">{id==='facebook'?`${rows.filter(c=>c.entitled).length}/${membership.facebook_limit} Pages`:locked?'Premium required':rows[0]?.display_name||'Not connected'}</span></span>{locked?<Lock size={16}/>:open===id?<ChevronUp size={18}/>:<ChevronDown size={18}/>}</button>
   {open===id&&<div className="mt-3 space-y-3">{locked&&<button className={button} type="button" onClick={onPremium}>Get Premium</button>}{rows.map(c=><div key={c.id} className="space-y-2 rounded-xl border border-[var(--shadow-border)] p-3"><div className="flex items-start justify-between gap-2"><span className="min-w-0 break-words font-medium">{c.display_name}</span>{c.primary&&<Star size={16} className="shrink-0 text-amber-500"/>}</div><p className="text-xs opacity-70">{!c.entitled?'Paused — Premium required':!c.platform_enabled?'Platform disabled':c.status==='reauth_required'||(c.expires_at&&Date.parse(c.expires_at)<=Date.parse(membership.server_time))?'Reconnect required':c.paused?'Paused':c.status==='connected'?'Connected':'Disabled'}</p><div className="flex flex-wrap gap-2">{id==='facebook'&&!c.primary&&<button className={button} type="button" disabled={busy} onClick={()=>run(()=>onPrimary(c.id))}>Set primary</button>}{c.entitled&&!locked&&<button className={button} type="button" disabled={busy} onClick={()=>run(()=>onAction(c.id,c.paused?'resume':'pause'))}>{c.paused?'Resume':'Pause'}</button>}<button className={`${button} text-red-500`} type="button" disabled={busy} onClick={()=>setConfirm(c)}>Disconnect</button></div></div>)}
   {!locked&&<button type="button" className={button} disabled={busy||!available||!!selection||telegramOpen} onClick={()=>{setError('');setChosen([]);if(id==='telegram'){setTelegramOpen(true)}else{setMethodPlatform(id)}}}>{!available?'Platform unavailable':id==='facebook'?(rows.length?'Choose Pages / Reconnect':'Connect Facebook'):rows.length?'Reconnect':'Connect'}</button>}</div>}
  </section>})}
  {telegramOpen&&<AuthorAutoPostManagedTelegramSheet busy={busy} onClose={()=>setTelegramOpen(false)} onConnected={onTelegramConnected}/>}
  {selection&&<section ref={selectionForm} className={`${box} space-y-3`}><h2 className="font-semibold">{selection.platform==='instagram'?'Choose Instagram Account':'Choose Facebook Pages'}</h2><p className="text-xs">Select up to {limit} · {selectedIds.length} selected. Saving replaces your selection for this platform.</p><div className="max-h-[45dvh] space-y-2 overflow-y-auto">{selection.pages.map(p=><label key={p.externalId} className="flex items-center gap-2 rounded-lg border border-[var(--shadow-border)] p-3 text-sm"><input type="checkbox" checked={selectedIds.includes(p.externalId)} disabled={busy||(!selectedIds.includes(p.externalId)&&selectedIds.length>=limit)} onChange={()=>setChosen(x=>x.includes(p.externalId)?x.filter(y=>y!==p.externalId):[...x,p.externalId])}/><span className="min-w-0 break-words">{p.displayName}</span></label>)}</div><div className="flex gap-2"><button type="button" className={button} disabled={busy} onClick={()=>{setChosen([]);onCancelSelection()}}>Cancel</button><button className={button} type="button" disabled={busy||!selectedIds.length||selectedIds.length>limit} onClick={()=>run(()=>onSelect({selectionId:selection.selectionId,pageIds:selectedIds}))}>{selection.platform==='instagram'?'Save Account':'Save Pages'}</button></div></section>}
  {confirm&&<section role="alertdialog" aria-label="Confirm disconnect" className={`${box} space-y-3`}><p>Disconnect {confirm.display_name}? Future posts will stop for this destination.</p><div className="flex gap-2"><button className={button} type="button" disabled={busy} onClick={()=>setConfirm(null)}>Cancel</button><button className={`${button} text-red-500`} type="button" disabled={busy} onClick={()=>run(async()=>{await onAction(confirm.id,'disconnect');setConfirm(null)})}>Disconnect</button></div></section>}

 </div>
}
