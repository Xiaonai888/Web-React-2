import React,{useState} from 'react';
export default function PersonalDictionarySection({controller,t,onPersonalChange}){
  const [language,setLanguage]=useState('km');
  const [field,setField]=useState('words');
  const [word,setWord]=useState('');
  const [data,setData]=useState(()=>controller.getPersonalDictionary());
  const [message,setMessage]=useState('');
  const [error,setError]=useState(false);
  const [query,setQuery]=useState('');
  function mutate(action,value){
    let result;
    try{result=controller[action](language,value);}
    catch{setError(true);setMessage(t.error);return;}
    setData(result.value);setError(!result.persisted);setMessage(result.persisted?t.personalSaved:t.storageError);setWord('');onPersonalChange?.(result.value);
  }
  const words=data[language][field];
  const visible=words.filter(w=>w.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()));
  return <section className="spd-detail-body spd-personal" aria-label={t.personal}>
    <p className="spd-muted">{t.personalHint}</p>
    <div className="spd-line"><label>{t.languages}<select value={language} onChange={e=>{setLanguage(e.target.value);setWord('');setQuery('');setMessage('');}}><option value="km">{t.km}</option><option value="en">{t.en}</option></select></label>
      <label>{t.personal}<select value={field} onChange={e=>{setField(e.target.value);setQuery('');setMessage('');}}><option value="words">{t.allowed}</option><option value="ignored">{t.ignored}</option></select></label></div>
    <form className="spd-line spd-add" onSubmit={e=>{e.preventDefault();if(word.trim())mutate(field==='words'?'addWord':'ignoreWord',word.trim());}}>
      <input aria-label={t.word} placeholder={t.word} value={word} maxLength={128} onChange={e=>setWord(e.target.value)} required/>
      <button type="submit" className="spd-secondary" disabled={!word.trim()}>{field==='words'?t.add:t.ignore}</button>
    </form>
    <p className="spd-muted">{t.limit} ({data[language].words.length+data[language].ignored.length}/1000)</p>
    {words.length>10&&<input type="search" aria-label={t.personal} placeholder={t.word} value={query} onChange={e=>setQuery(e.target.value)}/>}
    <div className="spd-word-list">{visible.length?visible.map(w=><div key={w} className="spd-word"><span lang={language}>{w}</span><button type="button" className="spd-secondary" onClick={()=>mutate('removeWord',w)} aria-label={`${t.remove}: ${w}`}>{t.remove}</button></div>):<p className="spd-muted">{t.empty}</p>}</div>
    {message&&<p role={error?'alert':'status'} className="spd-message">{message}</p>}
  </section>;
}
