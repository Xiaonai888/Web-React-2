import React,{useState} from 'react';
import {BookOpen,Plus,Search,Trash2,Check} from 'lucide-react';
import {filterPersonalWords} from './dictionarySettingsModel.js';

// Uses the existing account-scoped storage and immediate word actions.
export default function PersonalDictionarySection({controller,t,onPersonalChange,onNotice}){
  const [language,setLanguage]=useState('km');
  const [field,setField]=useState('words');
  const [word,setWord]=useState('');
  const [data,setData]=useState(()=>controller.getPersonalDictionary());
  const [query,setQuery]=useState('');
  const [limit,setLimit]=useState(50);
  function mutate(action,value){
    let result;
    try{result=controller[action](language,value);}catch{onNotice?.(t.error,true);return;}
    setData(result.value);onNotice?.(result.persisted?t.personalSaved:t.storageError,!result.persisted);
    if(action!=='removeWord')setWord('');
    onPersonalChange?.(result.value);
  }
  const words=data[language][field];
  const visible=filterPersonalWords(words,query);
  const count=data[language].words.length+data[language].ignored.length;
  return <>
    <section className="spd-section spd-personal" aria-label={t.personal}>
      <p className="spd-muted">{t.personalHint}</p>
      <div className="spd-personal-languages" role="group" aria-label={t.languages}>
        {['km','en'].map(l=><button type="button" key={l} aria-pressed={language===l} className="spd-personal-language" onClick={()=>{setLanguage(l);setWord('');setQuery('');setLimit(50);}}><img src={l==='km'?'/assets/Icons/Dictionary/Chuon%20Nath.webp':'/assets/Icons/Dictionary/English%20Dictionary.webp'} alt="" width={32} height={32}/><span>{t[l]}</span>{language===l&&<Check size={16} aria-hidden="true"/>}</button>)}
      </div>
      <div className="spd-personal-filters" role="group" aria-label={t.personal}>
        {[['words',t.allowed],['ignored',t.ignored]].map(([key,label])=><button key={key} type="button" aria-pressed={field===key} onClick={()=>{setField(key);setQuery('');setWord('');setLimit(50);}}>{label} <small>{data[language][key].length}</small></button>)}
      </div>
      <form className="spd-personal-add" onSubmit={e=>{e.preventDefault();if(word.trim())mutate(field==='words'?'addWord':'ignoreWord',word.trim());}}>
        <input aria-label={t.word} placeholder={t.word} value={word} maxLength={128} onChange={e=>setWord(e.target.value)} required/>
        <button type="submit" className="spd-primary" disabled={!word.trim()}><Plus size={17} aria-hidden="true"/>{field==='words'?t.add:t.ignore}</button>
      </form>
      <div className="spd-personal-limit"><span className="spd-muted">{t.limit}</span><span className="spd-muted">{count}/1000</span></div>
    </section>
    <section className="spd-section spd-personal" aria-label={field==='words'?t.allowed:t.ignored}>
      <div className="spd-personal-list-header"><h2>{field==='words'?t.allowed:t.ignored}</h2><span className="spd-muted">{visible.length}/{words.length}</span></div>
      <div className="spd-personal-search"><Search size={17} aria-hidden="true"/><input type="search" aria-label={t.searchWords} placeholder={t.searchWords} value={query} onChange={e=>{setQuery(e.target.value);setLimit(50);}}/></div>
      {visible.length?<div className="spd-personal-list">{visible.slice(0,limit).map(w=><div key={w} className="spd-personal-word"><span lang={language}>{w}</span><button type="button" className="spd-icon-button" onClick={()=>mutate('removeWord',w)} title={t.remove} aria-label={`${t.remove}: ${w}`}><Trash2 size={17} strokeWidth={1.65}/></button></div>)}</div>:<div className="spd-personal-empty"><BookOpen size={24} strokeWidth={1.5}/><p className="spd-muted">{words.length?t.noWordsFound:t.empty}</p></div>}
      {visible.length>limit&&<button type="button" className="spd-secondary" onClick={()=>setLimit(n=>n+50)}>{t.showMore} ({visible.length-limit})</button>}
    </section>
  </>;
}
