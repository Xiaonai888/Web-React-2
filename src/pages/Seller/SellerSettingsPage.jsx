import {useEffect,useRef,useState} from 'react'
import {useLocation,useNavigate} from 'react-router-dom'
import {PageShell,PageHeader,SurfaceCard,PageLoadingState,PageErrorState} from '../../components/common/PagePrimitives'
import {useSellerStore} from '../../providers/SellerStoreProvider.jsx'
import {sellerStorePath} from '../../utils/sellerNavigation.js'
import {uploadSellerAvatar} from '../../services/sellerAvatarUpload.js'
import {useSellerFinanceText,inputClass,primaryClass,secondaryClass} from '../../components/seller/SellerFinanceUi.jsx'

// Persisted avatars are remote HTTPS URLs; local previews are created by this page.
// Never reinterpret a stored string as HTML or as an arbitrary URL scheme.
function safeSellerAvatarUrl(value){
 if(typeof value!=='string'||!value||value.length>2048)return null
 try{
  const url=new URL(value)
  if(url.protocol!=='https:'||url.username||url.password||url.hash)return null
  return url.href
 }catch{return null}
}

export default function SellerSettingsPage({avatarReady=false}={}){
 const ctx=useSellerStore(),{tr}=useSellerFinanceText(),nav=useNavigate(),loc=useLocation()
 const back=()=>ctx?.store?.slug?nav(sellerStorePath(ctx.store.slug),{replace:true,state:loc.state}):nav(-1)
 return <PageShell><PageHeader title={tr('settings')} onBack={back} backLabel={tr('back')}/><main className="mx-auto max-w-[520px] px-4 py-4">{ctx?.status==='loading'?<PageLoadingState label={tr('loading')}/>:ctx?.status!=='ready'||ctx.store?.status!=='active'?<PageErrorState title={tr('unavailable')} actionLabel={ctx?.enabled?tr('retry'):undefined} onAction={ctx?.enabled?ctx.refresh:undefined}/>:<Editor key={ctx.accountId+':'+ctx.store.id} ctx={ctx} avatarReady={avatarReady===true} onSaved={back}/>}</main></PageShell>
}
function Editor({ctx,avatarReady,onSaved}){
 const {tr}=useSellerFinanceText(),s=ctx.store,lock=useRef(null),[name,setName]=useState(s.name),[bio,setBio]=useState(s.bio??''),[avatar,setAvatar]=useState(s.avatarUrl??null),[file,setFile]=useState(null),previewCanvas=useRef(null),[previewReady,setPreviewReady]=useState(false),[busy,setBusy]=useState(false),[notice,setNotice]=useState('')
 useEffect(()=>()=>{lock.current?.abort();lock.current=null},[])
 useEffect(()=>{
  let active=true
  setPreviewReady(false)
  if(!file||typeof createImageBitmap!=='function')return
  // Decode pixels only; never give a file-derived URL or HTML to the DOM.
  async function drawPreview(){
   let bitmap
   try{
    bitmap=await createImageBitmap(file)
    if(!active||!previewCanvas.current||!bitmap.width||!bitmap.height)return
    const canvas=previewCanvas.current,context=canvas.getContext('2d')
    if(!context)return
    const side=Math.min(bitmap.width,bitmap.height)
    context.clearRect(0,0,canvas.width,canvas.height)
    context.drawImage(bitmap,(bitmap.width-side)/2,(bitmap.height-side)/2,side,side,0,0,canvas.width,canvas.height)
    if(active)setPreviewReady(true)
   }catch{if(active)setPreviewReady(false)}finally{bitmap?.close()}
  }
  void drawPreview()
  return()=>{active=false}
 },[file])
 function choose(e){const f=e.target.files?.[0];e.target.value='';if(!f)return;if(!['image/jpeg','image/png','image/webp'].includes(f.type)||f.size<16||f.size>5*1024*1024){setNotice('invalid');return}setNotice('');setFile(f)}
 async function save(e){e.preventDefault();if(lock.current)return;if(!name.trim()||Array.from(name.trim()).length>50||Array.from(bio).length>250){setNotice('invalid');return}
 const c=new AbortController();lock.current=c;setBusy(true);setNotice('')
 try{let url=avatar;if(file){url=await uploadSellerAvatar({file,signal:c.signal,ready:avatarReady});if(c.signal.aborted)return;if(!safeSellerAvatarUrl(url))throw Error('SELLER_INVALID_AVATAR');setAvatar(url);setFile(null)}
 await ctx.api.updateStore(s.id,{name:name.trim(),bio,avatarUrl:url},c.signal);if(c.signal.aborted)return;
 // Navigate before refreshing: provider enters loading and unmounts this form.
 onSaved();void ctx.refresh()
 }catch{if(!c.signal.aborted)setNotice('failed')}finally{if(lock.current===c){lock.current=null;setBusy(false)}}
 }
 const remoteAvatar=safeSellerAvatarUrl(avatar)
 return <SurfaceCard className="p-4"><form onSubmit={save} className="grid gap-4"><div className="flex flex-col items-center gap-3"><span className="app-soft app-title relative flex h-24 w-24 items-center justify-center overflow-hidden rounded-full border text-3xl font-bold">{remoteAvatar?<img className="h-full w-full object-cover" src={remoteAvatar} alt={tr('photo')}/>:Array.from(name.trim())[0]?.toUpperCase()||'S'}<canvas ref={previewCanvas} width={256} height={256} role="img" aria-label={tr('photo')} hidden={!file||!previewReady} className={file&&previewReady?"absolute inset-0 h-full w-full object-cover":"hidden"}/></span><label className={secondaryClass+(busy||!avatarReady?' opacity-40':' cursor-pointer')}>{tr('photo')}<input className="sr-only" type="file" accept="image/jpeg,image/png,image/webp" disabled={busy||!avatarReady} onChange={choose}/></label>{!avatarReady&&<p className="app-muted text-xs">{tr('uploadUnavailable')}</p>}{(file||avatar)&&<button type="button" className="app-danger text-sm" disabled={busy} onClick={()=>{setFile(null);setAvatar(null)}}>{tr('removePhoto')}</button>}</div><label className="grid gap-2 text-sm font-semibold">{tr('username')}<input readOnly value={s.slug} className={inputClass}/></label><label className="grid gap-2 text-sm font-semibold">{tr('name')}<input required className={inputClass} value={name} disabled={busy} onChange={e=>setName(Array.from(e.target.value).slice(0,50).join(''))}/></label><label className="grid gap-2 text-sm font-semibold">{tr('bio')}<textarea rows={4} className={inputClass} value={bio} disabled={busy} onChange={e=>setBio(Array.from(e.target.value).slice(0,250).join(''))}/></label>{notice&&<p role="alert" className="app-danger text-sm">{tr(notice)}</p>}<button className={primaryClass} type="submit" disabled={busy}>{tr(busy?'saving':'save')}</button></form></SurfaceCard>
}
