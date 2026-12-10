import React,{useEffect,useId,useState} from 'react';
import {BookOpen,ShieldCheck} from 'lucide-react';
const COPY={en:{title:'Improve Smart Dictionary',description:'Optional: share isolated suspected misspellings to improve the shared dictionary. No sentences or episode text. Up to 20 words per day may be sent to Supabase for AI-assisted review.',toggle:'Allow dictionary learning',clear:'Clear pending words',cleared:'Pending words cleared.',failed:'Could not save or clear local data. Please try again.',saved:'Preference saved.',private:'Suggestions require review before publication. Turning this off stops new collection and removes pending local words; previously submitted words may remain in the shared dictionary.'},km:{title:'ពង្រឹងវចនានុក្រមឆ្លាត',description:'ជាជម្រើស៖ ចែករំលែកតែពាក្យដាច់ៗដែលសង្ស័យថាខុស ដើម្បីពង្រឹងវចនានុក្រមរួម។ មិនផ្ញើប្រយោគ ឬសាច់រឿងទេ។ អាចផ្ញើអតិបរមា ២០ ពាក្យក្នុងមួយថ្ងៃទៅ Supabase សម្រាប់ AI ជួយពិនិត្យ។',toggle:'អនុញ្ញាតឱ្យវចនានុក្រមរៀន',clear:'សម្អាតពាក្យរង់ចាំ',cleared:'បានសម្អាតពាក្យរង់ចាំ។',failed:'មិនអាចរក្សាទុក ឬសម្អាតទិន្នន័យក្នុងឧបករណ៍។ សូមសាកម្ដងទៀត។',saved:'បានរក្សាទុកការកំណត់។',private:'សំណើត្រូវពិនិត្យមុន Publish។ ពេលបិទ វាឈប់ប្រមូលពាក្យថ្មី និងសម្អាតពាក្យរង់ចាំក្នុងឧបករណ៍។ ពាក្យដែលបានផ្ញើរួចអាចនៅក្នុងវចនានុក្រមរួម។'}};
// Mount only after the account-scoped collection controller is connected.
export default function LearningConsentSection({controller,locale='en'}){
  const t=COPY[locale==='km'||locale==='kh'?'km':'en'],id=useId();
  const [enabled,setEnabled]=useState(false),[busy,setBusy]=useState(false),[notice,setNotice]=useState(null);
  useEffect(()=>{setEnabled(controller?.getEnabled?.()===true);setNotice(null);},[controller]);
  async function toggle(value){setBusy(true);setNotice(null);try{const r=await controller.setEnabled(value);setEnabled(controller.getEnabled()===true);setNotice(r.persisted&& (value||r.cleared)?t.saved:t.failed);}catch{setEnabled(controller?.getEnabled?.()===true);setNotice(t.failed);}finally{setBusy(false);}}
  async function clear(){setBusy(true);setNotice(null);try{const r=await controller.clear();setNotice(r.persisted?t.cleared:t.failed);}catch{setNotice(t.failed);}finally{setBusy(false);}}
  if(!controller)return null;
  return <section className="spd-section" aria-labelledby={`${id}-title`}>
    <div className="spd-section-heading"><span className="spd-heading-icon"><BookOpen size={19} strokeWidth={1.65} aria-hidden="true"/></span><div><h2 id={`${id}-title`}>{t.title}</h2><p className="spd-muted" id={`${id}-desc`}>{t.description}</p></div></div>
    <label className="spd-choice"><input type="checkbox" checked={enabled} disabled={busy} aria-describedby={`${id}-desc`} onChange={e=>void toggle(e.target.checked)}/><span className="spd-choice-copy"><span className="spd-choice-title">{t.toggle}</span></span></label>
    <button className="spd-secondary" type="button" disabled={busy} onClick={()=>void clear()}>{t.clear}</button>
    <p className="spd-privacy"><ShieldCheck size={17} aria-hidden="true"/>{t.private}</p>
    {notice&&<p role="status" className="spd-muted">{notice}</p>}
  </section>;
}
