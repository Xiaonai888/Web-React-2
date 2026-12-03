import {useEffect,useRef,useState} from 'react'
import {createPortal} from 'react-dom'
import {Receipt, X} from 'lucide-react'
import {createReceiptClient} from '../../services/payment-receipt/receiptClientApi'
import {submitPaymentReceipt} from '../../services/payment-receipt/receiptSubmission'
import {getAuthToken} from '../../config/api'
import {getDisplayLanguageId} from '../../utils/displayLanguage'
const WORDS={en:{title:'Payment receipt',choose:'Choose pre-order',file:'Choose receipt image',scan:'Scan text on this device',send:'Send receipt',close:'Close',more:'More pre-orders',loading:'Checking…',failed:'Unable to submit. Check your connection and existing receipts before retrying.',sent:'Receipt submitted. Payment is not yet confirmed.',preparing:'Preparing image…',scanning:'Reading receipt…',authorizing:'Checking access…',uploading:'Uploading to secure storage…',submitting:'Submitting receipt…'},km:{title:'វិក្កយបត្របង់ប្រាក់',choose:'ជ្រើសរើសការកក់',file:'ជ្រើសរើសរូបវិក្កយបត្រ',scan:'អានអក្សរលើឧបករណ៍នេះ',send:'ផ្ញើវិក្កយបត្រ',close:'បិទ',more:'ការកក់ផ្សេងទៀត',loading:'កំពុងពិនិត្យ…',failed:'មិនអាចបញ្ជូនបាន។ សូមពិនិត្យអ៊ីនធឺណិត និងវិក្កយបត្រដែលបានផ្ញើមុនពេលសាកម្តងទៀត។',sent:'បានបញ្ជូនវិក្កយបត្រ។ មិនទាន់បញ្ជាក់ការបង់ប្រាក់។',preparing:'កំពុងរៀបចំរូប…',scanning:'កំពុងអានវិក្កយបត្រ…',authorizing:'កំពុងផ្ទៀងផ្ទាត់សិទ្ធិ…',uploading:'កំពុងផ្ទុករូប…',submitting:'កំពុងបញ្ជូនវិក្កយបត្រ…'}}
// Parent should mount beside gallery icon, key by conversation, pass eligibility
// from reader/author chat metadata (NOT AI availability), and refresh on submit.
export default function PaymentReceiptButton(props){return <ReceiptScope key={props.conversationId} {...props}/>}
function ReceiptScope({conversationId,allowed,disabled=false,onSubmitted,locale,refreshKey=0}){
  const t=WORDS[locale??getDisplayLanguageId()]??WORDS.en
  const [campaigns,setCampaigns]=useState([]),[next,setNext]=useState(null),[open,setOpen]=useState(false),[choice,setChoice]=useState(''),[file,setFile]=useState(null),[scan,setScan]=useState(true),[busy,setBusy]=useState(false),[stage,setStage]=useState(''),[notice,setNotice]=useState(''),[loading,setLoading]=useState(false)
  const listRef=useRef(null),job=useRef(null),fileInput=useRef(null),mounted=useRef(false),lock=useRef(false)
  const token=getAuthToken()
  useEffect(()=>()=>job.current?.abort(),[allowed,token])
  useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;listRef.current?.abort();job.current?.abort()}},[])
  useEffect(()=>{
    if(!allowed||!conversationId||!token){setCampaigns([]);setNext(null);setOpen(false);setChoice('');setFile(null);setNotice('');setLoading(false);return}
    const controller=new AbortController();listRef.current=controller
    async function refresh(){
      if(controller.signal.aborted||lock.current)return
      try{const api=createReceiptClient({signal:controller.signal,token});let offset=0,result;do{result=await api.campaigns(conversationId,offset);offset=result.next_offset}while(!result.campaigns.length&&offset!==null&&!controller.signal.aborted);if(!controller.signal.aborted){setCampaigns(result.campaigns);setNext(result.next_offset)}}catch{if(!controller.signal.aborted){setCampaigns([]);setNext(null)}}
    }
    void refresh();const focus=()=>{if(document.visibilityState==='visible'&&!lock.current)void refresh()};document.addEventListener('visibilitychange',focus)
    return()=>{controller.abort();document.removeEventListener('visibilitychange',focus)}
  },[allowed,conversationId,token,refreshKey])
  const live=campaigns.filter(c=>Date.parse(c.close_at)>Date.now())
  // Expiry removes icon even without another user interaction; no periodic API polling.
  useEffect(()=>{if(!campaigns.length)return;const ms=Math.min(...campaigns.map(c=>Date.parse(c.close_at)-Date.now()));const timer=setTimeout(()=>setCampaigns(old=>old.filter(c=>Date.parse(c.close_at)>Date.now())),Math.max(1,Math.min(ms+10,2147483647)));return()=>clearTimeout(timer)},[campaigns])
  async function more(){if(next===null||loading||busy)return;setLoading(true);try{const result=await createReceiptClient({signal:listRef.current?.signal,token}).campaigns(conversationId,next);if(mounted.current&&!listRef.current?.signal.aborted){setCampaigns(old=>[...new Map([...old,...result.campaigns].map(c=>[c.id,c])).values()]);setNext(result.next_offset)}}catch{if(mounted.current)setNotice(t.failed)}finally{if(mounted.current)setLoading(false)}}
  async function submit(){if(lock.current||!file||!live.some(c=>c.id===choice)||!allowed||disabled)return;lock.current=true;setBusy(true);setNotice('');const controller=new AbortController();job.current=controller
    try{const client=createReceiptClient({signal:controller.signal,token});const result=await submitPaymentReceipt({file,conversationId,api:client.submission(choice),signal:controller.signal,scan,onProgress:p=>{if(mounted.current&&!controller.signal.aborted)setStage(p.stage)}});if(!mounted.current||controller.signal.aborted)return;setFile(null);if(fileInput.current)fileInput.current.value='';setNotice(t.sent);try{onSubmitted?.(result)}catch{}}
    catch{if(mounted.current&&!controller.signal.aborted)setNotice(t.failed)}finally{lock.current=false;if(mounted.current){setBusy(false);setStage('')}}
  }
  if(!allowed||(!live.length&&!open))return null
  return <><button type="button" disabled={disabled||busy} title={t.title} aria-label={t.title} onClick={()=>{setChoice(live[0]?.id??'');setNotice('');setFile(null);setOpen(true)}} style={{display:'inline-flex',alignItems:'center',justifyContent:'center',width:32,height:32,border:0,background:'transparent',color:'inherit',flexShrink:0}}><Receipt size={20}/></button>{open&&createPortal(<div style={{position:'fixed',inset:0,zIndex:190,display:'grid',placeItems:'center',padding:16,background:'#0006'}}><section role="dialog" aria-modal="true" aria-label={t.title} style={{width:'100%',maxWidth:390,maxHeight:'85dvh',overflow:'auto',borderRadius:18,padding:18,background:'var(--shadow-card-bg, #fff)',color:'var(--shadow-text-primary, #111827)'}}><div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:12}}><strong>{t.title}</strong><button type="button" disabled={busy} aria-label={t.close} onClick={()=>{setOpen(false);setFile(null)}}><X size={20}/></button></div><label style={{display:'grid',gap:6}}>{t.choose}<select disabled={busy} value={choice} onChange={e=>setChoice(e.target.value)}>{live.map(c=><option key={c.id} value={c.id}>{c.title}</option>)}</select></label>{next!==null&&<button type="button" disabled={loading||busy} onClick={more}>{loading?t.loading:t.more}</button>}<label style={{display:'grid',gap:6,marginTop:14}}>{t.file}<input ref={fileInput} type="file" accept="image/jpeg,image/png,image/webp" disabled={busy} onChange={e=>{setFile(e.target.files?.[0]??null);setNotice('')}}/></label><label style={{display:'flex',gap:8,margin:'14px 0'}}><input type="checkbox" checked={scan} disabled={busy} onChange={e=>setScan(e.target.checked)}/>{t.scan}</label>{busy&&<p role="status">{t[stage]??t.loading}</p>}{notice&&<p role="status">{notice}</p>}<button type="button" disabled={busy||disabled||!file||!live.some(c=>c.id===choice)} onClick={submit} style={{width:'100%',padding:10,borderRadius:10,background:'#7c3aed',color:'white',opacity:busy||!file?0.6:1}}>{t.send}</button></section></div>,document.body)}</>
}
