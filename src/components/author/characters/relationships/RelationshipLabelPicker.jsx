import { useEffect, useRef, useState } from 'react'
import { ChevronDown, Search } from 'lucide-react'
import { getDisplayLanguageId, useDisplayTranslation } from '../../../../utils/displayLanguage'
import { crTrimTo } from '../../../../utils/characterRelationshipRules'
import { fetchLabels, addLabel } from '../../../../services/characterRelationships.service'

// Each row has the same meaning in en, km, zh, ja, ko. The chosen text is saved on the edge.
const LANGS=['en','km','zh','ja','ko']
const GROUPS=[
  {title:['Family','គ្រួសារ','家庭','家族','가족'],rows:[
    ['Father','ឪពុក','父亲','父','아버지'],['Mother','ម្តាយ','母亲','母','어머니'],['Son','កូនប្រុស','儿子','息子','아들'],['Daughter','កូនស្រី','女儿','娘','딸'],
    ['Brother','បងប្អូនប្រុស','兄弟','兄弟','형제'],['Sister','បងប្អូនស្រី','姐妹','姉妹','자매'],['Husband','ស្វាមី','丈夫','夫','남편'],['Wife','ភរិយា','妻子','妻','아내'],
    ['Grandfather','ជីតា','祖父','祖父','할아버지'],['Grandmother','ជីដូន','祖母','祖母','할머니'],['Grandson','ចៅប្រុស','孙子','孫息子','손자'],['Granddaughter','ចៅស្រី','孙女','孫娘','손녀'],
    ['Uncle','ពូ ឬ អ៊ំប្រុស','叔伯舅父','おじ','삼촌'],['Aunt','មីង ឬ អ៊ំស្រី','姑姨婶母','おば','이모·고모'],['Cousin','បងប្អូនជីដូនមួយ','堂表亲','いとこ','사촌'],
  ]},
  {title:['Friends & Love','មិត្តភាព និងស្នេហា','友情与爱情','友情・恋愛','우정과 사랑'],rows:[
    ['Friend','មិត្តភក្តិ','朋友','友人','친구'],['Best Friend','មិត្តជិតស្និទ្ធ','挚友','親友','절친'],['Childhood Friend','មិត្តកាលពីកុមារ','儿时好友','幼なじみ','소꿉친구'],['Classmate','មិត្តរួមថ្នាក់','同学','同級生','반 친구'],
    ['Boyfriend','សង្សារប្រុស','男朋友','彼氏','남자 친구'],['Girlfriend','សង្សារស្រី','女朋友','彼女','여자 친구'],['Lover','គូស្នេហ៍','恋人','恋人','연인'],['Ex-Lover','អតីតគូស្នេហ៍','前任恋人','元恋人','옛 연인'],
  ]},
  {title:['Work & Society','ការងារ និងសង្គម','工作与社会','仕事・社会','직장과 사회'],rows:[
    ['Boss','ថៅកែ','老板','上司','상사'],['Employee','បុគ្គលិក','员工','従業員','직원'],['Colleague','មិត្តរួមការងារ','同事','同僚','동료'],['Teacher','គ្រូ','老师','先生','선생님'],['Student','សិស្ស','学生','生徒','학생'],
    ['Master','គ្រូបង្វឹក','师父','師匠','스승'],['Disciple','សិស្សគុន','弟子','弟子','제자'],['Partner','ដៃគូ','伙伴','相棒','파트너'],['Rival','គូប្រជែង','对手','ライバル','라이벌'],['Enemy','សត្រូវ','敌人','敵','적'],
  ]},
]
const UI=[['Default','ពាក្យស្រាប់','默认','既定','기본'],['My Relationships','ទំនាក់ទំនងរបស់ខ្ញុំ','我的关系','マイ関係','내 관계'],['Search labels','ស្វែងរកពាក្យ','搜索关系','関係を検索','관계 검색'],['Save to My Relationships','រក្សាទុកក្នុងបញ្ជីរបស់ខ្ញុំ','保存到我的关系','マイ関係に保存','내 관계에 저장'],['Saved','បានរក្សាទុក','已保存','保存済み','저장됨'],['Previous','មុន','上一页','前へ','이전'],['Next','បន្ទាប់','下一页','次へ','다음'],['No labels found','រកមិនឃើញពាក្យ','未找到关系','関係がありません','관계 없음'],['Loading…','កំពុងផ្ទុក…','加载中…','読み込み中…','불러오는 중…']]
const field='w-full rounded-xl border border-[#E5E1EA] bg-white px-3 py-2.5 text-sm'
export default function RelationshipLabelPicker({value,onChange,token,disabled=false,ariaLabel}){
  useDisplayTranslation();const lang=Math.max(0,LANGS.indexOf(getDisplayLanguageId())),t=i=>UI[i][lang]
  const [open,setOpen]=useState(false),[tab,setTab]=useState('default'),[group,setGroup]=useState(0),[query,setQuery]=useState(''),[applied,setApplied]=useState(''),[page,setPage]=useState(1)
  const [data,setData]=useState(null),[loading,setLoading]=useState(false),[error,setError]=useState(''),[saved,setSaved]=useState(false),[saving,setSaving]=useState(false),[reload,setReload]=useState(0)
  const alive=useRef(false),savingLock=useRef(false)
  useEffect(()=>{alive.current=true;return()=>{alive.current=false}},[])
  useEffect(()=>{
    if(!open||tab!=='custom')return
    const controller=new AbortController();setLoading(true);setData(null);setError('')
    fetchLabels({search:applied,page,token,signal:controller.signal}).then(r=>{if(!controller.signal.aborted)setData(r)}).catch(e=>{if(!controller.signal.aborted)setError(e.message)}).finally(()=>{if(!controller.signal.aborted)setLoading(false)})
    return()=>controller.abort()
  },[open,tab,applied,page,token,reload])
  function pick(label){onChange(label);setOpen(false);setSaved(false)}
  async function saveLabel(){
    if(disabled||savingLock.current||!value.trim())return
    savingLock.current=true;setSaving(true);setError('')
    try{await addLabel({label:value.trim()},{token});if(alive.current){setSaved(true);setReload(n=>n+1)}}catch(e){if(alive.current)setError(e.message)}finally{savingLock.current=false;if(alive.current)setSaving(false)}
  }
  const defaults=(query.trim()?GROUPS.flatMap(g=>g.rows):GROUPS[group].rows).filter(row=>!query.trim()||row.some(v=>v.toLowerCase().includes(query.trim().toLowerCase())))
  return <div className="space-y-2">
    <div className="flex gap-2"><input aria-label={ariaLabel} className={field} value={value} disabled={disabled} onChange={e=>{onChange(crTrimTo(e.target.value,100));setSaved(false)}}/><button type="button" disabled={disabled} aria-label={t(0)+' / '+t(1)} aria-expanded={open} className="rounded-xl border px-3" onClick={()=>setOpen(v=>!v)}><ChevronDown size={18}/></button></div>
    {open&&<div className="space-y-2 rounded-xl border p-2">
      <div className="grid grid-cols-2 border-b">{[['default',0],['custom',1]].map(([k,i])=><button type="button" key={k} disabled={disabled} onClick={()=>{setTab(k);setQuery('');setApplied('');setPage(1);setError('')}} className={`border-b-2 p-2 text-xs ${tab===k?'border-[#7945E7] text-[#7945E7]':'border-transparent text-gray-500'}`}>{t(i)}</button>)}</div>
      <div className="flex gap-2"><input aria-label={t(2)} placeholder={t(2)} className={field} value={query} disabled={disabled} onChange={e=>setQuery(crTrimTo(e.target.value,100))}/>{tab==='custom'&&<button type="button" aria-label={t(2)} className="rounded-lg border px-2" disabled={disabled||loading} onClick={()=>{setApplied(query.trim());setPage(1);setReload(n=>n+1)}}><Search size={18}/></button>}</div>
      {tab==='default'?<><div className="flex flex-wrap gap-1">{GROUPS.map((g,i)=><button type="button" disabled={disabled} key={i} onClick={()=>{setGroup(i);setQuery('')}} className={`rounded-full border px-2 py-1 text-xs ${group===i?'border-[#7945E7] text-[#7945E7]':''}`}>{g.title[lang]}</button>)}</div><div className="max-h-44 space-y-1 overflow-y-auto">{defaults.map(row=><button key={row[0]} type="button" disabled={disabled} onClick={()=>pick(row[lang])} className="block w-full rounded-lg px-2 py-1.5 text-left text-sm hover:bg-gray-50">{row[lang]}</button>)}{!defaults.length&&<p className="text-xs text-gray-500">{t(7)}</p>}</div></>:<>
      {loading&&<p className="text-xs">{t(8)}</p>}{data&&<><div className="max-h-44 space-y-1 overflow-y-auto">{data.items.map(row=><button key={row.id} type="button" disabled={disabled} className="block w-full break-words px-2 py-1.5 text-left text-sm" onClick={()=>pick(row.label)}>{row.label}</button>)}{!data.items.length&&<p className="text-xs text-gray-500">{t(7)}</p>}</div><div className="flex justify-between text-xs"><button type="button" disabled={disabled||page===1} onClick={()=>setPage(p=>p-1)}>{t(5)}</button><span>{page}</span><button type="button" disabled={disabled||!data.has_more} onClick={()=>setPage(p=>p+1)}>{t(6)}</button></div></>}</>}
    </div>}
    {value.trim()&&<button type="button" disabled={disabled||saving||saved} className="text-xs text-[#7945E7] disabled:opacity-50" onClick={saveLabel}>{t(saved?4:3)}</button>}
    {error&&<p role="alert" className="break-words text-xs text-red-600">{error}</p>}
  </div>
}
