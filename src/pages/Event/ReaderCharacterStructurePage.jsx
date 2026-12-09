import { useEffect } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { ChevronLeft } from 'lucide-react'
import { getAuthToken } from '../../config/api'
import { getDisplayLanguageId, useDisplayTranslation } from '../../utils/displayLanguage'
import { crId } from '../../utils/characterRelationshipRules'
import { CHARACTER_EVENT_PATH, characterDetailPath } from '../../utils/characterDiscoveryRules'
import { CharacterAccountNotice, useCharacterSessionKey } from '../../components/events/CharacterAccountGate'
import CharacterRelationshipGraph from '../../components/author/characters/relationships/CharacterRelationshipGraph'

const copy={en:['Relationship Map','Back','Map unavailable.'],km:['ក្រាបទំនាក់ទំនង','ត្រឡប់','ក្រាបនេះមិនអាចមើលបានទេ។'],zh:['关系图','返回','关系图不可用。'],ja:['相関図','戻る','相関図を表示できません。'],ko:['인물 관계도','뒤로','관계도를 볼 수 없습니다.']}
export default function ReaderCharacterStructurePage(){
  const {id}=useParams(),[params]=useSearchParams(),navigate=useNavigate(),session=useCharacterSessionKey()
  useDisplayTranslation()
  const [title,back,unavailable]=copy[getDisplayLanguageId()]||copy.en
  const origin=params.get('character'),highlightId=crId(origin)?origin.toLowerCase():undefined
  const backPath=highlightId?characterDetailPath(highlightId):CHARACTER_EVENT_PATH
  useEffect(()=>{const meta=document.createElement('meta');meta.name='robots';meta.content='noindex, noimageindex, nosnippet';document.head.appendChild(meta);return()=>meta.remove()},[])
  return <main className="min-h-screen bg-white text-[#171923]"><div className="mx-auto max-w-[900px] space-y-4 px-4 pb-8">
    <header className="-ml-3 flex min-h-14 items-center gap-2"><Link to={backPath} aria-label={back} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full"><ChevronLeft size={26} strokeWidth={2.2}/></Link><h1 className="font-bold">{title}</h1></header>
    {!session?<CharacterAccountNotice/>:!crId(id)?<p role="alert" className="py-8 text-center text-sm">{unavailable}</p>:<CharacterRelationshipGraph key={`${session}:${id}`} id={id} mode="reader" token={getAuthToken()} highlightId={highlightId} onOpen={member=>{if(crId(member.character_id))navigate(characterDetailPath(member.character_id))}}/>}
  </div></main>
}
