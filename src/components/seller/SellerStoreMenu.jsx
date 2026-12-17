import {useEffect,useRef} from 'react'
import SellerNotificationsPanel from './SellerNotificationsPanel.jsx'
import {SellerAvatar,useSellerStoreText} from './SellerStoreHeader.jsx'

export default function SellerStoreMenu({open,switching=false,owner,store,onClose,onSwitchProfile,onSelect,profileOnly=false}){
 const tr=useSellerStoreText(),closeRef=useRef(null),panel=useRef(null)
 useEffect(()=>{
  if(!open||!owner)return
  const previous=document.activeElement
  closeRef.current?.focus()
  return ()=>{if(previous?.isConnected)previous.focus()}
 },[open,owner])
 useEffect(()=>{
  if(!open||!owner||switching)return
  const onKey=e=>{
   if(e.key==='Escape'){e.preventDefault();onClose();return}
   if(e.key!=='Tab')return
   const nodes=panel.current?.querySelectorAll('button:not([disabled])')
   if(!nodes?.length)return
   const first=nodes[0],last=nodes[nodes.length-1]
   if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus()}
   else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus()}
  }
  document.addEventListener('keydown',onKey)
  return ()=>document.removeEventListener('keydown',onKey)
 },[open,owner,switching,onClose])
 if(!open||!owner)return null
 const links=[['fa-book-open','manageBooks','books'],['fa-layer-group','categories','categories'],['fa-wallet','finance','finance'],['fa-gear','settings','settings']]
 return <div inert={switching?'':undefined} className="fixed inset-0 z-[235]"><button type="button" tabIndex={-1} aria-label={tr('close')} onClick={onClose} className="absolute inset-0 bg-black/35"/>
 <aside ref={panel} role="dialog" aria-modal="true" aria-label={tr('menu')} className="absolute bottom-0 left-0 top-0 flex w-[84vw] max-w-[390px] flex-col overflow-y-auto bg-[var(--shadow-bg-surface)] px-4 pb-8 pt-4 shadow-2xl">
 <div className="flex items-center justify-between"><h2 className="app-title text-base font-extrabold">{tr('menu')}</h2><button ref={closeRef} type="button" onClick={onClose} aria-label={tr('close')} className="app-title h-10 w-10"><i className="fa-solid fa-xmark" aria-hidden="true"/></button></div>
 <button type="button" disabled={!onSwitchProfile} onClick={()=>onSwitchProfile?.()} className="mt-3 flex w-full items-center gap-3 text-left"><SellerAvatar store={store}/><span className="min-w-0 flex-1"><span className="app-title block truncate font-bold">{store?.name}</span><span className="app-muted text-xs">{tr('switchProfile')}</span></span></button>
 <div className="mt-5 space-y-1">
 <div className="srs-notifications"><SellerNotificationsPanel /></div>
 {!profileOnly && links.map(([icon,label,key])=><button type="button" key={key} onClick={()=>{onClose();onSelect(key)}} className="app-title flex w-full items-center gap-3 py-3 text-left"><i className={`fa-solid ${icon} w-8 text-center`} aria-hidden="true"/>{tr(label)}</button>)}</div>
 <img src="/assets/Icons/Logo%20Shadow%202.webp" className="mx-auto mt-auto h-10 max-w-32 object-contain opacity-90 dark:invert" alt=""/>
 </aside></div>
}
