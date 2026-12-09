import { Pencil, Plus, UserRound } from 'lucide-react'
import PrivateCharacterImage from '../../../events/PrivateCharacterImage'

export function MemberAvatar({ member }) {
  return <span className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#F2EFF6]">
    {member.profile_media ? <PrivateCharacterImage media={member.profile_media} loading="lazy" alt="" className="h-full w-full object-cover"/> : <UserRound size={22} className="text-gray-400"/>}
  </span>
}
export default function RelationshipMemberList({ data, page, onPage, onAdd, onEdit, disabled, text }) {
  if (!data) return null
  return <section className="space-y-3">
    {data.items.map((member,index) => <div key={member.character_id}>
      {(index===0 || data.items[index-1].level!==member.level)&&<h3 className="mb-2 text-xs font-semibold text-gray-500">{text('level')} {member.level+1}</h3>}
      <div className="flex items-center gap-2 rounded-xl border border-[#E5E1EA] p-2.5">
        <MemberAvatar member={member}/>
        <div className="min-w-0 flex-1"><p className="break-words text-sm font-medium">{member.display_name}</p>{!member.available&&<p className="text-xs text-gray-500">{text('unavailable')}</p>}</div>
        <button type="button" disabled={disabled} onClick={()=>onEdit(member)} className="p-2 disabled:opacity-40" aria-label={`${text('edit')} ${member.display_name}`}><Pencil size={17}/></button>
        {member.available&&<button type="button" disabled={disabled} onClick={()=>onAdd(member)} className="p-2 text-[#7945E7] disabled:opacity-40" aria-label={`${text('addMember')} ${member.display_name}`}><Plus size={20}/></button>}
      </div>
    </div>)}
    {!data.items.length&&<p className="py-5 text-center text-sm text-gray-500">{text('emptyMembers')}</p>}
    <div className="flex items-center justify-between text-sm"><button type="button" disabled={disabled||page===1} onClick={()=>onPage(page-1)} className="rounded-lg border px-3 py-2 disabled:opacity-40">{text('previous')}</button><span>{page}</span><button type="button" disabled={disabled||!data.has_more} onClick={()=>onPage(page+1)} className="rounded-lg border px-3 py-2 disabled:opacity-40">{text('next')}</button></div>
  </section>
}
