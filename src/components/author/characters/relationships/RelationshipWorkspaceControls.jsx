import { ChevronLeft, ChevronRight, List, Network, Plus, Search, LayoutGrid, X } from 'lucide-react'

const btn='flex min-h-10 items-center justify-center rounded-lg disabled:opacity-40'
export function WorkspaceSheet({ title, onClose, children }) {
  return <div role="dialog" aria-modal="true" aria-label={title} className="fixed inset-0 z-[215] flex items-end justify-center bg-black/30 sm:items-center" onClick={onClose}>
    <section className="w-full max-w-[480px] max-h-[80dvh] overflow-y-auto rounded-t-2xl bg-white p-4 text-[#171923] shadow-[0_-5px_25px_rgba(0,0,0,.14)] sm:rounded-2xl" style={{paddingBottom:'calc(16px + env(safe-area-inset-bottom, 0px))'}} onClick={e=>e.stopPropagation()}>
      <header className="mb-4 flex items-center justify-between gap-2"><h2 className="font-semibold">{title}</h2><button type="button" onClick={onClose} aria-label="Close" className={btn}><X size={21}/></button></header>{children}
    </section>
  </div>
}
export default function RelationshipWorkspaceControls({ text, mode, onMode, onAdd, onSearch, onTools, disabled, addDisabled, addPrice, searchDisabled }) {
  const items=[['structure',Network,text('structure'),()=>onMode('structure')],['list',List,text('list'),()=>onMode('list')],['add',Plus,text('addShort'),onAdd],['search',Search,text('searchShort'),onSearch],['tools',LayoutGrid,text('tools'),onTools]]
  return <footer className="app-nav fixed inset-x-0 bottom-0 z-40" style={{background:'var(--shadow-nav-bg)',borderTop:'1px solid var(--shadow-border)',boxShadow:'0 -2px 12px rgba(0,0,0,.08)',paddingTop:4,paddingBottom:'calc(4px + env(safe-area-inset-bottom, 0px))',backdropFilter:'blur(12px)'}}>
    <div className="mx-auto flex max-w-[480px] items-center justify-around px-2">{items.map(([key,Icon,label,action])=><button key={key} type="button" aria-label={label} aria-pressed={key==='structure'||key==='list'?mode===key:undefined} disabled={disabled||(key==='add'&&addDisabled)||((key==='search'||key==='tools')&&searchDisabled)} onClick={action} className="relative flex min-h-10 min-w-0 flex-1 flex-col items-center justify-center gap-[2px] disabled:opacity-40" style={{color:mode===key?'var(--shadow-accent-text)':'var(--shadow-icon)'}}><span className="relative flex h-[21px] items-center"><Icon size={21} strokeWidth={1.9} fill={mode===key&&key==='structure'?'var(--shadow-accent)':'none'} style={mode===key&&key==='list'?{background:'var(--shadow-accent)',borderRadius:4}:undefined}/>{key==='add'&&addPrice&&<span className="absolute -right-4 top-0 flex items-center gap-0.5 text-[9px]"><img src="/assets/Icons/Diamond.svg" alt="" className="h-3 w-3"/>1</span>}</span><span className="text-[10px] leading-[1.15]" style={{color:'var(--shadow-text-primary)'}}>{label}</span></button>)}</div>
  </footer>
}
