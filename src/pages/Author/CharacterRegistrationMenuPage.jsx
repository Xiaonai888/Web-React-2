import {useLocation,useNavigate} from 'react-router-dom'
import {ChevronLeft} from 'lucide-react'
import {useAuthorPageFooterVisibility} from '../../components/AuthorPageFooterShell'
import {CharacterAccountNotice,useCharacterSessionKey} from '../../components/events/CharacterAccountGate'
import {getAuthToken} from '../../config/api'
import {CharacterMenu} from '../../components/author/characters/CharacterTrashPanel'
import CharacterTrashContent from '../../components/author/characters/CharacterTrashContent'
import CharacterRegistrationFooter from '../../components/author/characters/relationships/CharacterRegistrationFooter'
import {characterTrashPath,characterTrashBack} from '../../services/characterTrashNavigation.mjs'
export default function CharacterRegistrationMenuPage(){
 useAuthorPageFooterVisibility(false);const session=useCharacterSessionKey(),location=useLocation(),navigate=useNavigate();const trash=location.pathname===characterTrashPath
 return <main className="min-h-screen bg-white text-[#21183D]" style={{paddingBottom:'calc(84px + env(safe-area-inset-bottom, 0px))'}}><div className="mx-auto max-w-[480px]"><header className="sticky top-0 z-30 flex min-h-14 items-center gap-2 bg-white px-2"><button type="button" aria-label="Back" onClick={()=>navigate(characterTrashBack(location.pathname))} className="flex h-10 w-10 items-center justify-center"><ChevronLeft size={26}/></button><h1 className="text-xl font-bold">{trash?'Trash':'Menu'}</h1></header>{!session?<CharacterAccountNotice/>:trash?<CharacterTrashContent key={session} token={getAuthToken()}/>:<CharacterMenu onTrash={()=>navigate(characterTrashPath)}/>}</div><CharacterRegistrationFooter/></main>
}
