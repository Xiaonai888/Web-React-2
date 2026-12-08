import React from 'react';
import {BookOpen,ChevronRight,ScanLine} from 'lucide-react';
import DictionaryReviewSection from '../editor/DictionaryReviewSection.jsx';
import DictionarySettingsPage from '../settings/DictionarySettingsPage.jsx';
import {enabledForScan} from './episodeScanScheduler.js';
const labels={en:{title:'Smart Dictionary',off:'Disabled',km:'Khmer · Chuon Nath',en:'English',both:'Khmer & English',scan:'Scan current EP',rescan:'Scan again',scanning:'Scanning on your device…',scheduled:'Preparing scan…',stale:'Text changed. Scan again to review.',ok:'suggestions',partial:'Partial results — some text or a language could not be checked.',error:'Dictionary unavailable. Try again.',review:'Review suggestions',settings:'Dictionary settings'},km:{title:'វចនានុក្រមឆ្លាតវៃ',off:'បានបិទ',km:'ខ្មែរ · ជួន ណាត',en:'អង់គ្លេស',both:'ខ្មែរ និងអង់គ្លេស',scan:'ស្កេនភាគនេះ',rescan:'ស្កេនម្តងទៀត',scanning:'កំពុងស្កេនលើឧបករណ៍…',scheduled:'កំពុងរៀបចំស្កេន…',stale:'អត្ថបទបានផ្លាស់ប្តូរ។ សូមស្កេនម្តងទៀត។',ok:'ពាក្យស្នើកែ',partial:'លទ្ធផលមួយផ្នែក — មិនអាចពិនិត្យអត្ថបទ ឬភាសាខ្លះបាន។',error:'មិនអាចប្រើវចនានុក្រមបាន។ សូមសាកល្បងម្តងទៀត។',review:'ពិនិត្យពាក្យស្នើកែ',settings:'ការកំណត់វចនានុក្រម'}};
const isKm=l=>['km','kh','Khmer'].includes(l);
const border='var(--shadow-border,#e7e7eb)',fg='var(--shadow-text-primary,#222)',muted='var(--shadow-text-secondary,#666)',surface='var(--shadow-bg-surface,#fff)';
const action={display:'flex',alignItems:'center',gap:8,width:'100%',border:0,background:'transparent',color:fg,textAlign:'start',font:'inherit',padding:'8px 0',cursor:'pointer',minHeight:44};
// Insert before the existing Find input. No tab or replacement of manual search.
export default function DictionaryFindReplaceSection({controller,state,language='en',onOpenSettings,onOpenReview}){
  const t=labels[isKm(language)?'km':'en'],s=state?.settings,enabled=enabledForScan(s),busy=['scanning','scheduled'].includes(state?.status),n=state?.review?.issues?.length??0;
  const lang=s?.languages?.km&&s?.languages?.en?t.both:s?.languages?.km?t.km:s?.languages?.en?t.en:t.off;
  const summary=state?.status==='ok'?`${n} ${t.ok}`:t[state?.status]??'';
  return <section aria-label={t.title} style={{background:surface,border:`1px solid ${border}`,borderRadius:12,padding:'4px 12px',color:fg,fontSize:13}}>
    <button type="button" style={action} disabled={!controller} onClick={onOpenSettings} aria-label={t.settings}><BookOpen size={20} strokeWidth={1.65} color="#7951ca"/><span style={{flex:1}}><span style={{display:'block',fontWeight:550}}>{t.title}</span><small style={{color:muted}}>{lang}</small></span><ChevronRight size={18} strokeWidth={1.6} color={muted}/></button>
    {enabled&&<div style={{borderTop:`1px solid ${border}`,padding:'8px 0'}}><button type="button" disabled={!controller||busy} style={{...action,justifyContent:'center',background:busy?'transparent':'#ffd43b',color:busy?muted:'#222',borderRadius:8,opacity:busy ? 0.7 : 1}} onClick={()=>{onOpenReview?.();void controller.scan({force:true});}}><ScanLine size={17} strokeWidth={1.7}/>{busy?t[state.status]:state?.status==='ok'||state?.status==='partial'?t.rescan:t.scan}</button>
      {summary&&!busy&&<p role="status" style={{margin:'7px 0 0',fontSize:12,color:muted}}>{summary}</p>}
      {(['ok','partial'].includes(state?.status)||state?.review?.canUndo)&&<button type="button" style={{...action,minHeight:36,color:'#7951ca'}} onClick={onOpenReview}>{t.review}<ChevronRight size={15}/></button>}
    </div>}
  </section>;
}
// Parent renders this in the existing review area only when dictionary results
// are requested. Typing a Find query switches back to the unchanged manual list.
export function DictionaryFindReplaceReview({controller,state,language,onLocate}){
  if(!controller)return null;
  return <DictionaryReviewSection state={state?.review} controller={controller.suggestions} language={language} onLocate={onLocate} disabled={state?.status==='scanning'||state?.status==='scheduled'}/>;
}
// Open as the app's own full-page settings view. Keep the episode owner alive.
export function DictionaryOwnSettingsView({controller,language,versions,onBack}){
  if(!controller)return null;
  return <DictionarySettingsPage controller={controller.settingsController} locale={isKm(language)?'km':'en'} versions={versions} onBack={onBack}/>;
}
