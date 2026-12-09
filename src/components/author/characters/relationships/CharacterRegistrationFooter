import { NavLink } from 'react-router-dom'
import { UsersRound, Network } from 'lucide-react'
import { useDisplayTranslation, getDisplayLanguageId } from '../../../../utils/displayLanguage'
import { CR_ROOT, CR_PATH, crText } from '../../../../utils/characterRelationshipRules'

// Mount only on the two landing pages, never the editor, search or reader graph.
export default function CharacterRegistrationFooter() {
  useDisplayTranslation()
  const text=crText(getDisplayLanguageId())
  return <nav aria-label={text('relationships')} className="fixed inset-x-0 bottom-0 z-40 border-t border-[#ECEAF0] bg-white text-[#171923]" style={{paddingBottom:'env(safe-area-inset-bottom, 0px)'}}>
    <div className="mx-auto grid max-w-[480px] grid-cols-2">
      {[[CR_ROOT,UsersRound,'characters'],[CR_PATH,Network,'relationships']].map(([to,Icon,key])=><NavLink end key={to} to={to} className={({isActive})=>`relative flex min-h-[60px] flex-col items-center justify-center gap-1 px-2 py-2 text-xs font-medium ${isActive?'text-[#7945E7]':'text-[#171923]'}`}>
        {({isActive})=><><Icon size={23} strokeWidth={1.8} aria-hidden="true"/><span>{text(key)}</span>{isActive&&<span className="absolute bottom-0 h-0.5 w-6 rounded-full bg-[#7945E7]"/>}</>}
      </NavLink>)}
    </div>
  </nav>
}
