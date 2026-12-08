import React,{useState} from 'react';
import {Check,ChevronLeft,ChevronRight,BookPlus,Undo2} from 'lucide-react';
// Controlled view for the existing Review matches section; parent passes controller state.
const COPY={en:{title:'Dictionary suggestions',safe:'Select safe',clear:'Clear',selected:'selected',spelling:'Spelling',grammar:'Grammar',possible:'Possible error',review:'Review required',safeIssue:'Safe',noSuggestion:'No replacement available',replace:'Replace current',replaceAll:'Replace selected',ignore:'Ignore once',ignoreAll:'Ignore matches in this scan',add:'Add to personal dictionary',undo:'Undo',empty:'No suggestions to review',previous:'Previous',next:'Next',error:'Action unavailable. Scan again or check the word.',removed:'Remove',locate:'Locate in episode',more:'Show more'},km:{title:'ពាក្យស្នើកែ',safe:'ជ្រើសពាក្យច្បាស់',clear:'សម្អាត',selected:'បានជ្រើស',spelling:'អក្ខរាវិរុទ្ធ',grammar:'វេយ្យាករណ៍',possible:'សង្ស័យថាខុស',review:'ត្រូវពិនិត្យ',safeIssue:'ច្បាស់',noSuggestion:'គ្មានពាក្យជំនួស',replace:'កែពាក្យនេះ',replaceAll:'កែពាក្យដែលបានជ្រើស',ignore:'រំលងម្តង',ignoreAll:'រំលងពាក្យដូចគ្នាក្នុងលទ្ធផលនេះ',add:'បន្ថែមពាក្យផ្ទាល់ខ្លួន',undo:'ត្រឡប់ក្រោយ',empty:'គ្មានពាក្យស្នើកែ',previous:'មុន',next:'បន្ទាប់',error:'មិនអាចធ្វើបាន។ សូមស្កេនឡើងវិញ ឬពិនិត្យពាក្យ។',removed:'លុប',locate:'រកទីតាំងក្នុងភាគ',more:'បង្ហាញបន្ថែម'}};
const border='var(--shadow-border,#e7e7eb)',muted='var(--shadow-text-secondary,#666)',surface='var(--shadow-bg-surface,#fff)',fg='var(--shadow-text-primary,#222)';
const button={font:'inherit',fontSize:12,minHeight:36,border:`1px solid ${border}`,borderRadius:8,background:surface,color:fg,padding:'6px 10px',cursor:'pointer'};
const row={display:'flex',alignItems:'center',gap:8,flexWrap:'wrap'};
export default function DictionaryReviewSection({state,controller,language='en',onLocate,disabled=false}){
  const t=COPY[language==='km'||language==='kh'||language==='Khmer'?'km':'en'];const [limit,setLimit]=useState(30),[error,setError]=useState('');
  const issues=state?.issues??[],active=issues.find(x=>x.id===state?.activeId),list=issues.slice(0,limit);
  const run=fn=>{setError('');try{fn();}catch{setError(t.error);}};
  const action=(label,fn,off=false,primary=false)=><button type="button" disabled={disabled||off} style={{...button,...(primary?{background:'#ffd43b',color:'#222',borderColor:'transparent'}:{}),opacity:(disabled||off)?0.55:1}} onClick={()=>run(fn)}>{label}</button>;
  return <section aria-label={t.title} style={{display:'grid',gap:10,padding:12,border:`1px solid ${border}`,borderRadius:14,background:surface,color:fg,fontSize:13,overflowWrap:'anywhere'}}>
    <div style={row}><strong style={{fontWeight:550,flex:1}}>{t.title}</strong><span style={{fontSize:12,color:muted}}>{state?.selectedCount??0} {t.selected}</span></div>
    <div style={row}>{action(t.safe,()=>controller.selectSafe(),!issues.length)}{action(t.clear,()=>controller.clearSelection(),!state?.selectedCount)}{action(<><Undo2 size={14}/> {t.undo}</>,()=>controller.undo(),!state?.canUndo)}</div>
    {!issues.length&&<p style={{color:muted,margin:0}}>{t.empty}</p>}
    {list.map(x=><div key={x.id} style={{border:`1px solid ${active?.id===x.id?'#9474d4':border}`,borderRadius:10,padding:10,display:'grid',gap:7}}>
      <div style={row}><label style={{...row,flex:1,cursor:'pointer'}}><input type="checkbox" checked={x.selected} disabled={disabled||!x.suggestions.length} onChange={e=>run(()=>controller.toggle(x.id,e.target.checked))} style={{accentColor:'#7951ca'}}/><span>{x.original}</span></label><small style={{color:muted}}>{t[x.kind]} · {x.confidence==='safe'?t.safeIssue:t.review}</small></div>
      {x.suggestions.length?<select aria-label={`${t.replace}: ${x.original}`} value={x.suggestionIndex} disabled={disabled} onChange={e=>run(()=>controller.choose(x.id,Number(e.target.value)))} style={{...button,width:'100%'}}>{x.suggestions.map((s,i)=><option value={i} key={i}>{s||t.removed}</option>)}</select>:<small style={{color:muted}}>{t.noSuggestion}</small>}
      <div style={row}>{action(t.replace,()=>controller.replaceCurrent(x.id),!x.suggestions.length)}{action(t.ignore,()=>controller.ignoreOnce(x.id))}{action(t.ignoreAll,()=>controller.ignoreAll(x.id))}{x.kind!=='grammar'&&action(<><BookPlus size={14}/> {t.add}</>,()=>controller.addWord(x.id))}{onLocate&&action(t.locate,()=>{controller.focus(x.id);onLocate(controller.locate(x.id));})}</div>
    </div>)}
    {issues.length>limit&&action(t.more,()=>setLimit(n=>n+30))}
    {issues.length>1&&<div style={row}>{action(<><ChevronLeft size={14}/> {t.previous}</>,()=>{const id=controller.move(-1);if(id&&onLocate)onLocate(controller.locate(id));})}{action(<>{t.next} <ChevronRight size={14}/></>,()=>{const id=controller.move(1);if(id&&onLocate)onLocate(controller.locate(id));})}</div>}
    {error&&<p role="alert" style={{color:muted,margin:0}}>{error}</p>}
    {action(<><Check size={14}/> {t.replaceAll} ({state?.selectedCount??0})</>,()=>controller.replaceSelected(),!state?.selectedCount,true)}
  </section>;
}
