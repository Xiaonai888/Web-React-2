import React,{useEffect,useId,useRef,useState} from 'react';
import {BookOpen,BookPlus,Check,ChevronLeft,ChevronRight,CircleHelp,Database,Highlighter,Layers,ListChecks,Pencil,ScanLine,Settings,ShieldCheck,X} from 'lucide-react';
import {normalizeLocalSettings} from '../local/localSettings.js';
import {changePreference,dictionaryLabels,enabledLanguages,sameSettings,saveMessage,STYLE_OPTIONS,MODE_OPTIONS,CHECK_OPTIONS} from './dictionarySettingsModel.js';
import DictionaryStylePreview from './DictionaryStylePreview.jsx';
import PersonalDictionarySection from './PersonalDictionarySection.jsx';
import './dictionarySettings.css';

const HELP_KEY='shadow.proofreading.intro.v1';
function hasSeenIntro(){try{return window.localStorage.getItem(HELP_KEY)==='1';}catch{return false;}}
function markIntroSeen(){try{window.localStorage.setItem(HELP_KEY,'1');}catch{/* Optional device-only flag. */}}
function CircleTick(){return <span className="spd-tick" aria-hidden="true"><Check size={12} strokeWidth={2.3}/></span>;}
function Choice({label,description,checked,onChange,type='checkbox',name,value,icon:Icon,leading,boxed=false}){
  return <label className={`spd-choice${boxed?' spd-choice-box':''}${checked?' is-selected':''}`}>
    <input className="spd-choice-input" type={type} name={name} value={value} checked={checked} onChange={e=>onChange(e.target.checked)}/>
    {leading??(Icon&&<Icon className="spd-option-icon" size={19} strokeWidth={1.65} aria-hidden="true"/>)}
    <span className="spd-choice-copy"><span className="spd-choice-title">{label}</span>{description&&<small>{description}</small>}</span><CircleTick/>
  </label>;
}
function SectionTitle({icon:Icon,children,description,featured=false}){
  return <div className="spd-section-heading"><span className={featured?'spd-heading-icon spd-featured-icon':'spd-heading-icon'}><Icon size={19} strokeWidth={1.65} aria-hidden="true"/></span><div><h2>{children}</h2>{description&&<p className="spd-muted">{description}</p>}</div></div>;
}
function StyleSymbol({style}){
  return <svg className="spd-style-symbol" width="32" height="20" viewBox="0 0 32 20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
    {style==='wave'&&<path d="M2 11 Q5 6 8 11 T14 11 T20 11 T26 11 T30 11"/>}
    {style==='straight'&&<path d="M2 11 H30"/>}
    {style==='highlight'&&<rect x="3" y="4" width="26" height="12" rx="2" fill="currentColor" fillOpacity=".17" stroke="none"/>}
    {style==='none'&&<><circle cx="16" cy="10" r="8"/><path d="m10.5 15.5 11-11"/></>}
  </svg>;
}
const MODE_ICONS={episode:Layers,live:Pencil,manual:ScanLine};
function HelpDialog({open,onClose,t,id}){
  const ref=useRef(null);
  useEffect(()=>{const dialog=ref.current;if(!dialog)return;if(open&&!dialog.open)dialog.showModal();else if(!open&&dialog.open)dialog.close();},[open]);
  return <dialog ref={ref} className="spd-dialog" aria-labelledby={`${id}-help-title`} onCancel={e=>{e.preventDefault();onClose();}} onClose={onClose} onClick={e=>{if(e.target===e.currentTarget){const r=e.currentTarget.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)onClose();}}}>
    <button type="button" className="spd-icon-button spd-dialog-close" onClick={onClose} aria-label={t.close}><X size={21} strokeWidth={1.7}/></button>
    <div className="spd-help-art" aria-hidden="true"><BookOpen size={43} strokeWidth={1.5}/><span><Check size={15} strokeWidth={2.3}/></span></div>
    <h2 id={`${id}-help-title`}>{t.title}</h2><p className="spd-help-intro">{t.helpIntro}</p>
    <div className="spd-help-features">{[[ListChecks,t.helpCheck,t.helpCheckDesc],[Highlighter,t.helpReview,t.helpReviewDesc],[ShieldCheck,t.helpPrivate,t.helpPrivateDesc]].map(([Icon,title,desc])=><div className="spd-help-feature" key={title}><span className="spd-help-icon"><Icon size={19} strokeWidth={1.7} aria-hidden="true"/></span><div><div className="spd-choice-title">{title}</div><p className="spd-muted">{desc}</p></div></div>)}</div>
    <button type="button" className="spd-primary spd-got-it" onClick={onClose}>{t.gotIt}</button>
  </dialog>;
}
// Parent owns one account-scoped controller; mount with key={accountId}.
// Settings remain drafts until Save. Personal word changes still apply immediately.
export default function DictionarySettingsPage({controller,locale='en',versions={},onBack,onSettingsChange,onPersonalChange,onCacheClear}){
  const t=dictionaryLabels(locale),id=useId();
  const [saved,setSaved]=useState(()=>normalizeLocalSettings(controller.getSettings()));
  const [draft,setDraft]=useState(()=>normalizeLocalSettings(controller.getSettings()));
  const [notice,setNotice]=useState('');
  const [clearing,setClearing]=useState(false);
  const [helpOpen,setHelpOpen]=useState(false);
  const introSeen=useRef(false);
  const dirty=!sameSettings(saved,draft);
  useEffect(()=>{if(!dirty)return;const before=e=>{e.preventDefault();e.returnValue='';};window.addEventListener('beforeunload',before);return()=>window.removeEventListener('beforeunload',before);},[dirty]);
  function update(key,value){setDraft(s=>changePreference(s,key,value));setNotice('');}
  function back(){if(!dirty||window.confirm(t.discard))onBack?.();}
  function closeHelp(){setHelpOpen(false);introSeen.current=true;markIntroSeen();}
  function save(){let result;try{result=controller.updateSettings(draft);}catch{setNotice(t.error);return;}const firstEnable=!enabledLanguages(saved).length&&enabledLanguages(result.value).length>0;if(firstEnable&&!introSeen.current&&!hasSeenIntro())setHelpOpen(true);setSaved(result.value);setDraft(result.value);setNotice(saveMessage(result,t));onSettingsChange?.(result.value);}
  async function clear(){setClearing(true);setNotice('');try{const ok=await controller.clearCache();setNotice(ok?t.cleared:t.clearPartial);onCacheClear?.();}catch{setNotice(t.error);}finally{setClearing(false);}}
  return <main className="spd-page" aria-labelledby={`${id}-title`}>
    <header className="spd-header"><button type="button" className="spd-icon-button spd-back" onClick={back} aria-label={t.back}><ChevronLeft size={24} strokeWidth={1.8}/></button><h1 id={`${id}-title`}>{t.title}</h1><button type="button" className="spd-icon-button" onClick={()=>setHelpOpen(true)} aria-label={t.help}><CircleHelp size={21} strokeWidth={1.65}/></button></header>
    <div className="spd-body">
      <section className="spd-section"><SectionTitle icon={BookOpen} featured description={t.languageHint}>{t.languages}</SectionTitle>
        <div className="spd-language-list">{['km','en'].map(l=><Choice key={l} label={t[l]} description={t[`${l}Desc`]} checked={draft.languages[l]} onChange={v=>update(l,v)} boxed leading={
  <img
    className="spd-language-logo"
    src={
      l === 'km'
        ? '/assets/Icons/Dictionary/Chuon%20Nath.webp'
        : '/assets/Icons/Dictionary/English%20Dictionary.webp'
    }
    alt=""
    width={36}
    height={36}
    aria-hidden="true"
    style={{ objectFit: 'contain', background: 'transparent' }}
  />
}/>)}</div>
        {!enabledLanguages(draft).length&&<p className="spd-muted">{t.off}</p>}
      </section>
      <section className="spd-section"><SectionTitle icon={ListChecks}>{t.checks}</SectionTitle><div className="spd-row-list">{CHECK_OPTIONS.map(k=><Choice key={k} label={t[k]} checked={draft[k]} onChange={v=>update(k,v)}/>)}</div></section>
      <section className="spd-section"><SectionTitle icon={Highlighter}>{t.appearance}</SectionTitle><fieldset className="spd-options spd-style-grid" aria-label={t.appearance}>{STYLE_OPTIONS.map(v=><Choice key={v} label={t[v]} type="radio" name={`${id}-style`} value={v} checked={draft.style===v} onChange={checked=>{if(checked)update('style',v);}} boxed leading={<StyleSymbol style={v}/>}/>)}</fieldset><DictionaryStylePreview settings={draft} t={t}/></section>
      <section className="spd-section"><SectionTitle icon={ScanLine}>{t.scan}</SectionTitle><fieldset className="spd-options spd-row-list" aria-label={t.scan}>{MODE_OPTIONS.map(v=><Choice key={v} label={t[v]} description={t[`${v}Desc`]} type="radio" name={`${id}-mode`} value={v} checked={draft.mode===v} onChange={checked=>{if(checked)update('mode',v);}} icon={MODE_ICONS[v]}/>)}</fieldset></section>
      <section className="spd-section spd-more"><details className="spd-details"><summary><BookPlus size={19} strokeWidth={1.65} aria-hidden="true"/><span>{t.personal}</span><ChevronRight className="spd-chevron" size={17} aria-hidden="true"/></summary><PersonalDictionarySection controller={controller} t={t} onPersonalChange={onPersonalChange}/></details>
        <details className="spd-details"><summary><Settings size={19} strokeWidth={1.65} aria-hidden="true"/><span>{t.local}</span><ChevronRight className="spd-chevron" size={17} aria-hidden="true"/></summary><div className="spd-detail-body spd-row-list"><Choice label={t.remember} checked={draft.remember} onChange={v=>update('remember',v)}/><Choice label={t.cacheResults} checked={draft.cacheResults} onChange={v=>update('cacheResults',v)}/></div></details>
        <details className="spd-details"><summary><Database size={19} strokeWidth={1.65} aria-hidden="true"/><span>{t.storage}</span><ChevronRight className="spd-chevron" size={17} aria-hidden="true"/></summary><div className="spd-detail-body"><p className="spd-muted">{t.version}</p>{['km','en'].map(l=><div className="spd-version" key={l}><span>{t[l]}</span><span>{typeof versions?.[l]==='string'&&versions[l]?versions[l]:t.unavailable}</span></div>)}<button type="button" className="spd-secondary" disabled={clearing} onClick={clear}>{clearing?t.clearing:t.clear}</button></div></details>
      </section>
      <p className="spd-privacy"><ShieldCheck size={17} strokeWidth={1.65} aria-hidden="true"/>{t.privacy}</p>
    </div>
    <footer className="spd-footer">{(notice||dirty)&&<p role="status" className="spd-message">{notice||t.unsaved}</p>}<div className="spd-line"><button type="button" className="spd-secondary" onClick={()=>{setDraft(normalizeLocalSettings());setNotice('');}}>{t.reset}</button><button type="button" className="spd-primary" onClick={save} disabled={!dirty||clearing}>{t.save}</button></div></footer>
    <HelpDialog open={helpOpen} onClose={closeHelp} t={t} id={id}/>
  </main>;
}
