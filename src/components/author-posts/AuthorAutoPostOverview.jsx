import { Activity, AlertCircle, CheckCircle2, Crown, Clock3 } from 'lucide-react'
import { TELEGRAM_CONNECTION_LIMIT } from './authorAutoPostManagedTelegramApi.js'
import { AUTHOR_AUTO_POST_PREMIUM_AVAILABLE, isAuthorAutoPostPlatformReleased } from './authorAutoPostReleasePolicy.js'

const platforms = [['telegram','Telegram','fa-brands fa-telegram'],['facebook','Facebook','fa-brands fa-facebook'],['instagram','Instagram','fa-brands fa-instagram'],['tiktok','TikTok','fa-brands fa-tiktok'],['threads','Threads','fa-solid fa-at']]
const card = 'rounded-2xl border border-[var(--shadow-border)] bg-[var(--shadow-bg-card,var(--shadow-bg-soft))] p-4'
const button = 'rounded-xl px-3 py-2 text-sm font-medium text-[var(--author-theme-primary,#7c3aed)]'
const date = value => value ? new Date(value).toLocaleString(undefined,{timeZone:'Asia/Phnom_Penh',dateStyle:'medium',timeStyle:'short'}) : '—'
export default function AuthorAutoPostOverview({snapshot,membership,summary,onNavigate}) {
  if (!snapshot || !membership) return <p role="status">Loading overview…</p>
  const {settings,system,credits} = snapshot
  const connections = (membership.connections || []).filter(c=>isAuthorAutoPostPlatformReleased(c.platform))
  const active = connections.filter(c=>c.entitled && c.platform_enabled && !c.paused && c.status==='connected' && (!c.expires_at || Date.parse(c.expires_at)>Date.parse(membership.server_time)))
  const attention = connections.filter(c=>c.entitled && (c.status==='reauth_required' || (c.expires_at && Date.parse(c.expires_at)<=Date.parse(membership.server_time))))
  const status = settings.suspended ? 'Suspended by Admin' : !system.enabled ? 'System paused' : !settings.enabled ? 'Auto Post is off' : !active.length ? 'No available connection' : credits.weekly_remaining+credits.purchased_available===0 ? 'No available credit' : 'Auto Post is running'
  const running=status==='Auto Post is running'
  const max=system.weekly_free_posts
  return <div className="space-y-3">
    <section className={card}>
      <div className="flex items-center gap-2 font-semibold"><Activity size={19}/>{status}</div>
      {settings.suspended && settings.suspension_reason && <p className="mt-2 break-words text-sm">{settings.suspension_reason}</p>}
      {settings.suspended_until && settings.suspended && <p className="mt-1 text-xs">Until {date(settings.suspended_until)}</p>}
      <p className="mt-1 text-xs text-[var(--shadow-text-tertiary)]">{running?'Waiting for eligible stories and system schedule.':'Review settings, connections or available credit.'}</p>
      <button type="button" className={button} onClick={()=>onNavigate('settings')}>Manage settings</button>
    </section>
    <section className={card}>
      <div className="flex justify-between gap-3"><div><p className="text-xs">Weekly Free Posts</p><p className="mt-1 text-2xl font-bold">{credits.weekly_remaining} / {max}</p><p className="text-xs">Remaining</p></div><div className="text-right"><p className="text-xs">Extra Credits</p><p className="mt-1 text-2xl font-bold">{credits.purchased_available.toLocaleString()}</p><p className="text-xs">Available</p></div></div>
      <progress className="mt-3 h-2 w-full accent-[var(--author-theme-primary,#7c3aed)]" max={Math.max(1,max)} value={credits.weekly_remaining}/>
      <p className="mt-2 flex items-center gap-2 text-xs"><Clock3 size={14}/> Resets {date(credits.reset_at)} (Cambodia)</p>
    </section>
    <section className={card}>
      <div className="flex items-center justify-between"><h2 className="font-semibold">Social Connections</h2><button className={button} type="button" onClick={()=>onNavigate('connections')}>Manage</button></div>
      <div className="mt-3 grid grid-cols-5 gap-1">{platforms.map(([id,label,icon])=>{const n=active.filter(c=>c.platform===id).length;const released=isAuthorAutoPostPlatformReleased(id);return <div key={id} className="min-w-0 text-center"><i aria-hidden="true" className={`${icon} text-xl ${released&&n?'':'opacity-40'}`}/><p className="mt-1 text-[10px]">{label}</p><p className="text-[10px]">{released?<>{id==='telegram'?`${connections.filter(c=>c.platform==='telegram').length}/${TELEGRAM_CONNECTION_LIMIT}`:<>{n}{id==='facebook'?`/${membership.facebook_limit}`:''}</>}</>:'Coming soon'}</p></div>})}</div>
      {attention.length>0 && <button className="mt-3 flex items-center gap-2 text-left text-sm text-amber-600" type="button" onClick={()=>onNavigate('connections')}><AlertCircle size={18}/>{attention.length} connection(s) need attention</button>}
    </section>
    <section className={`${card} space-y-3`}>
  <div className="flex items-start gap-2.5">
    <Crown size={24} className="mt-0.5 shrink-0 text-[#F6B800]"/>
    <div className="min-w-0 flex-1">
      <h2 className="font-semibold">Premium Auto Post</h2>
      <p className="mt-1 text-xs text-[var(--shadow-text-tertiary)]">
        {membership.premium_offer.days} days · Up to {membership.premium_offer.facebook_limit} Facebook Pages
      </p>
      <div className="mt-2 flex items-center gap-3">
        {platforms.map(([id,label,icon])=>(
          <i key={id} aria-label={label} className={`${icon} text-[17px] text-[var(--shadow-text-primary)]`}/>
        ))}
      </div>
    </div>
  </div>
  <div className="border-t border-[var(--shadow-border)]"/>
  <div className="space-y-3">
    {[
      `Up to ${membership.premium_offer.facebook_limit} Facebook Pages`,
      'Unlock all supported social platforms',
      `${system.weekly_free_posts} free posts every week`,
      'One credit per grouped post'
    ].map(benefit=>(
      <div key={benefit} className="flex items-center gap-2 text-sm">
        <CheckCircle2 size={13} className="shrink-0 text-green-600"/>
        <span>{benefit}</span>
      </div>
    ))}
  </div>
  {membership.plan==='premium' && (
    <p className="text-xs text-green-600">{membership.remaining_days} days remaining</p>
  )}
  <div className="space-y-1 text-left">
    <button type="button" disabled={!AUTHOR_AUTO_POST_PREMIUM_AVAILABLE} className="block text-left text-sm font-medium text-[var(--author-theme-primary,#7c3aed)] disabled:cursor-not-allowed disabled:opacity-50" onClick={()=>{if(AUTHOR_AUTO_POST_PREMIUM_AVAILABLE)onNavigate('credit')}}>
      {membership.plan==='premium'?'Extend Premium':'Get Premium'}
    </button>
    {!AUTHOR_AUTO_POST_PREMIUM_AVAILABLE&&<p className="text-xs opacity-70">Coming soon</p>}
    <p className="text-xs text-[var(--shadow-text-tertiary)]">No automatic renewal</p>
  </div>
</section>
    {summary && <section className={card}><h2 className="flex items-center gap-2 font-semibold"><CheckCircle2 size={18}/> Publishing Summary</h2><div className="mt-3 grid grid-cols-3 text-center text-sm">{[['Published',summary.published],['Queued',summary.queued],['Failed',summary.failed]].map(([label,n])=><div key={label}><strong className="block text-xl">{n??'—'}</strong>{label}</div>)}</div><button className={button} type="button" onClick={()=>onNavigate('history')}>View history</button></section>}
  </div>
}
